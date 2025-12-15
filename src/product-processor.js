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

    produtoOficialIdParaPreco = await Repository.findOfficialProduct(
      normalizedData.nome_produto,
      normalizedData.tamanho_derivado
    );

    if (produtoOficialIdParaPreco === null) {
      const alias = await Repository.getOrCreateProductAlias({
        nome: normalizedData.nome_produto,
        descricao: normalizedData.descricao,
        unidade: normalizedData.unidade,
        tamanho: normalizedData.tamanho_derivado,
        categoria: normalizedData.categoria,
      });

      if (alias) {
        produtoAliasIdParaPreco = alias.id;
        produtoOficialIdParaPreco = alias.produto_id_oficial; // Pode ser NULL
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
          supermercadoAliasId
        );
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
