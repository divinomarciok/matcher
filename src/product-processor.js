const logger = require('./logging');
const Preprocessor = require('./preprocessor');
const Repository = require('./repository');

// Limites das colunas (VARCHAR) que recebem os atributos. Valor maior derrubaria o insert e o preço se perderia.
const LIMITES_ATRIBUTOS = { marca: 100, produto_base: 100, variante: 100, medida: 40 };
const STATUS_EXTRACAO_CONCLUIDA = ['sem_marca', 'com_marca'];

// Categorias em que a chave canônica é gravada mas NÃO vincula (mesma lista do flyer, canonical_key.py): em Bazar o que
// distingue o produto (modelo, voltagem, dimensão) não está na medida, e uma chave frágil ligaria produtos diferentes.
const CATEGORIAS_SEM_VINCULO_POR_CHAVE_CANONICA = ['bazar'];

function categoriaPodeVincularPorChaveCanonica(categoria) {
  const normalizada = String(categoria || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return !CATEGORIAS_SEM_VINCULO_POR_CHAVE_CANONICA.includes(normalizada);
}

/**
 * Atributos do passo 2 que vieram na mensagem do flyer, prontos para gravar, ou null quando não há extração concluída
 * (passo 2 desligado, falhou, mensagem antiga ou valor que não cabe na coluna). Nesse caso o produto segue como antes.
 */
function extrairAtributos(dados) {
  if (!STATUS_EXTRACAO_CONCLUIDA.includes(dados.marca_status) || !dados.produto_base || !dados.chave_canonica) {
    return null;
  }
  const atributos = {
    marca: dados.marca || null,
    marca_status: dados.marca_status,
    produto_base: dados.produto_base,
    variante: dados.variante || null,
    medida: dados.medida || null,
    chave_canonica: dados.chave_canonica,
  };
  for (const [campo, limite] of Object.entries(LIMITES_ATRIBUTOS)) {
    if (atributos[campo] !== null && String(atributos[campo]).length > limite) {
      logger.warn('Atributo do passo 2 maior que a coluna: atributos descartados, o produto segue sem eles.', { campo, tamanho: String(atributos[campo]).length });
      return null;
    }
  }
  return atributos;
}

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

    // Chave do nome calculada pelo flyer (estágio 1 da vinculação). Ausente nas mensagens antigas.
    const nomeChave = normalizedData.nome_chave || null;
    // Atributos do passo 2 (marca, produto_base, variante, medida, chave canônica). Ausentes nas mensagens antigas.
    const atributos = extrairAtributos(normalizedData);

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
      if (nomeChave && officialMatch.match_type === 'exact') {
        // nome exato do oficial: aproveita para gravar a chave nele, sem pesar no preço (melhor esforço)
        await Repository.preencherNomeChaveOficial(officialMatch.id, nomeChave);
      }
      if (atributos && officialMatch.match_type === 'exact') {
        await Repository.preencherAtributosOficial(officialMatch.id, atributos);
      }
    } else {
      // Sem oficial pelo nome exato: procura um ÚNICO oficial equivalente. Primeiro pelo SKU (chave canônica: marca, produto
      // base, variante, sabor e medida), depois pela chave do nome. Com zero ou mais de um, segue como alias sem vínculo
      // (o estágio seguinte decide).
      let chaveMatch = null;
      let vinculoTipo = 'nome_chave';
      if (atributos && categoriaPodeVincularPorChaveCanonica(normalizedData.categoria)) {
        chaveMatch = await Repository.findOfficialByChaveCanonica(atributos.chave_canonica);
        if (chaveMatch) {
          vinculoTipo = 'chave_canonica';
        }
      }
      if (!chaveMatch && nomeChave) {
        chaveMatch = await Repository.findOfficialByNomeChave(nomeChave);
      }

      const alias = await Repository.getOrCreateProductAlias({
        nome: normalizedData.nome_produto,
        descricao: normalizedData.descricao,
        unidade: normalizedData.unidade,
        tamanho: normalizedData.tamanho_derivado,
        categoria: normalizedData.categoria,
        imageId: normalizedData.id_panfleto,
        nomeChave,
        oficialId: chaveMatch ? chaveMatch.id : null,
        atributos,
        vinculoTipo,
      });

      if (alias) {
        produtoAliasIdParaPreco = alias.id;
        produtoOficialIdParaPreco = alias.produto_id_oficial; // Pode ser NULL
        
        // Se o alias já tiver um oficial vinculado, usamos o tipo de match do alias
        auditInfo.match_type = alias.match_type;
        auditInfo.nome_produto_vinculado = alias.nome;

        if (chaveMatch && alias.match_type === vinculoTipo) {
          auditInfo.similarity_score = chaveMatch.score;
        }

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
module.exports.extrairAtributos = extrairAtributos;
