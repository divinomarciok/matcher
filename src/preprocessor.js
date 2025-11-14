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

    // 0.2. Derivar tamanho_derivado
    if (normalizedData.tamanho !== null && normalizedData.tamanho !== undefined) {
      normalizedData.tamanho_derivado = String(normalizedData.tamanho);
    } else if (normalizedData.quantidade !== null && normalizedData.quantidade !== undefined &&
               normalizedData.unidade !== null && normalizedData.unidade !== undefined) {
      normalizedData.tamanho_derivado = `${normalizedData.quantidade} ${normalizedData.unidade}`;
    } else {
      normalizedData.tamanho_derivado = null;
    }

    // 0.3. Converter descricao nula para string vazia
    if (normalizedData.descricao === null || normalizedData.descricao === undefined) {
      normalizedData.descricao = '';
    }

    // 0.4. Tratamento de Datas de Vigência
    // Espera YYYY-MM-DD. new Date() é robusto o suficiente para tentar parsear.
    normalizedData.data_inicio_vigencia = null;
    if (normalizedData.data_inicio) {
      try {
        const date = new Date(normalizedData.data_inicio);
        if (!isNaN(date.getTime())) {
          normalizedData.data_inicio_vigencia = date;
        }
      } catch (e) {
        // Log error if necessary, but for now, just keep it null
      }
    }

    normalizedData.data_fim_vigencia = null;
    if (normalizedData.data_fim) {
      try {
        const date = new Date(normalizedData.data_fim);
        if (!isNaN(date.getTime())) {
          normalizedData.data_fim_vigencia = date;
        }
      } catch (e) {
        // Log error if necessary, but for now, just keep it null
      }
    }

    // 0.5. Tratamento de Novos Campos (MVP) - já são passados por {...jsonData}

    return normalizedData;
  }
}

module.exports = new Preprocessor();