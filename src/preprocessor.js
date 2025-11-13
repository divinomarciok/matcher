const logger = require('./logging');

/**
 * Módulo responsável por pré-processar e validar os dados de entrada do produto.
 */
class Preprocessor {
  /**
   * Valida campos críticos do JSON de entrada.
   * @param {object} jsonData - O JSON de entrada.
   * @returns {{shouldProcess: boolean, shouldSavePrice: boolean}} Status da validação.
   */
  validateInput(jsonData) {
    const shouldProcess = Boolean(jsonData.nome_produto && jsonData.nome_estabelecimento);
    const shouldSavePrice = Boolean(jsonData.preco !== null && jsonData.preco !== undefined);

    if (!shouldProcess) {
      logger.warn('Mensagem descartada: nome_produto ou nome_estabelecimento ausente.', { jsonData });
    }

    return { shouldProcess, shouldSavePrice };
  }
  /**
   * Normaliza e deriva dados do JSON de entrada.
   * @param {object} jsonData - O JSON de entrada.
   * @returns {object} O objeto com dados normalizados e derivados.
   */
  normalizeAndDerive(jsonData) {
    const normalizedData = { ...jsonData };

    // Derivar tamanho_derivado
    if (normalizedData.quantidade !== null && normalizedData.quantidade !== undefined &&
        normalizedData.unidade !== null && normalizedData.unidade !== undefined) {
      normalizedData.tamanho_derivado = `${normalizedData.quantidade} ${normalizedData.unidade}`;
    } else {
      normalizedData.tamanho_derivado = null;
    }

    // Converter descricao nula para string vazia
    if (normalizedData.descricao === null || normalizedData.descricao === undefined) {
      normalizedData.descricao = '';
    }

    return normalizedData;
  }

  /**
   * Converte strings de data para objetos Date.
   * @param {object} jsonData - O JSON de entrada.
   * @returns {{data_inicio_vigencia: Date|null, data_fim_vigencia: Date|null}} Objetos Date ou null.
   */
  parseDates(jsonData) {
    let data_inicio_vigencia = null;
    let data_fim_vigencia = null;

    if (jsonData.data_inicio) {
      try {
        data_inicio_vigencia = new Date(jsonData.data_inicio);
        if (isNaN(data_inicio_vigencia.getTime())) { // Verifica se a data é inválida
          data_inicio_vigencia = null;
        }
      } catch (e) {
        data_inicio_vigencia = null;
      }
    }

    if (jsonData.data_fim) {
      try {
        data_fim_vigencia = new Date(jsonData.data_fim);
        if (isNaN(data_fim_vigencia.getTime())) { // Verifica se a data é inválida
          data_fim_vigencia = null;
        }
      } catch (e) {
        data_fim_vigencia = null;
      }
    }

    return { data_inicio_vigencia, data_fim_vigencia };
  }
}

module.exports = new Preprocessor();
