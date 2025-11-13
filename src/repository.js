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

      // 1. Tentar encontrar por nome e cidade (se cidade não for nula)
      let query = `
        SELECT id FROM supermercado
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
      `;
      let params = [nome];

      if (cidade) {
        query += ` AND LOWER(f_unaccent(cidade)) = LOWER(f_unaccent($2))`;
        params.push(cidade);
      } else {
        query += ` AND cidade IS NULL`;
      }

      let res = await client.query(query, params);

      if (res.rows.length > 0) {
        await client.query('COMMIT');
        return res.rows[0].id;
      }

      // 2. Se não encontrou com cidade, tentar encontrar apenas por nome (se cidade for nula)
      if (cidade) { // Se a busca inicial foi com cidade, tentar sem cidade
        query = `
          SELECT id FROM supermercado
          WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
          AND cidade IS NULL
        `;
        params = [nome];
        res = await client.query(query, params);
        if (res.rows.length > 0) {
          await client.query('COMMIT');
          return res.rows[0].id;
        }
      }

      // 3. Se não encontrou, inserir novo
      const insertQuery = `
        INSERT INTO supermercado (nome, cidade)
        VALUES ($1, $2)
        RETURNING id
      `;
      const insertParams = [nome, cidade];
      res = await client.query(insertQuery, insertParams);
      await client.query('COMMIT');
      return res.rows[0].id;

    } catch (e) {
      await client.query('ROLLBACK');
      this.logger.error('Erro em findOrCreateSupermercado:', e);
      throw e;
    } finally {
      client.release();
    }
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
