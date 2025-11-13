const logger = require('./logging');
const Preprocessor = require('./preprocessor');

/**
 * Processa os dados do produto.
 */
class ProductProcessor {
  /**
   * Ponto de entrada para o processamento de um produto.
   * Nesta fase inicial, apenas loga os dados recebidos.
   * @param {object} jsonData Os dados do produto deserializados.
   */
  process(jsonData) {
    const validationStatus = Preprocessor.validateInput(jsonData);
    if (!validationStatus.shouldProcess) {
      logger.warn('Processamento interrompido devido a validação falha.', { jsonData });
      return;
    }

    const normalizedData = Preprocessor.normalizeAndDerive(jsonData);
    const parsedDates = Preprocessor.parseDates(jsonData); // Passa o JSON original para parsear as datas
    logger.info('Processando produto:', { ...normalizedData, ...parsedDates });
    // A lógica de negócio mais complexa virá aqui em features futuras.
  }
}

module.exports = new ProductProcessor();
