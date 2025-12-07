const Repository = require('../../src/repository');
const db = require('../../src/db');
const logger = require('../../src/logging');
const { normalizeName } = require('../../src/utils');

// Carrega as variáveis de ambiente para a conexão com o DB real
require('dotenv').config();

describe('Repository Integration Tests', () => {
  let categoriaId;
  let estadoId;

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
    await db.query('DELETE FROM produtos_aliases;');
    // Limpa a tabela supermercado antes de cada teste para garantir isolamento
    await db.query('DELETE FROM supermercado;');
    // Limpa a tabela produtos_oficiais antes de cada teste para garantir isolamento
    await db.query('DELETE FROM produtos_oficiais;');
    // Limpa a tabela categoria antes de cada teste para garantir isolamento
    await db.query('DELETE FROM categoria WHERE nome != \'Integracao Categoria\';'); // Keep base category
    // Limpa a tabela estado_conservacao antes de cada teste para garantir isolamento
    await db.query('DELETE FROM estado_conservacao WHERE nome != \'Integracao Estado\';'); // Keep base state
  });

  afterAll(async () => {
    // Limpeza final
    await db.query("DELETE FROM categoria WHERE nome = 'Integracao Categoria';");
    await db.query("DELETE FROM estado_conservacao WHERE nome = 'Integracao Estado';");
    await Repository.closePool();
    logger.info('Testes de integração do Repository finalizados.');
  });

  it('deve encontrar ou criar um supermercado com a lógica corrigida', async () => {
    const nome = 'Supermercado Integracao Teste';
    const cidade = 'Cidade Integracao';
    const expectedNomeLower = normalizeName(nome);

    const id = await Repository.findOrCreateSupermercado(nome, cidade);
    expect(id).toBeDefined();

    const res = await db.query('SELECT nome_lower FROM supermercado WHERE id = $1', [id]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);

    const idAgain = await Repository.findOrCreateSupermercado(nome, cidade);
    expect(idAgain).toBe(id);

    // Limpeza específica para este teste, já que o beforeEach limpa a tabela toda.
    // O delete na afterAll não funcionaria se o teste falhasse antes de criar o supermercado
    // ou se o beforeEach já tivesse limpado.
    await db.query('DELETE FROM supermercado WHERE id = $1', [id]);
  }, 10000);

  it('deve criar um produto oficial com nome_lower correto', async () => {
    // Inserir categoria e estado_conservacao aqui para garantir que existam
    let catRes = await db.query("INSERT INTO categoria (nome, nome_lower) VALUES ('Test Cat Oficial', 'test cat oficial') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    let testCategoriaId = catRes.rows[0].id;
    
    let estRes = await db.query("INSERT INTO estado_conservacao (nome) VALUES ('Test Estado Oficial') ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id;");
    let testEstadoId = estRes.rows[0].id;

    const produto = {
      nome: 'Arroz Prato Fino Teste',
      descricao: 'Tipo 1, 5kg',
      unidade: 'kg',
      tamanho: '5',
      quantidade: '1',
      codbarra: `int-test-${Date.now()}`,
      ncm: '1006',
      cean: `it-${Date.now()}`.substring(0, 20),
      marca: 'Prato Fino',
      categoria_id: testCategoriaId,
      estado_conservacao_id: testEstadoId,
      image_id: null,
      imagem: null,
    };
    const expectedNomeLower = normalizeName(produto.nome);

    const produtoId = await Repository.createProdutoOficial(produto);
    expect(produtoId).toBeDefined();

    const res = await db.query('SELECT nome, nome_lower FROM produtos_oficiais WHERE id = $1', [produtoId]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome).toBe(produto.nome);
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);

    await db.query('DELETE FROM categoria WHERE id = $1', [testCategoriaId]);
    await db.query('DELETE FROM estado_conservacao WHERE id = $1', [testEstadoId]);
    // Cleanup for this test is handled by beforeEach and afterEach
  }, 10000);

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

    const alias = await Repository.findOrCreateProductAlias(nome, 'desc', 'un', '1', 'cat');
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
});
