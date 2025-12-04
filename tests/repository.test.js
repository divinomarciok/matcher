const Repository = require('../src/repository');
const logger = require('../src/logging');
const db = require('../src/db');
const { normalizeName } = require('../src/utils');

// Mocking the logger
jest.mock('../src/logging', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

// Mocking the database
jest.mock('../src/db', () => ({
  getClient: jest.fn().mockResolvedValue({
    query: jest.fn(),
    release: jest.fn(),
  }),
  query: jest.fn(),
}));

jest.mock('../src/utils', () => ({
  normalizeName: jest.fn((name) => name ? name.toLowerCase().replace(/[áâãà]/g, 'a').replace(/[éêè]/g, 'e').replace(/[íì]/g, 'i').replace(/[óôõò]/g, 'o').replace(/[úù]/g, 'u').replace(/ç/g, 'c') : null),
}));


describe('Repository', () => {
  let client;

  beforeEach(() => {
    client = {
      query: jest.fn(),
      release: jest.fn(),
    };
    db.getClient.mockResolvedValue(client);
    db.query.mockClear();
    logger.info.mockClear();
    logger.error.mockClear();
    logger.warn.mockClear();
    normalizeName.mockClear();
  });

  describe('findOrCreateSupermercado', () => {
    it('should find an existing supermarket by name and return its ID', async () => {
      const nome = 'Existing Supermarket';
      const expectedId = 1;
      const expectedNomeLower = 'existing supermarket';
      normalizeName.mockReturnValue(expectedNomeLower);

      // Mock the initial SELECT to find the record
      db.query.mockResolvedValueOnce({ rows: [{ id: expectedId }] });
      Repository.db = db;

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, 'Any City');

      expect(supermercadoId).toBe(expectedId);
      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado WHERE nome_lower = $1'),
        [expectedNomeLower]
      );
      // Ensure INSERT was not called
      expect(db.query).not.toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO supermercado'),
        expect.any(Array)
      );
    });

    it('should create a new supermarket if it does not exist', async () => {
      const nome = 'New Supermarket';
      const cidade = 'New City';
      const newId = 2;
      const expectedNomeLower = 'new supermarket';
      normalizeName.mockReturnValue(expectedNomeLower);

      // Mock SELECT to find nothing, then mock INSERT
      db.query.mockResolvedValueOnce({ rows: [] }); // find
      db.query.mockResolvedValueOnce({ rows: [{ id: newId }] }); // insert
      Repository.db = db;

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);

      expect(supermercadoId).toBe(newId);
      expect(normalizeName).toHaveBeenCalledWith(nome);
      // Check find query was called
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id FROM supermercado WHERE nome_lower = $1'),
        [expectedNomeLower]
      );
      // Check insert query was called
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO supermercado (nome, cidade, nome_lower)'),
        [nome, cidade, expectedNomeLower]
      );
      expect(logger.info).toHaveBeenCalledWith('Supermercado criado', expect.any(Object));
    });

    it('should handle race condition and find the supermarket on second attempt', async () => {
      const nome = 'Race Condition Supermarket';
      const cidade = 'Race City';
      const existingId = 3;
      const expectedNomeLower = 'race condition supermarket';
      normalizeName.mockReturnValue(expectedNomeLower);

      // 1. First SELECT finds nothing
      db.query.mockResolvedValueOnce({ rows: [] });
      // 2. INSERT fails with unique_violation
      db.query.mockRejectedValueOnce({ code: '23505' });
      // 3. Second SELECT finds the record
      db.query.mockResolvedValueOnce({ rows: [{ id: existingId }] });
      Repository.db = db;

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);

      expect(supermercadoId).toBe(existingId);
      expect(logger.warn).toHaveBeenCalledWith('Condição de corrida detectada, buscando supermercado novamente.', { nome });
      expect(db.query).toHaveBeenCalledTimes(3);
    });
  });

  describe('findOfficialProduct', () => {
    it('should use nome_lower for exact match', async () => {
      const nome = 'Test Product';
      const expectedNomeLower = 'test product';
      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [{ id: 1 }] });
      Repository.db = db;

      await Repository.findOfficialProduct(nome, '1kg');

      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE nome_lower = $1'),
        [expectedNomeLower, '1kg']
      );
    });
  });

  describe('findOrCreateProductAlias', () => {
    const nome = 'Test Alias';
    const expectedNomeLower = 'test alias';
    const desc = 'desc';
    const tamanho = '1kg';
    const categoria = 'cat';
    const unidade = 'un';

    beforeEach(() => {
      normalizeName.mockReturnValue(expectedNomeLower);
    });

    it('should find and return an existing product alias', async () => {
      const existingAlias = { id: 10, produto_id_oficial: null };
      db.query.mockResolvedValueOnce({ rows: [existingAlias] });
      Repository.db = db;

      const result = await Repository.findOrCreateProductAlias(nome, desc, unidade, tamanho, categoria);

      expect(result).toBe(existingAlias);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('SELECT id, produto_id_oficial FROM produtos_aliases WHERE nome_lower = $1'),
        [expectedNomeLower]
      );
      expect(db.query).toHaveBeenCalledTimes(1);
    });

    it('should create a new product alias if none is found', async () => {
      const newAlias = { id: 11, produto_id_oficial: null };
      // 1. First SELECT finds nothing
      db.query.mockResolvedValueOnce({ rows: [] });
      // 2. INSERT succeeds
      db.query.mockResolvedValueOnce({ rows: [newAlias] });
      Repository.db = db;

      const result = await Repository.findOrCreateProductAlias(nome, desc, unidade, tamanho, categoria);

      expect(result).toBe(newAlias);
      expect(db.query).toHaveBeenCalledTimes(2);
      // Check INSERT call preserves original case for `nome`
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO produtos_aliases'),
        [nome, expectedNomeLower, desc, unidade, tamanho, categoria]
      );
      expect(logger.info).toHaveBeenCalledWith('Novo alias de produto criado.', { nome });
    });

    it('should handle race condition and find the alias on the second attempt', async () => {
      const existingAlias = { id: 12, produto_id_oficial: null };
      // 1. First SELECT finds nothing
      db.query.mockResolvedValueOnce({ rows: [] });
      // 2. INSERT fails with unique_violation
      db.query.mockRejectedValueOnce({ code: '23505' });
      // 3. Second SELECT finds the record
      db.query.mockResolvedValueOnce({ rows: [existingAlias] });
      Repository.db = db;

      const result = await Repository.findOrCreateProductAlias(nome, desc, unidade, tamanho, categoria);

      expect(result).toBe(existingAlias);
      expect(db.query).toHaveBeenCalledTimes(3);
      expect(logger.warn).toHaveBeenCalledWith('Condição de corrida detectada ao criar alias. Buscando novamente.', { nome });
    });

    it('should throw an error if insert fails for a reason other than unique violation', async () => {
      const otherError = new Error('Some other database error');
      // 1. First SELECT finds nothing
      db.query.mockResolvedValueOnce({ rows: [] });
      // 2. INSERT fails with a different error
      db.query.mockRejectedValueOnce(otherError);
      Repository.db = db;

      await expect(Repository.findOrCreateProductAlias(nome, desc, unidade, tamanho, categoria)).rejects.toThrow(otherError);
      expect(logger.error).toHaveBeenCalledWith('Erro em findOrCreateProductAlias ao inserir:', otherError);
    });
  });

  describe('createCategoria', () => {
    it('should insert a new category with a normalized name', async () => {
      const newId = 5;
      const expectedNomeLower = 'padaria';

      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [{ id: newId }] });
      Repository.db = db;

      const categoriaId = await Repository.createCategoria('Padaria', 'Pães e Bolos');

      expect(categoriaId).toBe(newId);
      expect(normalizeName).toHaveBeenCalledWith('Padaria');
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO categoria'),
        ['Padaria', expectedNomeLower, 'Pães e Bolos']
      );
    });
  });
});
