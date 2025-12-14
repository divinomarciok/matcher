const Repository = require('../../src/repository');
const db = require('../../src/db');
const logger = require('../../src/logging');

// Carrega as variáveis de ambiente para a conexão com o DB real
require('dotenv').config();

describe('Repository Integration Tests', () => {
  // Use a unique suffix for test data to avoid conflicts between test runs
  const TEST_SUFFIX = `_test_${Date.now()}`;
  let createdSupermercadoIds = [];
  let createdSupermercadoAliasIds = [];

  beforeAll(async () => {
    logger.info('Iniciando testes de integração do Repository...');
  });

  afterEach(async () => {
    // Clean up data created by tests in this run
    if (createdSupermercadoAliasIds.length > 0) {
      await db.query('DELETE FROM supermercado_aliases WHERE id = ANY($1)', [createdSupermercadoAliasIds]);
      createdSupermercadoAliasIds = [];
    }
    if (createdSupermercadoIds.length > 0) {
      await db.query('DELETE FROM supermercado WHERE id = ANY($1)', [createdSupermercadoIds]);
      createdSupermercadoIds = [];
    }
    await db.query(`DELETE FROM precos WHERE produto_id_oficial = $1 OR produto_alias_id = $2`, [99999, 88888]);
    await db.query(`DELETE FROM precos WHERE produto_id_oficial = $1 OR produto_alias_id = $2`, [99998, 88889]);
  });

  afterAll(async () => {
    await Repository.closePool();
    logger.info('Testes de integração do Repository finalizados.');
  });

  it('deve encontrar ou criar referências de supermercado no DB real', async () => {
    const nomeNovoAlias = 'Supermercado Teste Alias Novo' + TEST_SUFFIX;
    const normalizedNomeNovoAlias = Repository._normalizeName(nomeNovoAlias);
    const nomeOficialExistente = 'Supermercado Teste Oficial Existente' + TEST_SUFFIX;
    const normalizedNomeOficialExistente = Repository._normalizeName(nomeOficialExistente);
    let officialId;

    // Pre-create an official supermarket for testing
    const createOfficialRes = await db.query(
      `INSERT INTO supermercado (nome, nome_lower) VALUES ($1, $2) RETURNING id`,
      [nomeOficialExistente, normalizedNomeOficialExistente]
    );
    officialId = createOfficialRes.rows[0].id;
    createdSupermercadoIds.push(officialId);

    // Scenario 1: New alias
    const resultNewAlias = await Repository.getOrCreateSupermercadoReferences({ nome: nomeNovoAlias });
    expect(resultNewAlias.supermercadoId).toBeNull();
    expect(typeof resultNewAlias.supermercadoAliasId).toBe('number');
    createdSupermercadoAliasIds.push(resultNewAlias.supermercadoAliasId);

    // Scenario 2: Existing official supermarket (should find official and create/find linked alias)
    const resultExistingOfficial = await Repository.getOrCreateSupermercadoReferences({ nome: nomeOficialExistente });
    expect(resultExistingOfficial.supermercadoId).toBe(officialId);
    expect(typeof resultExistingOfficial.supermercadoAliasId).toBe('number');
    createdSupermercadoAliasIds.push(resultExistingOfficial.supermercadoAliasId);

    // Scenario 3: Call again for the new alias, should return same alias ID
    const resultNewAliasAgain = await Repository.getOrCreateSupermercadoReferences({ nome: nomeNovoAlias });
    expect(resultNewAliasAgain.supermercadoId).toBeNull();
    expect(resultNewAliasAgain.supermercadoAliasId).toBe(resultNewAlias.supermercadoAliasId);
  }, 15000);

  it('deve encontrar o ID de uma categoria existente', async () => {
    // Assumindo que 'Carnes' existe no seu banco de dados de teste
    const categoriaId = await Repository.findCategoriaId('Carnes');
    expect(categoriaId).toBeDefined();
    expect(typeof categoriaId).toBe('number');
  });

  it('deve retornar null para uma categoria não existente', async () => {
    const categoriaId = await Repository.findCategoriaId('Categoria Inexistente Teste');
    expect(categoriaId).toBeNull();
  });

  it('deve encontrar o ID de um estado de conservação existente', async () => {
    // Assumindo que 'Congelado' existe no seu banco de dados de teste
    const estadoId = await Repository.findEstadoConservacaoId('Congelado');
    expect(estadoId).toBeDefined();
    expect(typeof estadoId).toBe('number');
  });

  it('deve retornar null para um estado de conservação não existente', async () => {
    const estadoId = await Repository.findEstadoConservacaoId('Estado Inexistente Teste');
    expect(estadoId).toBeNull();
  });

  // T006: Integration tests for getOrCreateSupermercadoReferences and savePrice
  describe('getOrCreateSupermercadoReferences and savePrice Integration (T006)', () => {
    let testProdutoOficialId;
    let testProdutoAliasId;

    beforeAll(async () => {
      // Criar um produto oficial para os testes de savePrice
      const createProdutoOficialRes = await db.query(
        `INSERT INTO produtos_oficiais (nome, nome_lower, codbarra) VALUES ($1, $2, $3) RETURNING id`,
        [`Produto Oficial Teste savePrice` + TEST_SUFFIX, Repository._normalizeName(`Produto Oficial Teste savePrice` + TEST_SUFFIX), `12345${TEST_SUFFIX}`]
      );
      testProdutoOficialId = createProdutoOficialRes.rows[0].id;

      // Criar um alias de produto para os testes de savePrice
      const createProdutoAliasRes = await db.query(
        `INSERT INTO produtos_aliases (nome, nome_lower, produto_id_oficial) VALUES ($1, $2, $3) RETURNING id`,
        [`Produto Alias Teste savePrice` + TEST_SUFFIX, Repository._normalizeName(`Produto Alias Teste savePrice` + TEST_SUFFIX), testProdutoOficialId]
      );
      testProdutoAliasId = createProdutoAliasRes.rows[0].id;
    });

    afterAll(async () => {
      // Limpar os produtos criados
      await db.query(`DELETE FROM produtos_aliases WHERE id = $1`, [testProdutoAliasId]);
      await db.query(`DELETE FROM produtos_oficiais WHERE id = $1`, [testProdutoOficialId]);
    });

    it('should find an existing official supermarket', async () => {
      const nomeOficial = 'Mercado Central' + TEST_SUFFIX;
      const normalizedNomeOficial = Repository._normalizeName(nomeOficial);
      // First, create an official supermarket directly
      const createRes = await db.query(`INSERT INTO supermercado (nome, nome_lower) VALUES ($1, $2) RETURNING id`, [nomeOficial, normalizedNomeOficial]);
      const officialSupermercadoId = createRes.rows[0].id;
      createdSupermercadoIds.push(officialSupermercadoId);

      const result = await Repository.getOrCreateSupermercadoReferences({ nome: nomeOficial });
      expect(result).toEqual({ supermercadoId: officialSupermercadoId, supermercadoAliasId: expect.any(Number) });
    });

    it('should find an existing linked alias', async () => {
      const nomeOficial = 'Super Rede' + TEST_SUFFIX;
      const normalizedNomeOficial = Repository._normalizeName(nomeOficial);
      const nomeAlias = 'Super Redinha' + TEST_SUFFIX;
      const normalizedNomeAlias = Repository._normalizeName(nomeAlias);

      // Create official supermarket
      const createOfficialRes = await db.query(`INSERT INTO supermercado (nome, nome_lower) VALUES ($1, $2) RETURNING id`, [nomeOficial, normalizedNomeOficial]);
      const officialSupermercadoId = createOfficialRes.rows[0].id;
      createdSupermercadoIds.push(officialSupermercadoId);

      // Create linked alias
      const createAliasRes = await db.query(`INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, $3) RETURNING id`, [nomeAlias, normalizedNomeAlias, officialSupermercadoId]);
      const aliasId = createAliasRes.rows[0].id;
      createdSupermercadoAliasIds.push(aliasId);

      const result = await Repository.getOrCreateSupermercadoReferences({ nome: nomeAlias });
      expect(result).toEqual({ supermercadoId: officialSupermercadoId, supermercadoAliasId: aliasId });
    });

    it('should find an existing unlinked alias', async () => {
      const nomeAlias = 'Mercearia do Zé' + TEST_SUFFIX;
      const normalizedNomeAlias = Repository._normalizeName(nomeAlias);

      // Create unlinked alias
      const createAliasRes = await db.query(`INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, NULL) RETURNING id`, [nomeAlias, normalizedNomeAlias]);
      const aliasId = createAliasRes.rows[0].id;
      createdSupermercadoAliasIds.push(aliasId);

      const result = await Repository.getOrCreateSupermercadoReferences({ nome: nomeAlias });
      expect(result).toEqual({ supermercadoId: null, supermercadoAliasId: aliasId });
    });

    it('should create a new alias if none exists', async () => {
      const novoNome = 'Supermercado Novo' + TEST_SUFFIX;

      const result = await Repository.getOrCreateSupermercadoReferences({ nome: novoNome });
      expect(result.supermercadoId).toBeNull();
      expect(typeof result.supermercadoAliasId).toBe('number');
      createdSupermercadoAliasIds.push(result.supermercadoAliasId);

      // Verify alias creation in DB
      const checkAliasRes = await db.query(`SELECT id FROM supermercado_aliases WHERE id = $1`, [result.supermercadoAliasId]);
      expect(checkAliasRes.rows.length).toBe(1);
    });

    it('should save a price with both supermercadoId and supermercadoAliasId', async () => {
      const nomeOficial = 'Loja Master' + TEST_SUFFIX;
      const normalizedNomeOficial = Repository._normalizeName(nomeOficial);
      const nomeAlias = 'Loja Masterzinha' + TEST_SUFFIX;
      const normalizedNomeAlias = Repository._normalizeName(nomeAlias);

      const createOfficialRes = await db.query(`INSERT INTO supermercado (nome, nome_lower) VALUES ($1, $2) RETURNING id`, [nomeOficial, normalizedNomeOficial]);
      const officialSupermercadoId = createOfficialRes.rows[0].id;
      createdSupermercadoIds.push(officialSupermercadoId);

      const createAliasRes = await db.query(`INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, $3) RETURNING id`, [nomeAlias, normalizedNomeAlias, officialSupermercadoId]);
      const aliasId = createAliasRes.rows[0].id;
      createdSupermercadoAliasIds.push(aliasId);

      const valor = 15.99;
      const dataInicio = new Date();
      const dataFim = new Date();
      const produtoAliasId = testProdutoAliasId; // Usar ID real
      const produtoOficialId = testProdutoOficialId; // Usar ID real

      await Repository.savePrice(valor, officialSupermercadoId, dataInicio, dataFim, produtoAliasId, produtoOficialId, aliasId);

      const checkPriceRes = await db.query(
        `SELECT valor, supermercado_id, supermercado_alias_id FROM precos WHERE produto_alias_id = $1 AND produto_id_oficial = $2`,
        [produtoAliasId, produtoOficialId]
      );
      expect(checkPriceRes.rows.length).toBe(1);
      expect(checkPriceRes.rows[0].valor).toBe(valor.toFixed(2));
      expect(checkPriceRes.rows[0].supermercado_id).toBe(officialSupermercadoId);
      expect(checkPriceRes.rows[0].supermercado_alias_id).toBe(aliasId);
    });

    it('should save a price with null supermercadoId and valid supermercadoAliasId', async () => {
      const nomeAlias = 'Hortifruti' + TEST_SUFFIX;
      const normalizedNomeAlias = Repository._normalizeName(nomeAlias);

      const createAliasRes = await db.query(`INSERT INTO supermercado_aliases (nome, nome_lower, supermercado_id) VALUES ($1, $2, NULL) RETURNING id`, [nomeAlias, normalizedNomeAlias]);
      const aliasId = createAliasRes.rows[0].id;
      createdSupermercadoAliasIds.push(aliasId);

      const valor = 5.50;
      const dataInicio = new Date();
      const dataFim = new Date();
      const produtoAliasId = testProdutoAliasId; // Usar ID real
      const produtoOficialId = testProdutoOficialId; // Usar ID real

      await Repository.savePrice(valor, null, dataInicio, dataFim, produtoAliasId, produtoOficialId, aliasId);

      const checkPriceRes = await db.query(
        `SELECT valor, supermercado_id, supermercado_alias_id FROM precos WHERE produto_alias_id = $1 AND produto_id_oficial = $2`,
        [produtoAliasId, produtoOficialId]
      );
      expect(checkPriceRes.rows.length).toBe(1);
      expect(checkPriceRes.rows[0].valor).toBe(valor.toFixed(2));
      expect(checkPriceRes.rows[0].supermercado_id).toBeNull();
      expect(checkPriceRes.rows[0].supermercado_alias_id).toBe(aliasId);
    });
  });
});