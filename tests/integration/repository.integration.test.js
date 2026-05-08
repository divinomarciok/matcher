const Repository = require('../../src/repository');
const db = require('../../src/db');
const logger = require('../../src/logging');
const { normalizeName } = require('../../src/utils');

describe('Repository Integration Tests', () => {
  // Use a unique suffix for test data to avoid conflicts between test runs
  const TEST_SUFFIX = `_test_${Date.now()}`;
  let createdSupermercadoIds = [];
  let createdSupermercadoAliasIds = [];

  beforeAll(async () => {
    logger.info(`Iniciando testes de integração no banco: ${process.env.PGDATABASE}`);
    // Garante que dados de teste comuns existam
    await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ('Integracao Categoria', 'integracao categoria') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    await db.query("INSERT INTO estado_conservacao (nome) VALUES ('Integracao Estado') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
  });

  beforeEach(async () => {
    // Limpa apenas categorias e estados de teste, mantendo os dados base
    await db.query("DELETE FROM categoria WHERE nome NOT IN ('Integracao Categoria', 'Test Cat Oficial Find', 'Categoria Find Test É');");
    await db.query("DELETE FROM estado_conservacao WHERE nome NOT IN ('Integracao Estado', 'Test Estado Oficial Find');");
  });

  afterEach(async () => {
    // Limpeza cirúrgica: remove apenas o que foi criado neste teste
    if (createdSupermercadoAliasIds.length > 0) {
      await db.query('DELETE FROM supermercado_aliases WHERE id = ANY($1)', [createdSupermercadoAliasIds]);
      createdSupermercadoAliasIds = [];
    }
    if (createdSupermercadoIds.length > 0) {
      await db.query('DELETE FROM supermercado WHERE id = ANY($1)', [createdSupermercadoIds]);
      createdSupermercadoIds = [];
    }
    // Limpeza de preços vinculados aos IDs de teste (usando sufixos ou deletando o que foi criado)
    // O ideal seria capturar os IDs de precos criados também, mas como o sufixo é único por execução, 
    // a chance de colisão é zero.
    await db.query(`DELETE FROM precos WHERE image_id = '21148280-343a-4b72-b3b3-41d2c24ca286'`);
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
    const nomeCategoria = 'Categoria Existente Temporaria' + TEST_SUFFIX;
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ($1, $2) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;", [nomeCategoria, normalizeName(nomeCategoria)]);
    const testCategoriaId = catRes.rows[0].id;

    const id = await Repository.findCategoriaId(nomeCategoria);
    expect(id).toBe(testCategoriaId);

    await db.query('DELETE FROM categoria WHERE id = $1', [testCategoriaId]);
  });

  it('deve retornar null para uma categoria não existente', async () => {
    const id = await Repository.findCategoriaId('Categoria Inexistente Teste' + TEST_SUFFIX);
    expect(id).toBeNull();
  });

  it('deve criar um alias de produto com nome_lower correto e image_id', async () => {
    const nome = `Produto Alias Teste Äç ${Date.now()}`;
    const expectedNomeLower = normalizeName(nome);
    const imageId = '21148280-343a-4b72-b3b3-41d2c24ca286'; // UUID válido do DB

    const alias = await Repository.getOrCreateProductAlias({ nome, descricao: 'desc', unidade: 'un', tamanho: '1', categoria: 'cat', imageId });
    expect(alias).toBeDefined();
    expect(alias.id).toBeDefined();

    const res = await db.query('SELECT nome, nome_lower, image_id FROM produtos_aliases WHERE id = $1', [alias.id]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome).toBe(nome); 
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);
    expect(res.rows[0].image_id).toBe(imageId);
    
    // Cleanup alias
    await db.query('DELETE FROM produtos_aliases WHERE id = $1', [alias.id]);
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
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ($1, $2) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;", ['Test Cat Oficial' + TEST_SUFFIX, 'test cat oficial' + TEST_SUFFIX]);
    let testCategoriaId = catRes.rows[0].id;
    
    let estRes = await db.query("INSERT INTO estado_conservacao (nome) VALUES ($1) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;", ['Test Estado Oficial' + TEST_SUFFIX]);
    let testEstadoId = estRes.rows[0].id;

    const nome = 'Produto Find Test Ñ' + TEST_SUFFIX;
    const produto = {
      nome: nome,
      codbarra: `find-test-${Date.now()}`,
      cean: `ft-${Date.now()}`.substring(0, 20),
      categoria_id: testCategoriaId,
      estado_conservacao_id: testEstadoId,
      tamanho: '1kg'
    };
    const produtoId = await Repository.createProdutoOficial(produto);

    const found = await Repository.findOfficialProduct(nome.toLowerCase(), '1kg');
    expect(found.id).toBe(produtoId);

    await db.query('DELETE FROM produtos_oficiais WHERE id = $1', [produtoId]);
    await db.query('DELETE FROM categoria WHERE id = $1', [testCategoriaId]);
    await db.query('DELETE FROM estado_conservacao WHERE id = $1', [testEstadoId]);
  });

  // T006: Integration tests for getOrCreateSupermercadoReferences and savePrice
  describe('getOrCreateSupermercadoReferences and savePrice Integration (T006)', () => {
    let testProdutoOficialId;
    let testProdutoAliasId;

    beforeAll(async () => {
      // Criar um produto oficial para os testes de savePrice
      const createProdutoOficialRes = await db.query(
        `INSERT INTO produtos_oficiais (nome, nome_lower, codbarra) VALUES ($1, $2, $3) RETURNING id`,
        [`Produto Oficial savePrice` + TEST_SUFFIX, Repository._normalizeName(`Produto Oficial savePrice` + TEST_SUFFIX), `12345${Date.now()}`]
      );
      testProdutoOficialId = createProdutoOficialRes.rows[0].id;

      // Criar um alias de produto para os testes de savePrice
      const createProdutoAliasRes = await db.query(
        `INSERT INTO produtos_aliases (nome, nome_lower, produto_id_oficial) VALUES ($1, $2, $3) RETURNING id`,
        [`Produto Alias savePrice` + TEST_SUFFIX, Repository._normalizeName(`Produto Alias savePrice` + TEST_SUFFIX), testProdutoOficialId]
      );
      testProdutoAliasId = createProdutoAliasRes.rows[0].id;
    });

    afterAll(async () => {
      // Limpar os produtos criados
      await db.query(`DELETE FROM produtos_aliases WHERE id = $1`, [testProdutoAliasId]);
      await db.query(`DELETE FROM produtos_oficiais WHERE id = $1`, [testProdutoOficialId]);
    });

    it('should save a price with both supermercadoId and supermercadoAliasId and imageId', async () => {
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
      const imageId = '21148280-343a-4b72-b3b3-41d2c24ca286';

      await Repository.savePrice(valor, officialSupermercadoId, dataInicio, dataFim, testProdutoAliasId, testProdutoOficialId, aliasId, imageId);

      const checkPriceRes = await db.query(
        `SELECT valor, supermercado_id, supermercado_alias_id, image_id FROM precos WHERE produto_alias_id = $1 AND produto_id_oficial = $2`,
        [testProdutoAliasId, testProdutoOficialId]
      );
      expect(checkPriceRes.rows.length).toBe(1);
      expect(checkPriceRes.rows[0].image_id).toBe(imageId);
    });
  });
});
