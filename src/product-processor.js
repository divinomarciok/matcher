const logger = require('./logging');
const Preprocessor = require('./preprocessor');
const Repository = require('./repository');

/**
 * Processa os dados do produto.
 */
class ProductProcessor {
  /**
   * Ponto de entrada para o processamento de um produto.
   * Nesta fase inicial, apenas loga os dados recebidos.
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
      // outros parâmetros opcionais podem ser passados aqui se necessário, mas para esta feature são ignorados
    });

    const categoriaId = await Repository.findCategoriaId(normalizedData.categoria);
    const estadoConservacaoId = await Repository.findEstadoConservacaoId(normalizedData.estado_conservacao);

    let produtoOficialIdParaPreco = null;
    let produtoAliasIdParaPreco = null;

    // 4.2. Busca Prioritária por produtos_oficiais
    produtoOficialIdParaPreco = await Repository.findOfficialProduct(
      normalizedData.nome_produto,
      normalizedData.tamanho_derivado
    );

    // 4.3. Processamento Condicional de produtos_aliases
    if (produtoOficialIdParaPreco === null) {
      let alias = await Repository.findProductAlias(
        normalizedData.nome_produto,
        normalizedData.tamanho_derivado,
        normalizedData.descricao
      );

      if (alias) {
        produtoAliasIdParaPreco = alias.id;
        produtoOficialIdParaPreco = alias.produto_id_oficial; // Pode ser NULL
      } else {
        // Criar novo alias
        produtoAliasIdParaPreco = await Repository.createProductAlias(
          normalizedData.nome_produto,
          normalizedData.descricao,
          normalizedData.unidade,
          normalizedData.tamanho_derivado,
          normalizedData.categoria
        );
        // produtoOficialIdParaPreco permanece NULL
      }
    }

    // 4.4. Salvar Preço (Condicional)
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
          supermercadoAliasId // Novo parâmetro
        );
      }
    } else {
      logger.warn('Preço ausente ou inválido. Registro de preço não será salvo.', { normalizedData });
    }

    // 4.5. Geração de Sugestões de Vinculação (Condicional)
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
            suggestion.id, // produto_oficial_id
            0.3 // Default similaridade score, as generateLinkingSuggestions doesn't return it directly
          );
        }
      }
    }

    logger.info('Processando produto:', {
      ...normalizedData,
      supermercadoId,
      supermercadoAliasId, // Novo campo
      categoriaId,
      estadoConservacaoId,
      produtoOficialIdParaPreco,
      produtoAliasIdParaPreco,
    });
    // A lógica de negócio mais complexa virá aqui em features futuras.
  }
}

module.exports = ProductProcessor;
