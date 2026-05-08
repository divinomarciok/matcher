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
  query: jest.fn(), // Mock for direct queries outside a transaction
}));

jest.mock('../src/utils', () => ({
  normalizeName: jest.fn((name) => name ? name.toLowerCase().replace(/[áâãà]/g, 'a').replace(/[éêè]/g, 'e').replace(/[íì]/g, 'i').replace(/[óôõò]/g, 'o').replace(/[úù]/g, 'u').replace(/ç/g, 'c') : null),
}));


describe('Repository', () => {
  let client;

  beforeEach(() => {
    db.getClient.mockClear(); // Clear all calls to db.getClient()
    db.query.mockClear();
    logger.info.mockClear();
    logger.error.mockClear();
    logger.warn.mockClear();
  });

  // T004: Tests for getOrCreateSupermercadoReferences
  describe('getOrCreateSupermercadoReferences (T004)', () => {
    const pgConcurrencyError = new Error('duplicate key value violates unique constraint "supermercado_aliases_nome_lower_key"');
    pgConcurrencyError.code = '23505';
    pgConcurrencyError.severity = 'ERROR';
    pgConcurrencyError.detail = 'Key (nome_lower)=(supermercado concorrente e) already exists.';

    // Acceptance Scenario 1: Supermercado oficial existente
    it('should return supermercadoId when an official supermarket exists', async () => {
      const nome = 'Supermercado Oficial A';
      const testClient = {
          query: jest.fn(),
          release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient); // Mock db.getClient for this test

      testClient.query.mockImplementation((sql) => { // Use testClient
        if (sql.includes('BEGIN')) return Promise.resolve({ rows: [] });
        if (sql.includes('SELECT id FROM supermercado')) {
          return Promise.resolve({ rows: [{ id: 100 }] });
        }
        if (sql.includes('COMMIT')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      });

      const result = await Repository.getOrCreateSupermercadoReferences({ nome });
      expect(result.supermercadoId).toBe(100);
      expect(typeof result.supermercadoAliasId).toBe('number');
      expect(result.supermercadoAliasId).toBeDefined();
      expect(logger.info).toHaveBeenCalledWith('Supermercado oficial identificado', expect.any(Object));
      expect(logger.info).toHaveBeenCalledWith('Alias de supermercado vinculado identificado', expect.any(Object));
      expect(testClient.query).toHaveBeenCalledWith('COMMIT');
    });

    // Acceptance Scenario 2: Alias existente vinculado a um supermercado oficial
    it('should return supermercadoId and supermercadoAliasId when a linked alias exists', async () => {
      const nome = 'Alias Vinculado B';
      const testClient = {
          query: jest.fn(),
          release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient); // Mock db.getClient for this test

      testClient.query.mockImplementation((sql) => { // Use testClient
        if (sql.includes('BEGIN')) return Promise.resolve({ rows: [] });
        if (sql.includes('SELECT id FROM supermercado') && !sql.includes('supermercado_aliases')) {
          return Promise.resolve({ rows: [] }); // No official supermarket found
        }
        if (sql.includes('SELECT id, supermercado_id FROM supermercado_aliases')) {
          return Promise.resolve({ rows: [{ id: 200, supermercado_id: 101 }] }); // Linked alias found
        }
        if (sql.includes('COMMIT')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      });

      const result = await Repository.getOrCreateSupermercadoReferences({ nome });
      expect(result).toEqual({ supermercadoId: 101, supermercadoAliasId: 200 });
      expect(logger.info).toHaveBeenCalledWith('Alias de supermercado identificado e vinculado', expect.any(Object));
      expect(testClient.query).toHaveBeenCalledWith('COMMIT');
    });

    // Acceptance Scenario 3: Alias existente não vinculado a um supermercado oficial
    it('should return only supermercadoAliasId when an unlinked alias exists', async () => {
      const nome = 'Alias Não Vinculado C';
      const testClient = {
          query: jest.fn(),
          release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient); // Mock db.getClient for this test

      testClient.query.mockImplementation((sql) => { // Use testClient
        if (sql.includes('BEGIN')) return Promise.resolve({ rows: [] });
        if (sql.includes('SELECT id FROM supermercado') && !sql.includes('supermercado_aliases')) {
          return Promise.resolve({ rows: [] }); // No official supermarket found
        }
        if (sql.includes('SELECT id, supermercado_id FROM supermercado_aliases')) {
          return Promise.resolve({ rows: [{ id: 202, supermercado_id: null }] }); // Unlinked alias found
        }
        if (sql.includes('COMMIT')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      });

      const result = await Repository.getOrCreateSupermercadoReferences({ nome });
      expect(result).toEqual({ supermercadoId: null, supermercadoAliasId: 202 });
      expect(logger.info).toHaveBeenCalledWith('Alias de supermercado identificado sem vínculo', expect.any(Object));
      expect(testClient.query).toHaveBeenCalledWith('COMMIT');
    });

    // Acceptance Scenario 4: Novo nome de estabelecimento, cria novo alias
    it('should create a new alias when no official or alias supermarket is found', async () => {
      const nome = 'Novo Supermercado D';
      const testClient = {
          query: jest.fn(),
          release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient); // Mock db.getClient for this test

      testClient.query.mockImplementation((sql) => { // Use testClient
        if (sql.includes('BEGIN')) return Promise.resolve({ rows: [] });
        if (sql.includes('SELECT id FROM supermercado') || sql.includes('SELECT id, supermercado_id FROM supermercado_aliases')) {
          return Promise.resolve({ rows: [] }); // No existing records
        }
        if (sql.includes('INSERT INTO supermercado_aliases')) {
          return Promise.resolve({ rows: [{ id: 300 }] }); // New alias created
        }
        if (sql.includes('COMMIT')) return Promise.resolve({ rows: [] });
        return Promise.resolve({ rows: [] });
      });

      const result = await Repository.getOrCreateSupermercadoReferences({ nome });
      expect(result).toEqual({ supermercadoId: null, supermercadoAliasId: 300 });
      expect(logger.info).toHaveBeenCalledWith('Novo alias de supermercado criado', expect.any(Object));
      expect(testClient.query).toHaveBeenCalledWith('COMMIT');
    });

    // Acceptance Scenario 5: Concorrência na criação de alias
    it('should handle concurrency during alias creation (duplicate key error)', async () => {
        const nome = 'Supermercado Concorrente E';
        const pgConcurrencyError = { code: '23505', message: 'Simulated unique constraint violation' };
  
        // Mocks para o primeiro cliente (tentativa falha)
        const failingClient = {
            query: jest.fn()
                .mockResolvedValueOnce({ rows: [] }) // BEGIN
                .mockResolvedValueOnce({ rows: [] }) // SELECT id FROM supermercado
                .mockResolvedValueOnce({ rows: [] }) // SELECT id, supermercado_id FROM supermercado_aliases
                .mockRejectedValueOnce(pgConcurrencyError) // INSERT INTO supermercado_aliases (falha)
                .mockResolvedValueOnce({ rows: [] }), // ROLLBACK
            release: jest.fn(),
        };

        // Mocks para o segundo cliente (tentativa bem-sucedida de retry)
        const successfulClient = {
            query: jest.fn()
                .mockResolvedValueOnce({ rows: [] }) // BEGIN
                .mockResolvedValueOnce({ rows: [] }) // SELECT id FROM supermercado
                .mockResolvedValueOnce({ rows: [{ id: 400, supermercado_id: null }] }) // SELECT id, supermercado_id FROM supermercado_aliases (encontra)
                .mockResolvedValueOnce({ rows: [] }), // COMMIT
            release: jest.fn(),
        };
  
        // Configurar db.getClient para retornar os dois clientes em sequência
        db.getClient
            .mockResolvedValueOnce(failingClient)
            .mockResolvedValueOnce(successfulClient);
  
        const result = await Repository.getOrCreateSupermercadoReferences({ nome });
  
        expect(result).toEqual({ supermercadoId: null, supermercadoAliasId: 400 });
        expect(logger.warn).toHaveBeenCalledWith('Conflito de concorrência na criação do alias para "Supermercado Concorrente E". Tentando novamente...', { attempt: 1 });
        expect(logger.info).toHaveBeenCalledWith('Alias de supermercado identificado sem vínculo', expect.any(Object));
        expect(failingClient.query).toHaveBeenCalledWith('ROLLBACK');
        expect(db.getClient).toHaveBeenCalledTimes(2); // Deve ter pego um novo cliente para o retry
    });

    // Edge case: nome vazio ou NULL
    it('should throw an error if nome is empty or null', async () => {
        const testClient = {
            query: jest.fn(),
            release: jest.fn(),
        };
        db.getClient.mockResolvedValue(testClient); // Mock db.getClient for this test

        await expect(Repository.getOrCreateSupermercadoReferences({ nome: '' })).rejects.toThrow('Nome do supermercado é obrigatório.');
        await expect(Repository.getOrCreateSupermercadoReferences({ nome: null })).rejects.toThrow('Nome do supermercado é obrigatório.');
    });
  });

  // T005: Tests for savePrice
  describe('savePrice (T005)', () => {
    it('should save price with both supermercadoId and supermercadoAliasId and imageId', async () => {
      const valor = 10.50;
      const supermercadoId = 1;
      const supermercadoAliasId = 10;
      const produtoIdOficial = 100;
      const produtoAliasId = 1000;
      const dataInicioVigencia = new Date();
      const dataFimVigencia = new Date();
      const imageId = '550e8400-e29b-41d4-a716-446655440000';

      await Repository.savePrice(
        valor,
        supermercadoId,
        dataInicioVigencia,
        dataFimVigencia,
        produtoAliasId,
        produtoIdOficial,
        supermercadoAliasId,
        imageId
      );

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO precos'),
        [valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoIdOficial, supermercadoAliasId, imageId]
      );
    });

    it('should save price with null supermercadoId and valid supermercadoAliasId and imageId', async () => {
      const valor = 12.00;
      const supermercadoId = null;
      const supermercadoAliasId = 11;
      const produtoIdOficial = 101;
      const produtoAliasId = 1001;
      const dataInicioVigencia = new Date();
      const dataFimVigencia = new Date();
      const imageId = '550e8400-e29b-41d4-a716-446655440001';

      await Repository.savePrice(
        valor,
        supermercadoId,
        dataInicioVigencia,
        dataFimVigencia,
        produtoAliasId,
        produtoIdOficial,
        supermercadoAliasId,
        imageId
      );

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO precos'),
        [valor, supermercadoId, dataInicioVigencia, dataFimVigencia, produtoAliasId, produtoIdOficial, supermercadoAliasId, imageId]
      );
    });
  });

  // T003: Tests for findOfficialProduct
  describe('findOfficialProduct (T003)', () => {
    it('should return metadata for exact match', async () => {
      const nome = 'Produto Teste';
      const tamanho = '1kg';
      db.query.mockResolvedValueOnce({ rows: [{ id: 100, nome: 'Produto Teste' }] });

      const result = await Repository.findOfficialProduct(nome, tamanho);
      expect(result).toEqual({
        id: 100,
        nome: 'Produto Teste',
        match_type: 'exact',
        score: 1.0
      });
    });

    it('should return metadata for similarity match', async () => {
      const nome = 'Produto Teste';
      const tamanho = '1kg';
      db.query
        .mockResolvedValueOnce({ rows: [] }) // Exact match search returns nothing
        .mockResolvedValueOnce({ rows: [{ id: 101, nome: 'Produto Similar', score: 0.85 }] }); // Similarity match search

      const result = await Repository.findOfficialProduct(nome, tamanho);
      expect(result).toEqual({
        id: 101,
        nome: 'Produto Similar',
        match_type: 'similarity',
        score: 0.85
      });
    });

    it('should return null if no match found', async () => {
      db.query.mockResolvedValue({ rows: [] });
      const result = await Repository.findOfficialProduct('None', '1kg');
      expect(result).toBeNull();
    });
  });

  // T004: Tests for getOrCreateProductAlias
  describe('getOrCreateProductAlias (T004)', () => {
    it('should return match_type: exact if alias exists', async () => {
      const testClient = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rows: [{ id: 500, nome: 'Alias Existente', produto_id_oficial: 100 }] }) // SELECT
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient);

      const result = await Repository.getOrCreateProductAlias({ nome: 'Alias Existente', imageId: 'uuid-existing' });
      expect(result).toEqual({
        id: 500,
        nome: 'Alias Existente',
        produto_id_oficial: 100,
        match_type: 'exact'
      });
      expect(logger.info).toHaveBeenCalledWith('Alias de produto identificado.', expect.any(Object));
    });

    it('should return match_type: creation if new alias created with imageId', async () => {
      const testClient = {
        query: jest.fn()
          .mockResolvedValueOnce({ rows: [] }) // BEGIN
          .mockResolvedValueOnce({ rows: [] }) // SELECT (not found)
          .mockResolvedValueOnce({ rows: [{ id: 501, nome: 'Novo Alias', produto_id_oficial: null }] }) // INSERT
          .mockResolvedValueOnce({ rows: [] }), // COMMIT
        release: jest.fn(),
      };
      db.getClient.mockResolvedValue(testClient);

      const imageId = '550e8400-e29b-41d4-a716-446655440002';
      const result = await Repository.getOrCreateProductAlias({ 
        nome: 'Novo Alias', 
        descricao: 'desc', 
        unidade: 'un', 
        tamanho: '1kg', 
        categoria: 'cat', 
        imageId 
      });

      expect(result).toEqual({
        id: 501,
        nome: 'Novo Alias',
        produto_id_oficial: null,
        match_type: 'creation'
      });
      
      expect(testClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO produtos_aliases'),
        expect.arrayContaining([imageId])
      );
      expect(logger.info).toHaveBeenCalledWith('Novo alias de produto criado.', expect.objectContaining({ imageId }));
    });
  });
});