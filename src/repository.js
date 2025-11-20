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
   * Busca um supermercado pelo nome e cidade, ou o cria se não existir.
   * A busca é case-insensitive e agnóstica a acentos.
   * @param {string} nome - O nome do supermercado.
   * @param {string | null} cidade - A cidade do supermercado (pode ser null).
   * @returns {Promise<number>} O ID do supermercado (existente ou recém-criado).
   * @throws {Error} Se ocorrer um erro durante a transação.
   */
  async findOrCreateSupermercado(nome, cidade) {
    const client = await this.db.getClient();
    try {
      await client.query('BEGIN');
      let res;
      let supermercadoId = null;

      // 1. Tentar encontrar apenas por nome (ignorando cidade)
      let queryByNameOnly = `
        SELECT id FROM supermercado
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        LIMIT 1;
      `;
      res = await client.query(queryByNameOnly, [nome]);

      if (res.rows.length > 0) {
        supermercadoId = res.rows[0].id;
      } else {
        // 2. Se não encontrou apenas por nome, tentar encontrar por nome E cidade
        //    (considerando cidade IS NULL se a cidade fornecida for null)
        let queryByNameAndCity = `
          SELECT id FROM supermercado
          WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        `;
        let paramsByNameAndCity = [nome];

        if (cidade) {
          queryByNameAndCity += ` AND LOWER(f_unaccent(cidade)) = LOWER(f_unaccent($2))`;
          paramsByNameAndCity.push(cidade);
        } else {
          queryByNameAndCity += ` AND cidade IS NULL`;
        }
        queryByNameAndCity += ` LIMIT 1;`;

        res = await client.query(queryByNameAndCity, paramsByNameAndCity);
        if (res.rows.length > 0) {
          supermercadoId = res.rows[0].id;
        }
      }

      // Se encontrou em qualquer uma das buscas, retorna o ID
      if (supermercadoId !== null) {
        this.logger.info('Supermercado identificado', {
          action: 'identify_supermercado',
          supermercadoId: supermercadoId,
          supermercadoNome: nome,
        });
        await client.query('COMMIT');
        return supermercadoId;
      }

      // 3. Se não encontrou em nenhuma das buscas, inserir novo
      const insertQuery = `
        INSERT INTO supermercado (nome, cidade)
        VALUES ($1, $2)
        RETURNING id
      `;
      const insertParams = [nome, cidade];
      res = await client.query(insertQuery, insertParams);
      const newSupermercadoId = res.rows[0].id;
      this.logger.info('Supermercado criado', {
        action: 'create_supermercado',
        supermercadoId: newSupermercadoId,
        supermercadoNome: nome,
      });
      await client.query('COMMIT');
      return newSupermercadoId;

    } catch (e) {
      await client.query('ROLLBACK');
      this.logger.error('Erro em findOrCreateSupermercado:', e);
      throw e;
    } finally {
      client.release();
    }
  }

  async findOfficialProduct(nomeProduto, tamanho) {
    // 1. Busca Exata
    let queryExact = `
      SELECT id FROM produtos_oficiais
      WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        AND tamanho = $2
      LIMIT 1;
    `;
    let res = await this.db.query(queryExact, [nomeProduto, tamanho]);
    if (res.rows.length > 0) {
      return res.rows[0].id;
    }

    // 2. Busca por Alta Similaridade (se a busca exata não retornar resultados)
    // Requer a extensão pg_trgm
    let querySimilarity = `
      SELECT id FROM produtos_oficiais
      WHERE similarity(LOWER(f_unaccent(nome)), LOWER(f_unaccent($1))) > 0.8
        AND tamanho = $2
      ORDER BY similarity(LOWER(f_unaccent(nome)), LOWER(f_unaccent($1))) DESC
      LIMIT 1;
    `;
    res = await this.db.query(querySimilarity, [nomeProduto, tamanho]);
    if (res.rows.length > 0) {
      return res.rows[0].id;
    }

    return null;
  }

  async findProductAlias(nomeProduto, tamanho, descricao) {
    const query = `
      SELECT id, produto_id_oficial
      FROM produtos_aliases
      WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        AND tamanho = $2
        AND LOWER(f_unaccent(COALESCE(descricao, ''))) = LOWER(f_unaccent(COALESCE($3, '')));
    `;
    const res = await this.db.query(query, [nomeProduto, tamanho, descricao]);
    return res.rows.length > 0 ? res.rows[0] : null;
  }

  async createProductAlias(nome, descricao, unidade, tamanho, categoria) {
    const insertQuery = `
      INSERT INTO produtos_aliases (nome, descricao, unidade, tamanho, categoria, produto_id_oficial)
      VALUES ($1, COALESCE($2, ''), $3, $4, $5, NULL)
      RETURNING id;
    `;
    const res = await this.db.query(insertQuery, [nome, descricao, unidade, tamanho, categoria]);
    return res.rows[0].id;
  }

  async savePrice(valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoOficialId) {
    const insertQuery = `
      INSERT INTO precos (valor, supermercado_id, data_inicio_vigencia, data_fim_vigencia, produto_alias_id, produto_id_oficial)
      VALUES ($1, $2, $3, $4, $5, $6);
    `;
    const insertParams = [valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoOficialId];
    await this.db.query(insertQuery, insertParams);
  }

  async generateLinkingSuggestions(nomeProdutoAlias, categoriaAlias) {
    const query = `
      SELECT po.id, po.nome, po.tamanho
      FROM produtos_oficiais po
      JOIN categoria c ON po.categoria_id = c.id
      WHERE LOWER(f_unaccent(c.nome)) = LOWER(f_unaccent($1))
        AND similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) > 0.3 -- Limiar ajustável
      ORDER BY similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) DESC
      LIMIT 5; -- Limita o número de sugestões
    `;
    const res = await this.db.query(query, [categoriaAlias, nomeProdutoAlias]);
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
    const query = `
      SELECT id FROM categoria
      WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
    `;
    const res = await this.db.query(query, [nomeCategoria]);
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

  /**
   * Fecha o pool de conexões do banco de dados.
   * @returns {Promise<void>}
   */
  async closePool() {
    await this.db.closePool();
  }
}

module.exports = new Repository();
