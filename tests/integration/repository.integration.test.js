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

    await db.query('DELETE FROM supermercado WHERE id = $1', [id]);
  }, 10000);

  it('deve criar um produto oficial com nome_lower correto', async () => {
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
      categoria_id: categoriaId,
      estado_conservacao_id: estadoId,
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

    await db.query('DELETE FROM produtos_oficiais WHERE id = $1', [produtoId]);
  }, 10000);

  it('deve encontrar o ID de uma categoria existente', async () => {
    const id = await Repository.findCategoriaId('Integracao Categoria');
    expect(id).toBe(categoriaId);
  });

  it('deve retornar null para uma categoria não existente', async () => {
    const id = await Repository.findCategoriaId('Categoria Inexistente Teste');
    expect(id).toBeNull();
  });

  it('deve criar um alias de produto com nome_lower correto', async () => {
    const nome = `Produto Alias Teste Äç ${Date.now()}`;
    const expectedNomeLower = normalizeName(nome);

    // Limpa qualquer resquício de uma execução de teste anterior que tenha falhado
    await db.query('DELETE FROM produtos_aliases WHERE nome_lower = $1', [expectedNomeLower]);

    const alias = await Repository.findOrCreateProductAlias(nome, 'desc', 'un', '1', 'cat');
    expect(alias).toBeDefined();
    expect(alias.id).toBeDefined();

    const res = await db.query('SELECT nome_lower FROM produtos_aliases WHERE id = $1', [alias.id]);
    expect(res.rows.length).toBe(1);
    expect(res.rows[0].nome_lower).toBe(expectedNomeLower);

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
    const produto = {
      nome: 'Produto Find Test Ñ',
      codbarra: `find-test-${Date.now()}`,
      cean: `ft-${Date.now()}`.substring(0, 20),
      categoria_id: categoriaId,
      estado_conservacao_id: estadoId,
      tamanho: '1kg'
    };
    const produtoId = await Repository.createProdutoOficial(produto);

    const foundId = await Repository.findOfficialProduct('produto find test n', '1kg');
    expect(foundId).toBe(produtoId);

    await db.query('DELETE FROM produtos_oficiais WHERE id = $1', [produtoId]);
  });

  it('deve encontrar uma categoria pelo nome normalizado', async () => {
    const nome = `Categoria Find Test É ${Date.now()}`;
    const id = await Repository.createCategoria(nome, 'desc');

    const foundId = await Repository.findCategoriaId(nome);
    expect(foundId).toBe(id);

    await db.query('DELETE FROM categoria WHERE id = $1', [id]);
  });
});
