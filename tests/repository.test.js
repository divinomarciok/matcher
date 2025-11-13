const Repository = require('../src/repository');
const db = require('../src/db');
const logger = require('../src/logging');

jest.mock('../src/db', () => ({
  query: jest.fn(),
  getClient: jest.fn(),
  closePool: jest.fn(),
}));

jest.mock('../src/logging', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('Repository', () => {
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockClient = {
      query: jest.fn(),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValue(mockClient);
  });

  describe('findOrCreateSupermercado', () => {
    it('deve retornar o ID de um supermercado existente com cidade', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // SELECT com cidade
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado A', 'Cidade X');
      expect(result).toBe(1);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado'),
        ['Supermercado A', 'Cidade X']
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve retornar o ID de um supermercado existente sem cidade', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [] }) // SELECT com cidade (não encontra)
                      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // SELECT sem cidade (encontra)
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado B', null);
      expect(result).toBe(2);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado'),
        ['Supermercado B']
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve criar um novo supermercado se não encontrado', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [] }) // SELECT com cidade (não encontra)
                      .mockResolvedValueOnce({ rows: [] }) // SELECT sem cidade (não encontra)
                      .mockResolvedValueOnce({ rows: [{ id: 3 }] }) // INSERT
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado C', 'Cidade Y');
      expect(result).toBe(3);
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado'),
        ['Supermercado C', 'Cidade Y']
      );
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado'),
        ['Supermercado C']
      );
      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO supermercado'),
        ['Supermercado C', 'Cidade Y']
      );
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve fazer rollback em caso de erro', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [] }) // BEGIN
                      .mockRejectedValueOnce(new Error('DB Error')) // SELECT (erro)
                      .mockResolvedValueOnce({ rows: [] }); // ROLLBACK
      await expect(Repository.findOrCreateSupermercado('Supermercado D', 'Cidade Z')).rejects.toThrow('DB Error');
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
      expect(logger.error).toHaveBeenCalled();
      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  describe('findCategoriaId', () => {
    it('deve retornar o ID da categoria se encontrada', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 10 }] });
      const result = await Repository.findCategoriaId('Carnes');
      expect(result).toBe(10);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM categoria'),
        ['Carnes']
      );
    });

    it('deve retornar null se a categoria não for encontrada', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await Repository.findCategoriaId('Categoria Inexistente');
      expect(result).toBeNull();
    });
  });

  describe('findEstadoConservacaoId', () => {
    it('deve retornar o ID do estado de conservação se encontrado', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 20 }] });
      const result = await Repository.findEstadoConservacaoId('Congelado');
      expect(result).toBe(20);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM estado_conservacao'),
        ['Congelado']
      );
    });

    it('deve retornar null se o estado de conservação não for encontrado', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await Repository.findEstadoConservacaoId('Estado Inexistente');
      expect(result).toBeNull();
    });
  });
});
