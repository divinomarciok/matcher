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
      const nomeLower = normalizeName(nome);
      await client.query('BEGIN');
      let res;
      let supermercadoId = null;

      // 1. Tentar encontrar apenas por nome (ignorando cidade)
      let queryByNameOnly = `
        SELECT id FROM supermercado
        WHERE nome_lower = $1
        LIMIT 1;
      `;
      res = await client.query(queryByNameOnly, [nomeLower]);

      if (res.rows.length > 0) {
        supermercadoId = res.rows[0].id;
      } else {
        // 2. Se não encontrou apenas por nome, tentar encontrar por nome E cidade
        //    (considerando cidade IS NULL se a cidade fornecida for null)
        let queryByNameAndCity = `
          SELECT id FROM supermercado
          WHERE nome_lower = $1
        `;
        let paramsByNameAndCity = [nomeLower];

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
        INSERT INTO supermercado (nome, cidade, nome_lower)
        VALUES ($1, $2, $3)
        RETURNING id
      `;
      const insertParams = [nome, cidade, nomeLower];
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
    const nomeLower = normalizeName(nomeProduto);

    // 1. Busca Exata
    let queryExact = `
      SELECT id FROM produtos_oficiais
      WHERE nome_lower = $1
        AND tamanho = $2
      LIMIT 1;
    `;
    let res = await this.db.query(queryExact, [nomeLower, tamanho]);
    if (res.rows.length > 0) {
      return res.rows[0].id;
    }

    // 2. Busca por Alta Similaridade (se a busca exata não retornar resultados)
    // Requer a extensão pg_trgm
    let querySimilarity = `
      SELECT id FROM produtos_oficiais
      WHERE similarity(nome_lower, $1) > 0.8
        AND tamanho = $2
      ORDER BY similarity(nome_lower, $1) DESC
      LIMIT 1;
    `;
    res = await this.db.query(querySimilarity, [nomeLower, tamanho]);
    if (res.rows.length > 0) {
      return res.rows[0].id;
    }

    return null;
  }

  async findProductAlias(nomeProduto, tamanho, descricao) {
    const nomeLower = normalizeName(nomeProduto);
    const query = `
      SELECT id, produto_id_oficial
      FROM produtos_aliases
      WHERE nome_lower = $1
        AND tamanho = $2
        AND LOWER(f_unaccent(COALESCE(descricao, ''))) = LOWER(f_unaccent(COALESCE($3, '')));
    `;
    const res = await this.db.query(query, [nomeLower, tamanho, descricao]);
    return res.rows.length > 0 ? res.rows[0] : null;
  }

  async createProductAlias(nome, descricao, unidade, tamanho, categoria) {
    const nomeLower = normalizeName(nome);
    const insertQuery = `
      INSERT INTO produtos_aliases (nome, nome_lower, descricao, unidade, tamanho, categoria, produto_id_oficial)
      VALUES ($1, $2, COALESCE($3, ''), $4, $5, $6, NULL)
      RETURNING id;
    `;
    const res = await this.db.query(insertQuery, [nome, nomeLower, descricao, unidade, tamanho, categoria]);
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
    const nomeProdutoLower = normalizeName(nomeProdutoAlias);
    const categoriaLower = normalizeName(categoriaAlias);
    const query = `
      SELECT po.id, po.nome, po.tamanho
      FROM produtos_oficiais po
      JOIN categoria c ON po.categoria_id = c.id
      WHERE c.nome_lower = $1
        AND similarity(po.nome_lower, $2) > 0.3 -- Limiar ajustável
      ORDER BY similarity(po.nome_lower, $2) DESC
      LIMIT 5; -- Limita o número de sugestões
    `;
    const res = await this.db.query(query, [categoriaLower, nomeProdutoLower]);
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
    const nomeLower = normalizeName(nomeCategoria);
    const query = `
      SELECT id FROM categoria
      WHERE nome_lower = $1
    `;
    const res = await this.db.query(query, [nomeLower]);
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
   * Fecha o pool de conexões do banco de dados.
   * @returns {Promise<void>}
   */
  async closePool() {
    await this.db.closePool();
  }
}

module.exports = new Repository();
