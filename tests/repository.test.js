const Repository = require('../src/repository');
const logger = require('../src/logging');
const db = require('../src/db');

// Mocking the logger
jest.mock('../src/logging', () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

// Mocking the database
jest.mock('../src/db', () => ({
  getClient: jest.fn().mockResolvedValue({
    query: jest.fn(),
    release: jest.fn(),
  }),
}));

describe('Repository', () => {
  let client;

  beforeEach(() => {
    client = {
      query: jest.fn(),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValue(client);
    logger.info.mockClear();
    logger.error.mockClear();
  });

  describe('findOrCreateSupermercado', () => {
    it('should log "identify_supermercado" when a supermarket is found by name', async () => {
      const nome = 'Test Supermarket';
      const cidade = 'Test City';
      const existingId = 1;

      // Mock BEGIN
      client.query.mockResolvedValueOnce(undefined);
      // Mock query to find by name
      client.query.mockResolvedValueOnce({ rows: [{ id: existingId }] });

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);

      expect(supermercadoId).toBe(existingId);
      expect(logger.info).toHaveBeenCalledWith('Supermercado identificado', {
        action: 'identify_supermercado',
        supermercadoId: existingId,
        supermercadoNome: nome,
      });
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });

    it('should log "identify_supermercado" when a supermarket is found by name and city', async () => {
        const nome = 'Test Supermarket';
        const cidade = 'Test City';
        const existingId = 1;
  
        // Mock BEGIN
        client.query.mockResolvedValueOnce(undefined);
        // Mock query to NOT find by name only
        client.query.mockResolvedValueOnce({ rows: [] });
        // Mock query to find by name and city
        client.query.mockResolvedValueOnce({ rows: [{ id: existingId }] });
  
        const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);
  
        expect(supermercadoId).toBe(existingId);
        expect(logger.info).toHaveBeenCalledWith('Supermercado identificado', {
          action: 'identify_supermercado',
          supermercadoId: existingId,
          supermercadoNome: nome,
        });
        expect(client.query).toHaveBeenCalledWith('COMMIT');
      });

    it('should log "create_supermercado" when a new supermarket is created', async () => {
      const nome = 'New Supermarket';
      const cidade = 'New City';
      const newId = 2;

      // Mock BEGIN
      client.query.mockResolvedValueOnce(undefined); 
      // Mock find by name only
      client.query.mockResolvedValueOnce({ rows: [] });
      // Mock find by name and city
      client.query.mockResolvedValueOnce({ rows: [] });
      // Mock insert query
      client.query.mockResolvedValueOnce({ rows: [{ id: newId }] });

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);

      expect(supermercadoId).toBe(newId);
      expect(logger.info).toHaveBeenCalledWith('Supermercado criado', {
        action: 'create_supermercado',
        supermercadoId: newId,
        supermercadoNome: nome,
      });
      expect(client.query).toHaveBeenCalledWith('COMMIT');
    });
  });
});
