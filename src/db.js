const { Pool } = require('pg');
const logger = require('./logging');

/**
 * Configura e gerencia o pool de conexões com o banco de dados PostgreSQL.
 * As credenciais são carregadas das variáveis de ambiente.
 */
const pool = new Pool({
  user: process.env.PGUSER,
  host: process.env.PGHOST,
  database: process.env.PGDATABASE,
  password: process.env.PGPASSWORD,
  port: process.env.PGPORT,
});

pool.on('error', (err) => {
  logger.error('Erro inesperado no pool de conexões do PostgreSQL:', err);
  process.exit(1); // Encerrar o processo em caso de erro fatal no pool
});

module.exports = {
  /**
   * Executa uma query SQL no banco de dados.
   * @param {string} text - A string da query SQL.
   * @param {Array<any>} [params] - Parâmetros para a query.
   * @returns {Promise<QueryResult>} O resultado da query.
   */
  query: (text, params) => pool.query(text, params),
  /**
   * Obtém um cliente de conexão do pool.
   * @returns {Promise<PoolClient>} Um cliente de conexão.
   */
  getClient: () => pool.connect(),
  /**
   * Fecha todas as conexões no pool.
   * @returns {Promise<void>}
   */
  closePool: () => pool.end(),
};
