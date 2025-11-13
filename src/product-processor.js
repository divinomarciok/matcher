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
    const parsedDates = Preprocessor.parseDates(jsonData);

    const supermercadoId = await Repository.findOrCreateSupermercado(
      normalizedData.nome_estabelecimento,
      normalizedData.cidade
    );

    const categoriaId = await Repository.findCategoriaId(normalizedData.categoria);
    const estadoConservacaoId = await Repository.findEstadoConservacaoId(normalizedData.estado_conservacao);

    logger.info('Processando produto:', {
      ...normalizedData,
      ...parsedDates,
      supermercadoId,
      categoriaId,
      estadoConservacaoId,
    });
    // A lógica de negócio mais complexa virá aqui em features futuras.
  }
}

module.exports = new ProductProcessor();
