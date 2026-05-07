const { normalizeName } = require('./utils');
const db = require('./db');
const logger = require('./logging');

/**
 * Repositório para operações de acesso a dados relacionados a produtos e estabelecimentos.
 * Abstrai a interação direta com o banco de dados.
 */
class Repository {
  constructor() {
    this.db = db;
    this.logger = logger;
  }

  /**
   * Normaliza um nome removendo acentos e convertendo para minúsculas.
   * @param {string} name - O nome a ser normalizado.
   * @returns {string} O nome normalizado.
   */
  _normalizeName(name) {
    if (!name) return name;
    // Implementação simplificada de unaccent e toLowerCase
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  /**
   * Identifica ou cria referências para supermercados (oficial e/ou alias) com base no nome fornecido.
   * Prioriza a busca por supermercados oficiais, depois por aliases existentes, e cria um novo alias se nenhum for encontrado.
   * @param {object} params - Objeto contendo os parâmetros para busca/criação.
   * @param {string} params.nome - O nome do supermercado/alias.
   * @param {string | null} [params.cidade] - A cidade do supermercado (opcional, ignorado na busca/criação de alias).
   * @param {string | null} [params.bairro] - O bairro do supermercado (opcional, ignorado).
   * @param {string | null} [params.cep] - O CEP do supermercado (opcional, ignorado).
   * @param {number | null} [params.redeId] - O ID da rede do supermercado (opcional, ignorado).
   * @returns {Promise<{ supermercadoId: number | null, supermercadoAliasId: number }>} O ID do supermercado oficial (se encontrado/vinculado) e o ID do alias (existente ou recém-criado).
   * @throws {Error} Se ocorrer um erro durante a transação ou se o nome for nulo/vazio.
   */
  async getOrCreateSupermercadoReferences({ nome, cidade, bairro, cep, redeId }) {
    if (!nome) {
      throw new Error('Nome do supermercado é obrigatório.');
    }
    const normalizedNome = this._normalizeName(nome);
    let attempts = 0;
    const MAX_ATTEMPTS = 3; // Define um número máximo de tentativas de retry

    while (attempts < MAX_ATTEMPTS) {
      const client = await this.db.getClient();
      try {
        await client.query('BEGIN');
        let supermercadoId = null;
        let supermercadoAliasId = null;

        // 1. Buscar em supermercado (oficial)
        let res = await client.query(
          `SELECT id FROM supermercado WHERE nome_lower = $1 LIMIT 1;`,
          [normalizedNome]
        );

        if (res.rows.length > 0) {
          supermercadoId = res.rows[0].id;
          this.logger.info('Supermercado oficial identificado', {
            action: 'identify_official_supermercado',
            supermercadoId,
            supermercadoNome: nome,
          });
          // Agora, também precisamos de um alias para este supermercado oficial.
          // Tentar encontrar um alias existente vinculado a este oficial.
          // Se não encontrado, criar um. Isso simplifica a lógica do product-processor.
          let aliasRes = await client.query(
            `SELECT id FROM supermercado_aliases WHERE nome_lower = $1 AND supermercado_id = $2 LIMIT 1;`,
            [normalizedNome, supermercadoId]
          );

          if (aliasRes.rows.length > 0) {
            supermercadoAliasId = aliasRes.rows[0].id;
            this.logger.info('Alias de supermercado vinculado identificado', {
              action: 'identify_linked_alias',
              supermercadoAliasId,
              supermercadoId,
              supermercadoNome: nome,
            });
          } else {
            // Criar um novo alias vinculado ao supermercado oficial
            aliasRes = await client.query(
              `INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, $3) RETURNING id;`,
              [nome, normalizedNome, supermercadoId]
            );
            supermercadoAliasId = aliasRes.rows[0].id;
            this.logger.info('Novo alias de supermercado criado e vinculado', {
              action: 'create_linked_alias',
              supermercadoAliasId,
              supermercadoId,
              supermercadoNome: nome,
            });
          }
        } else {
          // 2. Buscar em supermercado_aliases (se nenhum oficial foi encontrado)
          res = await client.query(
            `SELECT id, supermercado_id FROM supermercado_aliases WHERE nome_lower = $1 LIMIT 1;`,
            [normalizedNome]
          );

          if (res.rows.length > 0) {
            supermercadoAliasId = res.rows[0].id;
            supermercadoId = res.rows[0].supermercado_id; // Pode ser NULL
            this.logger.info(supermercadoId ? 'Alias de supermercado identificado e vinculado' : 'Alias de supermercado identificado sem vínculo', {
              action: supermercadoId ? 'identify_linked_alias' : 'identify_unlinked_alias',
              supermercadoAliasId,
              supermercadoId,
              supermercadoNome: nome,
            });
          } else {
            // 3. Se não encontrado em ambos, criar APENAS em supermercado_aliases
            res = await client.query(
              `INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, NULL) RETURNING id;`,
              [nome, normalizedNome]
            );
            supermercadoAliasId = res.rows[0].id;
            this.logger.info('Novo alias de supermercado criado', {
              action: 'create_new_alias',
              supermercadoAliasId,
              supermercadoNome: nome,
            });
          }
        }

        if (supermercadoAliasId === null) {
          throw new Error('Falha crítica: Não foi possível identificar ou criar um alias de supermercado.');
        }

        await client.query('COMMIT');
        return { supermercadoId, supermercadoAliasId };

      } catch (e) {
        await client.query('ROLLBACK');

        if (e.code === '23505') { // Unique violation, indicating a concurrency conflict
          this.logger.warn(`Conflito de concorrência na criação do alias para "${nome}". Tentando novamente...`, { attempt: attempts + 1 });
          attempts++;
          // Atrasar um pouco antes de tentar novamente para evitar busy-waiting
          await new Promise(resolve => setTimeout(resolve, 100 * attempts));
          // Continue o loop para tentar novamente
        } else {
          this.logger.error('Erro inesperado em getOrCreateSupermercadoReferences:', e);
          throw e; // Re-lança outros erros
        }

      } finally {
        client.release(); // Libera o cliente em qualquer caso
      }
    }
    throw new Error(`Falha ao identificar ou criar alias para "${nome}" após ${MAX_ATTEMPTS} tentativas.`);
  }

  async findOfficialProduct(nomeProduto, tamanho) {
    const normalizedNomeProduto = this._normalizeName(nomeProduto);
    // 1. Busca Exata
    let queryExact = `
      SELECT id, nome FROM produtos_oficiais
      WHERE nome_lower = $1
        AND tamanho = $2
      LIMIT 1;
    `;
    let res = await this.db.query(queryExact, [normalizedNomeProduto, tamanho]);
    if (res.rows.length > 0) {
      return {
        id: res.rows[0].id,
        nome: res.rows[0].nome,
        match_type: 'exact',
        score: 1.0
      };
    }

    // 2. Busca por Alta Similaridade (se a busca exata não retornar resultados)
    // Requer a extensão pg_trgm
    let querySimilarity = `
      SELECT id, nome, similarity(nome_lower, $1) as score FROM produtos_oficiais
      WHERE similarity(nome_lower, $1) > 0.8
        AND tamanho = $2
      ORDER BY similarity(nome_lower, $1) DESC
      LIMIT 1;
    `;
    res = await this.db.query(querySimilarity, [normalizedNomeProduto, tamanho]);
    if (res.rows.length > 0) {
      const match = res.rows[0];
      this.logger.info('Produto oficial identificado por similaridade', {
        action: 'similarity_match',
        nomeBuscado: normalizedNomeProduto,
        tamanho: tamanho,
        produtoOficialId: match.id,
        nomeOficialEncontrado: match.nome,
        score: match.score
      });
      return {
        id: match.id,
        nome: match.nome,
        match_type: 'similarity',
        score: match.score
      };
    }

    return null;
  }

  async findProductAlias(nomeProduto, tamanho, descricao) {
    const normalizedNomeProduto = this._normalizeName(nomeProduto);
    const query = `
      SELECT id, nome, produto_id_oficial
      FROM produtos_aliases
      WHERE nome_lower = $1
        AND tamanho = $2
        AND LOWER(f_unaccent(COALESCE(descricao, ''))) = LOWER(f_unaccent(COALESCE($3, '')));
    `;
    const res = await this.db.query(query, [normalizedNomeProduto, tamanho, descricao]);
    return res.rows.length > 0 ? res.rows[0] : null;
  }

  async createProductAlias(nome, descricao, unidade, tamanho, categoria) {
    const normalizedNome = this._normalizeName(nome);
    const insertQuery = `
      INSERT INTO produtos_aliases (nome, nome_lower, descricao, unidade, tamanho, categoria, produto_id_oficial)
      VALUES ($1, $2, COALESCE($3, ''), $4, $5, $6, NULL)
      RETURNING id, nome;
    `;
    const res = await this.db.query(insertQuery, [nome, normalizedNome, descricao, unidade, tamanho, categoria]);
    return res.rows[0];
  }

  async savePrice(valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoOficialId, supermercadoAliasId, imageId) {
    const insertQuery = `
      INSERT INTO precos (valor, supermercado_id, data_inicio_vigencia, data_fim_vigencia, produto_alias_id, produto_id_oficial, supermercado_alias_id, image_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
    `;
    const insertParams = [valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoOficialId, supermercadoAliasId, imageId];
    await this.db.query(insertQuery, insertParams);
  }

  async generateLinkingSuggestions(nomeProdutoAlias, categoriaAlias) {
    const normalizedCategoriaAlias = this._normalizeName(categoriaAlias);
    const normalizedNomeProdutoAlias = this._normalizeName(nomeProdutoAlias);
    const query = `
      SELECT po.id, po.nome, po.tamanho
      FROM produtos_oficiais po
      JOIN categoria c ON po.categoria_id = c.id
      WHERE c.nome_lower = $1
        AND similarity(po.nome_lower, $2) > 0.3 -- Limiar ajustável
      ORDER BY similarity(po.nome_lower, $2) DESC
      LIMIT 5; -- Limita o número de sugestões
    `;
    const res = await this.db.query(query, [normalizedCategoriaAlias, normalizedNomeProdutoAlias]);
    return res.rows;
  }

  async saveLinkingSuggestion(produtoAliasId, produtoOficialId, similaridade) {
    const insertQuery = `
      INSERT INTO sugestoes_vinculo_produto (produto_alias_id, produto_oficial_id, similaridade, data_sugestao)
      VALUES ($1, $2, $3, NOW());
    `;
    const insertParams = [produtoAliasId, produtoOficialId, similaridade];
    await this.db.query(insertQuery, insertParams);
  }

  /**
   * Busca o ID de uma categoria pelo nome.
   * A busca é case-insensitive e agnóstica a acentos.
   * @param {string} nomeCategoria - O nome da categoria.
   * @returns {Promise<number | null>} O ID da categoria ou null se não encontrada.
   */
  async findCategoriaId(nomeCategoria) {
    const normalizedNomeCategoria = this._normalizeName(nomeCategoria);
    const query = `
      SELECT id FROM categoria
      WHERE nome_lower = $1
    `;
    const res = await this.db.query(query, [normalizedNomeCategoria]);
    return res.rows.length > 0 ? res.rows[0].id : null;
  }

  /**
   * Busca o ID de um estado de conservação pelo nome.
   * A busca é case-sensitive.
   * @param {string} nomeEstado - O nome do estado de conservação.
   * @returns {Promise<number | null>} O ID do estado de conservação ou null se não encontrado.
   */
  async findEstadoConservacaoId(nomeEstado) {
    const query = `
      SELECT id FROM estado_conservacao
      WHERE nome = $1
    `;
    const res = await this.db.query(query, [nomeEstado]);
    return res.rows.length > 0 ? res.rows[0].id : null;
  }

  async createProdutoOficial(produto) {
    const { nome, descricao, unidade, tamanho, quantidade, codbarra, ncm, cean, marca, categoria_id, estado_conservacao_id, image_id, imagem } = produto;
    const nomeLower = normalizeName(nome);

    const query = `
      INSERT INTO produtos_oficiais (nome, nome_lower, descricao, unidade, tamanho, quantidade, codbarra, ncm, cean, marca, categoria_id, estado_conservacao_id, image_id, imagem)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING id;
    `;
    const params = [nome, nomeLower, descricao, unidade, tamanho, quantidade, codbarra, ncm, cean, marca, categoria_id, estado_conservacao_id, image_id, imagem];

    const res = await this.db.query(query, params);
    this.logger.info('Produto oficial criado', { action: 'create_produto_oficial', produtoId: res.rows[0].id, produtoNome: nome });
    return res.rows[0].id;
  }

  async createCategoria(nome, descricao) {
    const nomeLower = normalizeName(nome);
    const query = `
      INSERT INTO categoria (nome, nome_lower, descricao)
      VALUES ($1, $2, $3)
      RETURNING id;
    `;
    const params = [nome, nomeLower, descricao];
    const res = await this.db.query(query, params);
    this.logger.info('Categoria criada', { action: 'create_categoria', categoriaId: res.rows[0].id, categoriaNome: nome });
    return res.rows[0].id;
  }

  /**
   * Busca ou cria um alias de produto de forma segura, tratando conflitos de concorrência.
   * Alinha a lógica de busca com a constraint do banco de dados (nome_lower).
   * @param {object} params - Parâmetros do alias do produto.
   * @returns {Promise<{id: number, produto_id_oficial: number | null}>} O alias do produto encontrado ou criado.
   */
  async getOrCreateProductAlias({ nome, descricao, unidade, tamanho, categoria, imageId }) {
    if (!nome) {
      throw new Error('Nome do produto é obrigatório para criar ou buscar um alias.');
    }
    const normalizedNome = this._normalizeName(nome);
    let attempts = 0;
    const MAX_ATTEMPTS = 3;

    while (attempts < MAX_ATTEMPTS) {
      const client = await this.db.getClient();
      try {
        await client.query('BEGIN');

        // Busca o alias pelo nome normalizado, alinhado com a unique constraint
        let res = await client.query(
          `SELECT id, nome, produto_id_oficial FROM produtos_aliases WHERE nome_lower = $1 LIMIT 1;`,
          [normalizedNome]
        );

        let alias;
        if (res.rows.length > 0) {
          alias = {
            ...res.rows[0],
            match_type: 'exact'
          };
          this.logger.info('Alias de produto identificado.', { action: 'identify_product_alias', aliasId: alias.id, nome });
        } else {
          // Se não encontrado, cria
          const insertQuery = `
            INSERT INTO produtos_aliases (nome, nome_lower, descricao, unidade, tamanho, categoria, produto_id_oficial, image_id)
            VALUES ($1, $2, COALESCE($3, ''), $4, $5, $6, NULL, $7)
            RETURNING id, nome, produto_id_oficial;
          `;
          const insertRes = await client.query(insertQuery, [nome, normalizedNome, descricao, unidade, tamanho, categoria, imageId]);
          alias = {
            ...insertRes.rows[0],
            match_type: 'creation'
          };
          this.logger.info('Novo alias de produto criado.', { action: 'create_product_alias', aliasId: alias.id, nome, imageId });
        }

        await client.query('COMMIT');
        return alias; // Retorna { id: ..., nome: ..., produto_id_oficial: ..., match_type: ... }

      } catch (e) {
        await client.query('ROLLBACK');

        if (e.code === '23505' && e.constraint === 'produtos_aliases_nome_lower_key') {
          this.logger.warn(`Conflito de concorrência na criação do alias para "${nome}". Tentando novamente...`, { attempt: attempts + 1 });
          attempts++;
          await new Promise(resolve => setTimeout(resolve, 100 * attempts));
        } else {
          this.logger.error('Erro inesperado em getOrCreateProductAlias:', e);
          throw e;
        }

      } finally {
        client.release();
      }
    }
    throw new Error(`Falha ao identificar ou criar alias de produto para "${nome}" após ${MAX_ATTEMPTS} tentativas.`);
  }

  /**
   * Fecha o pool de conexões do banco de dados.
   * @returns {Promise<void>}
   */
  async closePool() {
    await this.db.closePool();
  }
}

module.exports = new Repository();
