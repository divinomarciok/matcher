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

  describe('findProductAlias', () => {
    it('should use nome_lower for name match', async () => {
      const nome = 'Test Alias';
      const expectedNomeLower = 'test alias';
      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [] });
      Repository.db = db;

      await Repository.findProductAlias(nome, '1kg', 'desc');

      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE nome_lower = $1'),
        expect.arrayContaining([expectedNomeLower, '1kg', 'desc'])
      );
    });
  });

  describe('findCategoriaId', () => {
    it('should use nome_lower for category match', async () => {
      const nome = 'Test Category';
      const expectedNomeLower = 'test category';
      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [] });
      Repository.db = db;

      await Repository.findCategoriaId(nome);

      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE nome_lower = $1'),
        [expectedNomeLower]
      );
    });
  });

  describe('generateLinkingSuggestions', () => {
    it('should use nome_lower for suggestions', async () => {
      const produtoNome = 'Prod Test';
      const categoriaNome = 'Cat Test';
      const expectedProdutoLower = 'prod test';
      const expectedCategoriaLower = 'cat test';
      normalizeName.mockImplementation(name => name === produtoNome ? expectedProdutoLower : expectedCategoriaLower);
      db.query.mockResolvedValue({ rows: [] });
      Repository.db = db;

      await Repository.generateLinkingSuggestions(produtoNome, categoriaNome);

      expect(normalizeName).toHaveBeenCalledWith(produtoNome);
      expect(normalizeName).toHaveBeenCalledWith(categoriaNome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('c.nome_lower = $1'),
        [expectedCategoriaLower, expectedProdutoLower]
      );
    });
  });

  // Previous create tests remain...
  describe('createProdutoOficial', () => {
    it('should insert a new official product with a normalized name', async () => {
      const produto = { nome: 'Café Pilão' };
      const newId = 3;
      const expectedNomeLower = 'cafe pilao';
      
      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [{ id: newId }] });
      Repository.db = db;

      const produtoId = await Repository.createProdutoOficial(produto);

      expect(produtoId).toBe(newId);
      expect(normalizeName).toHaveBeenCalledWith(produto.nome);
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO produtos_oficiais'),
        expect.arrayContaining([produto.nome, expectedNomeLower])
      );
    });
  });

  describe('createProductAlias', () => {
    it('should insert a new product alias with a normalized name', async () => {
      const newId = 4;
      const expectedNomeLower = 'outro cafe';

      normalizeName.mockReturnValue(expectedNomeLower);
      db.query.mockResolvedValue({ rows: [{ id: newId }] });
      Repository.db = db;

      const aliasId = await Repository.createProductAlias('Outro Café', 'desc', 'un', '1', 'cat');

      expect(aliasId).toBe(newId);
      expect(normalizeName).toHaveBeenCalledWith('Outro Café');
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO produtos_aliases'),
        ['Outro Café', expectedNomeLower, 'desc', 'un', '1', 'cat']
      );
    });

    it('should handle conflict, find existing alias, and return its ID', async () => {
      const existingId = 5;
      const nome = 'Existing Alias';
      const expectedNomeLower = 'existing alias';
      normalizeName.mockReturnValue(expectedNomeLower);

      // 1. INSERT...ON CONFLICT returns nothing because of conflict
      db.query.mockResolvedValueOnce({ rows: [] });
      // 2. The subsequent SELECT finds the existing record
      db.query.mockResolvedValueOnce({ rows: [{ id: existingId }] });
      Repository.db = db;

      const aliasId = await Repository.createProductAlias(nome, 'desc', 'un', '1', 'cat');

      expect(aliasId).toBe(existingId);
      expect(logger.warn).toHaveBeenCalledWith('Conflito ao inserir alias de produto (nome_lower já existe), buscando o existente.', { nome_lower: expectedNomeLower });
      
      // Check INSERT call
      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('ON CONFLICT (nome_lower) DO NOTHING'),
        [nome, expectedNomeLower, 'desc', 'un', '1', 'cat']
      );

      // Check SELECT call
      expect(db.query).toHaveBeenCalledWith(
        'SELECT id FROM produtos_aliases WHERE nome_lower = $1',
        [expectedNomeLower]
      );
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
