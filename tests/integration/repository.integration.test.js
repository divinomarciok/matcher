const Repository = require('../../src/repository');
const db = require('../../src/db');
const logger = require('../../src/logging');

// Carrega as variáveis de ambiente para a conexão com o DB real
require('dotenv').config();

describe('Repository Integration Tests', () => {
  beforeAll(async () => {
    // Garante que o pool de conexões esteja pronto
    // Pode ser necessário limpar o banco de dados aqui para cada teste
    // ou usar um banco de dados de teste dedicado.
    logger.info('Iniciando testes de integração do Repository...');
  });

  afterAll(async () => {
    await Repository.closePool();
    logger.info('Testes de integração do Repository finalizados.');
  });

  it('deve encontrar ou criar um supermercado no DB real', async () => {
    // Limpar dados de teste antes de cada execução, se necessário
    // await db.query('DELETE FROM supermercado WHERE nome = $1', ['Supermercado Integracao']);

    const nome = 'Supermercado Integracao';
    const cidade = 'Cidade Integracao';

    // Tenta criar/encontrar
    const id = await Repository.findOrCreateSupermercado(nome, cidade);
    expect(id).toBeDefined();
    expect(typeof id).toBe('number');

    // Tenta encontrar novamente para verificar se retorna o mesmo ID
    const idAgain = await Repository.findOrCreateSupermercado(nome, cidade);
    expect(idAgain).toBe(id);

    // Testar com cidade nula
    const nomeSemCidade = 'Supermercado Integracao Sem Cidade';
    const idSemCidade = await Repository.findOrCreateSupermercado(nomeSemCidade, null);
    expect(idSemCidade).toBeDefined();
    expect(typeof idSemCidade).toBe('number');
    const idSemCidadeAgain = await Repository.findOrCreateSupermercado(nomeSemCidade, null);
    expect(idSemCidadeAgain).toBe(idSemCidade);

    // Limpar dados de teste após a execução, se necessário
    // await db.query('DELETE FROM supermercado WHERE id = $1', [id]);
    // await db.query('DELETE FROM supermercado WHERE id = $1', [idSemCidade]);
  }, 10000); // Aumenta o timeout para testes de integração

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
});
