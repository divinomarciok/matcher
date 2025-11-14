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

// Helper function to normalize SQL queries for comparison
function normalizeSqlQuery(sql) {
  return sql.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .join(' ');
}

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
    const queryByNameOnlyExpected = `
        SELECT id FROM supermercado
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        LIMIT 1;
      `;
    const queryByNameAndCityExpected = (cidade) => `
          SELECT id FROM supermercado
          WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
           AND LOWER(f_unaccent(cidade)) = LOWER(f_unaccent($2)) LIMIT 1;
        `;
    const queryByNameAndNullCityExpected = `
          SELECT id FROM supermercado
          WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
           AND cidade IS NULL LIMIT 1;
        `;
    const insertQueryExpected = `
        INSERT INTO supermercado (nome, cidade)
        VALUES ($1, $2)
        RETURNING id
      `;

    it('deve retornar o ID de um supermercado existente buscando apenas por nome', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [{ id: 1 }] }) // SELECT by name only (found)
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado A', 'Cidade X');
      expect(result).toBe(1);
      expect(mockClient.query).toHaveBeenCalledTimes(3); // BEGIN, SELECT, COMMIT
      expect(normalizeSqlQuery(mockClient.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(queryByNameOnlyExpected));
      expect(mockClient.query.mock.calls[1][1]).toEqual(['Supermercado A']);
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve retornar o ID de um supermercado existente buscando por nome e cidade após falha na busca por nome', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [] }) // SELECT by name only (not found)
                      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // SELECT by name AND city (found)
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado B', 'Cidade Y');
      expect(result).toBe(2);
      expect(mockClient.query).toHaveBeenCalledTimes(4); // BEGIN, SELECT (name only), SELECT (name+city), COMMIT
      expect(normalizeSqlQuery(mockClient.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(queryByNameOnlyExpected));
      expect(mockClient.query.mock.calls[1][1]).toEqual(['Supermercado B']);

      expect(normalizeSqlQuery(mockClient.query.mock.calls[2][0])).toEqual(normalizeSqlQuery(queryByNameAndCityExpected('Cidade Y')));
      expect(mockClient.query.mock.calls[2][1]).toEqual(['Supermercado B', 'Cidade Y']);
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve retornar o ID de um supermercado existente com cidade nula buscando por nome em ambas as etapas', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [] }) // SELECT by name only (not found)
                      .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // SELECT by name AND city IS NULL (found)
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado C', null);
      expect(result).toBe(2);
      expect(mockClient.query).toHaveBeenCalledTimes(4); // BEGIN, SELECT (name only), SELECT (name+city IS NULL), COMMIT
      expect(normalizeSqlQuery(mockClient.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(queryByNameOnlyExpected));
      expect(mockClient.query.mock.calls[1][1]).toEqual(['Supermercado C']);

      expect(normalizeSqlQuery(mockClient.query.mock.calls[2][0])).toEqual(normalizeSqlQuery(queryByNameAndNullCityExpected));
      expect(mockClient.query.mock.calls[2][1]).toEqual(['Supermercado C']);
      expect(mockClient.release).toHaveBeenCalled();
    });


    it('deve criar um novo supermercado se não encontrado em nenhuma das buscas', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockResolvedValueOnce({ rows: [] }) // SELECT by name only (not found)
                      .mockResolvedValueOnce({ rows: [] }) // SELECT by name AND city (not found)
                      .mockResolvedValueOnce({ rows: [{ id: 3 }] }) // INSERT
                      .mockResolvedValueOnce({ rows: [] }); // COMMIT
      const result = await Repository.findOrCreateSupermercado('Supermercado D', 'Cidade Z');
      expect(result).toBe(3);
      expect(mockClient.query).toHaveBeenCalledTimes(5); // BEGIN, SELECT (name only), SELECT (name+city), INSERT, COMMIT
      expect(normalizeSqlQuery(mockClient.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(queryByNameOnlyExpected));
      expect(mockClient.query.mock.calls[1][1]).toEqual(['Supermercado D']);

      expect(normalizeSqlQuery(mockClient.query.mock.calls[2][0])).toEqual(normalizeSqlQuery(queryByNameAndCityExpected('Cidade Z')));
      expect(mockClient.query.mock.calls[2][1]).toEqual(['Supermercado D', 'Cidade Z']);

      expect(normalizeSqlQuery(mockClient.query.mock.calls[3][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(mockClient.query.mock.calls[3][1]).toEqual(['Supermercado D', 'Cidade Z']);
      expect(mockClient.release).toHaveBeenCalled();
    });

    it('deve fazer rollback em caso de erro', async () => {
      mockClient.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }) // BEGIN
                      .mockRejectedValueOnce(new Error('DB Error')) // SELECT (erro)
                      .mockResolvedValueOnce({ rows: [] }); // ROLLBACK
      await expect(Repository.findOrCreateSupermercado('Supermercado E', 'Cidade X')).rejects.toThrow('DB Error');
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