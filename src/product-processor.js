const logger = require('./logging');
const Preprocessor = require('./preprocessor');
const Repository = require('./repository');

/**
 * Processa os dados do produto.
 */
class ProductProcessor {
  /**
   * Ponto de entrada para o processamento de um produto.
   * @param {object} jsonData Os dados do produto deserializados.
   */
  async process(jsonData) {
    const validationStatus = Preprocessor.validateInput(jsonData);
    if (!validationStatus.shouldProcess) {
      logger.warn('Processamento interrompido devido a validação falha.', { jsonData });
      return;
    }

    const normalizedData = Preprocessor.normalizeAndDerive(jsonData);

    const { supermercadoId, supermercadoAliasId } = await Repository.getOrCreateSupermercadoReferences({
      nome: normalizedData.nome_estabelecimento,
      cidade: normalizedData.cidade,
    });

    const categoriaId = await Repository.findCategoriaId(normalizedData.categoria);
    const estadoConservacaoId = await Repository.findEstadoConservacaoId(normalizedData.estado_conservacao);

    let produtoOficialIdParaPreco = null;
    let produtoAliasIdParaPreco = null;
    let auditInfo = {
      match_type: null,
      similarity_score: null,
      nome_produto_vinculado: null,
      nome_produto_oficial: null
    };

    const officialMatch = await Repository.findOfficialProduct(
      normalizedData.nome_produto,
      normalizedData.tamanho_derivado
    );

    if (officialMatch) {
      produtoOficialIdParaPreco = officialMatch.id;
      auditInfo.match_type = officialMatch.match_type;
      auditInfo.similarity_score = officialMatch.score;
      auditInfo.nome_produto_vinculado = officialMatch.nome;
      auditInfo.nome_produto_oficial = officialMatch.nome;
    } else {
      const alias = await Repository.getOrCreateProductAlias({
        nome: normalizedData.nome_produto,
        descricao: normalizedData.descricao,
        unidade: normalizedData.unidade,
        tamanho: normalizedData.tamanho_derivado,
        categoria: normalizedData.categoria,
        imageId: normalizedData.id_panfleto,
      });

      if (alias) {
        produtoAliasIdParaPreco = alias.id;
        produtoOficialIdParaPreco = alias.produto_id_oficial; // Pode ser NULL
        
        // Se o alias já tiver um oficial vinculado, usamos o tipo de match do alias
        auditInfo.match_type = alias.match_type;
        auditInfo.nome_produto_vinculado = alias.nome;

        // Tentar obter o nome do oficial se houver vínculo
        if (produtoOficialIdParaPreco) {
          try {
            const res = await Repository.db.query('SELECT nome FROM produtos_oficiais WHERE id = $1', [produtoOficialIdParaPreco]);
            if (res.rows.length > 0) {
              auditInfo.nome_produto_oficial = res.rows[0].nome;
            }
          } catch (e) {
            logger.warn('Não foi possível buscar o nome do produto oficial vinculado ao alias.', { produtoOficialIdParaPreco });
          }
        }
      }
    }

    if (normalizedData.preco !== null && normalizedData.preco !== undefined) {
      if (produtoAliasIdParaPreco === null && produtoOficialIdParaPreco === null) {
        logger.error('Falha crítica: Ambos produto_alias_id_para_preco e produto_oficial_id_para_preco são NULL. Preço não será salvo.', { normalizedData });
      } else {
        await Repository.savePrice(
          normalizedData.preco,
          supermercadoId,
          normalizedData.data_inicio_vigencia,
          normalizedData.data_fim_vigencia,
          produtoAliasIdParaPreco,
          produtoOficialIdParaPreco,
          supermercadoAliasId,
          normalizedData.id_panfleto
        );

        // Log de Auditoria Detalhado (RF-001, RF-002)
        logger.info('Preço salvo com auditoria de vínculo', {
          action: 'save_price_audit',
          valor: normalizedData.preco,
          supermercado_id: supermercadoId,
          supermercado_alias_id: supermercadoAliasId,
          produto_oficial_id: produtoOficialIdParaPreco,
          nome_produto_oficial: auditInfo.nome_produto_oficial,
          produto_alias_id: produtoAliasIdParaPreco,
          nome_produto_vinculado: auditInfo.nome_produto_vinculado,
          nome_produto_original: normalizedData.nome_produto,
          match_type: auditInfo.match_type,
          similarity_score: auditInfo.similarity_score,
          id_panfleto: normalizedData.id_panfleto
        });
      }
    } else {
      logger.warn('Preço ausente ou inválido. Registro de preço não será salvo.', { normalizedData });
    }

    // 4.5. Geração de Sugestões de Vinculação (Condicional)
    /**
    if (produtoOficialIdParaPreco === null && produtoAliasIdParaPreco !== null) {
      const suggestions = await Repository.generateLinkingSuggestions(
        normalizedData.nome_produto,
        normalizedData.categoria
      );
      if (suggestions.length > 0) {
        logger.info('Sugestões de vinculação geradas:', { produtoAliasId: produtoAliasIdParaPreco, suggestions });
        for (const suggestion of suggestions) {
          await Repository.saveLinkingSuggestion(
            produtoAliasIdParaPreco,
            suggestion.id,
            0.3
          );
        }
      }
    }
    **/

    logger.info('Processando produto:', {
      ...normalizedData,
      supermercadoId,
      supermercadoAliasId,
      categoriaId,
      estadoConservacaoId,
      produtoOficialIdParaPreco,
      produtoAliasIdParaPreco,
    });
  }
}

module.exports = ProductProcessor;
