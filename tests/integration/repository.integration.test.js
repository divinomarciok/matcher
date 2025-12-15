const Repository = require('../../src/repository');
const db = require('../../src/db');
const logger = require('../../src/logging');
const { normalizeName } = require('../../src/utils');

// Carrega as variáveis de ambiente para a conexão com o DB real
require('dotenv').config();

describe('Repository Integration Tests', () => {
  // Use a unique suffix for test data to avoid conflicts between test runs
  const TEST_SUFFIX = `_test_${Date.now()}`;
  let createdSupermercadoIds = [];
  let createdSupermercadoAliasIds = [];

  beforeAll(async () => {
    logger.info('Iniciando testes de integração do Repository...');
    // Garante que dados de teste comuns existam
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ('Integracao Categoria', 'integracao categoria') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    categoriaId = catRes.rows[0].id;
    
    let estRes = await db.query("INSERT INTO estado_conservacao (nome) VALUES ('Integracao Estado') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    estadoId = estRes.rows[0].id;
  });

  beforeEach(async () => {
    // Limpa a tabela produtos_aliases antes de cada teste para garantir isolamento
    // await db.query('DELETE FROM produtos_aliases;'); // Removido para testes T006
    // Limpa a tabela supermercado antes de cada teste para garantir isolamento
    await db.query('DELETE FROM supermercado;');
    // Limpa a tabela produtos_oficiais antes de cada teste para garantir isolamento
    // await db.query('DELETE FROM produtos_oficiais;'); // Removido para testes T006
    // Limpa a tabela categoria antes de cada teste para garantir isolamento
    await db.query('DELETE FROM categoria WHERE nome != \'Integracao Categoria\';'); // Keep base category
    // Limpa a tabela estado_conservacao antes de cada teste para garantir isolamento
    await db.query('DELETE FROM estado_conservacao WHERE nome != \'Integracao Estado\';'); // Keep base state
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
    // Limpeza final
    await db.query("DELETE FROM categoria WHERE nome = 'Integracao Categoria';");
    await db.query("DELETE FROM estado_conservacao WHERE nome = 'Integracao Estado';");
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
    const nomeCategoria = 'Categoria Existente Temporaria';
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ($1, $2) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;", [nomeCategoria, normalizeName(nomeCategoria)]);
    const testCategoriaId = catRes.rows[0].id;

    const id = await Repository.findCategoriaId(nomeCategoria);
    expect(id).toBe(testCategoriaId);

    await db.query('DELETE FROM categoria WHERE id = $1', [testCategoriaId]);
  });

  it('deve retornar null para uma categoria não existente', async () => {
    const id = await Repository.findCategoriaId('Categoria Inexistente Teste');
    expect(id).toBeNull();
  });

  it('deve criar um alias de produto com nome_lower correto', async () => {
    const nome = `Produto Alias Teste Äç ${Date.now()}`;
    const expectedNomeLower = normalizeName(nome);

    const alias = await Repository.getOrCreateProductAlias({ nome, descricao: 'desc', unidade: 'un', tamanho: '1', categoria: 'cat' });
    expect(alias).toBeDefined();
    expect(alias.id).toBeDefined();

    const res = await db.query('SELECT nome, nome_lower FROM produtos_aliases WHERE id = $1', [alias.id]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome).toBe(nome); // Verifica que o nome original foi preservado
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);

    // Não é necessário DELETE explícito aqui, o beforeEach/afterEach cuida
  }, 10000);

  it('deve criar uma categoria com nome_lower correto', async () => {
    const nome = `Categoria Teste Í ${Date.now()}`;
    const expectedNomeLower = normalizeName(nome);

    const id = await Repository.createCategoria(nome, 'desc');
    expect(id).toBeDefined();

    const res = await db.query('SELECT nome_lower FROM categoria WHERE id = $1', [id]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);

    await db.query('DELETE FROM categoria WHERE id = $1', [id]);
  }, 10000);

  it('deve encontrar um produto oficial pelo nome normalizado', async () => {
    // Inserir categoria e estado_conservacao aqui para garantir que existam
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ('Test Cat Oficial Find', 'test cat oficial find') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    let testCategoriaId = catRes.rows[0].id;
    
    let estRes = await db.query("INSERT INTO estado_conservacao (nome) VALUES ('Test Estado Oficial Find') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    let testEstadoId = estRes.rows[0].id;

    const produto = {
      nome: 'Produto Find Test Ñ',
      codbarra: `find-test-${Date.now()}`,
      cean: `ft-${Date.now()}`.substring(0, 20),
      categoria_id: testCategoriaId,
      estado_conservacao_id: testEstadoId,
      tamanho: '1kg'
    };
    const produtoId = await Repository.createProdutoOficial(produto);

    const foundId = await Repository.findOfficialProduct('produto find test n', '1kg');
    expect(foundId).toBe(produtoId);

    await db.query('DELETE FROM categoria WHERE id = $1', [testCategoriaId]);
    await db.query('DELETE FROM estado_conservacao WHERE id = $1', [testEstadoId]);
    // Cleanup for this test is handled by beforeEach and afterEach
  });

  it('deve encontrar uma categoria pelo nome normalizado', async () => {
    const nome = `Categoria Find Test É ${Date.now()}`;
    const id = await Repository.createCategoria(nome, 'desc');

    const foundId = await Repository.findCategoriaId(nome);
    expect(foundId).toBe(id);

    await db.query('DELETE FROM categoria WHERE id = $1', [id]);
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