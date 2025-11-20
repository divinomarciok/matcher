const Repository = require('../src/repository');
const logger = require('../src/logging');
const db = require('../src/db');
const { normalizeName } = require('../src/utils');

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
    normalizeName.mockClear();
  });

  describe('findOrCreateSupermercado', () => {
    it('should use nome_lower when finding a supermarket', async () => {
      const nome = 'Test Supermarket';
      const expectedNomeLower = 'test supermarket';
      normalizeName.mockReturnValue(expectedNomeLower);

      client.query.mockResolvedValueOnce(undefined); // BEGIN
      client.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // find by name

      await Repository.findOrCreateSupermercado(nome, 'any city');

      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('WHERE nome_lower = $1'),
        [expectedNomeLower]
      );
    });

    it('should log "create_supermercado" when a new supermarket is created', async () => {
      const nome = 'New Supermarket';
      const cidade = 'New City';
      const newId = 2;
      const expectedNomeLower = 'new supermarket';
      normalizeName.mockReturnValue(expectedNomeLower);

      client.query.mockResolvedValueOnce(undefined); // BEGIN
      client.query.mockResolvedValueOnce({ rows: [] }); // find by name only
      client.query.mockResolvedValueOnce({ rows: [] }); // find by name and city
      client.query.mockResolvedValueOnce({ rows: [{ id: newId }] }); // insert

      const supermercadoId = await Repository.findOrCreateSupermercado(nome, cidade);

      expect(supermercadoId).toBe(newId);
      expect(normalizeName).toHaveBeenCalledWith(nome);
      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO supermercado (nome, cidade, nome_lower)'),
        [nome, cidade, expectedNomeLower]
      );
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
