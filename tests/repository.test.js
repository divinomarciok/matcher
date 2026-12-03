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

    describe('regra antiga de similaridade (> 0,8)', () => {
      afterEach(() => { delete process.env.MATCHER_USAR_SIMILARIDADE; });

      it('fica DESLIGADA por padrão: só tenta o nome exato, sem consultar por similaridade', async () => {
        db.query.mockResolvedValue({ rows: [] });

        const result = await Repository.findOfficialProduct('Fralda Looping Mega XXG 22 unidades', '22 unidades');

        expect(result).toBeNull();
        expect(db.query).toHaveBeenCalledTimes(1);
        expect(db.query.mock.calls[0][0]).not.toMatch(/similarity/);
      });

      it('religa com MATCHER_USAR_SIMILARIDADE=true e devolve o match por similaridade', async () => {
        process.env.MATCHER_USAR_SIMILARIDADE = 'true';
        db.query
          .mockResolvedValueOnce({ rows: [] }) // Exact match search returns nothing
          .mockResolvedValueOnce({ rows: [{ id: 101, nome: 'Produto Similar', score: 0.85 }] }); // Similarity match search

        const result = await Repository.findOfficialProduct('Produto Teste', '1kg');
        expect(result).toEqual({
          id: 101,
          nome: 'Produto Similar',
          match_type: 'similarity',
          score: 0.85
        });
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

  describe('findOfficialByNomeChave (estágio 1)', () => {
    it('devolve o oficial quando há exatamente um equivalente', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 77, nome: 'Queijo Mussarela Deale KG' }] });

      const r = await Repository.findOfficialByNomeChave('1kg|deale kg mussarela queijo');

      expect(r).toEqual({ id: 77, nome: 'Queijo Mussarela Deale KG', match_type: 'nome_chave', score: 1.0 });
      expect(db.query).toHaveBeenCalledWith(expect.stringContaining('nome_chave = $1'), ['1kg|deale kg mussarela queijo']);
    });

    it('considera a chave do oficial E a de aliases já vinculados, só de oficiais ativos', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await Repository.findOfficialByNomeChave('1kg|abacate');
      const sql = db.query.mock.calls[0][0];
      expect(sql).toMatch(/FROM produtos_oficiais o/);
      expect(sql).toMatch(/JOIN produtos_oficiais o ON o\.id = a\.produto_id_oficial/);
      expect(sql).toMatch(/ativo IS NOT FALSE/);
    });

    it('devolve null e avisa quando há mais de um oficial equivalente (possível duplicata)', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 1, nome: 'A' }, { id: 2, nome: 'B' }] });

      const r = await Repository.findOfficialByNomeChave('1kg|abacate');

      expect(r).toBeNull();
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Mais de um produto oficial'), expect.objectContaining({ oficiais: [1, 2] }));
    });

    it('devolve null quando não há equivalente', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      expect(await Repository.findOfficialByNomeChave('1kg|nada')).toBeNull();
    });

    it.each([null, undefined, ''])('sem chave (%p) nem consulta o banco', async (chave) => {
      expect(await Repository.findOfficialByNomeChave(chave)).toBeNull();
      expect(db.query).not.toHaveBeenCalled();
    });
  });

  describe('preencherNomeChaveOficial', () => {
    it('grava a chave só se o oficial ainda não tem uma', async () => {
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      await Repository.preencherNomeChaveOficial(5, '1kg|abacate');
      expect(db.query).toHaveBeenCalledWith(expect.stringMatching(/UPDATE produtos_oficiais SET nome_chave = \$1 WHERE id = \$2 AND nome_chave IS NULL/), ['1kg|abacate', 5]);
    });

    it('uma falha do banco não propaga (o preço não pode depender disso)', async () => {
      db.query.mockRejectedValueOnce(new Error('banco indisponível'));
      await expect(Repository.preencherNomeChaveOficial(5, '1kg|abacate')).resolves.toBeUndefined();
      expect(logger.warn).toHaveBeenCalled();
    });

    it('sem id ou sem chave não faz nada', async () => {
      await Repository.preencherNomeChaveOficial(null, 'x');
      await Repository.preencherNomeChaveOficial(5, null);
      expect(db.query).not.toHaveBeenCalled();
    });
  });

  describe('getOrCreateProductAlias com nome_chave', () => {
    const clienteCom = (...respostas) => {
      const c = { query: jest.fn(), release: jest.fn() };
      respostas.forEach((r) => c.query.mockResolvedValueOnce(r));
      db.getClient.mockResolvedValue(c);
      return c;
    };

    it('alias novo com chave e oficial: grava as duas coisas e marca match_type nome_chave', async () => {
      const c = clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 600, nome: 'Novo', produto_id_oficial: 77 }] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Novo', tamanho: '1kg', imageId: 'img', nomeChave: '1kg|novo', oficialId: 77 });

      expect(r).toEqual({ id: 600, nome: 'Novo', produto_id_oficial: 77, match_type: 'nome_chave' });
      const [sql, params] = c.query.mock.calls[2];
      expect(sql).toMatch(/INSERT INTO produtos_aliases/);
      expect(sql).toMatch(/nome_chave/);
      expect(params).toEqual(expect.arrayContaining(['img', 77, '1kg|novo']));
    });

    it('alias novo com chave mas sem oficial equivalente: nasce sem vínculo, match_type creation', async () => {
      const c = clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 601, nome: 'Novo', produto_id_oficial: null }] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Novo', nomeChave: '1kg|novo', oficialId: null });

      expect(r.match_type).toBe('creation');
      expect(r.produto_id_oficial).toBeNull();
      expect(c.query.mock.calls[2][1]).toEqual(expect.arrayContaining(['1kg|novo']));
    });

    it('alias existente sem chave: preenche a chave e mantém o resultado de antes', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 602, nome: 'Existente', produto_id_oficial: 9, nome_chave: null }] }, { rows: [] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', nomeChave: '1kg|existente' });

      expect(r).toEqual({ id: 602, nome: 'Existente', produto_id_oficial: 9, match_type: 'exact' });   // sem o campo nome_chave
      expect(c.query).toHaveBeenCalledWith(expect.stringMatching(/UPDATE produtos_aliases SET nome_chave = \$1 WHERE id = \$2 AND nome_chave IS NULL/), ['1kg|existente', 602]);
    });

    it('alias existente SEM oficial e com oficial equivalente pela chave: vincula', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 603, nome: 'Existente', produto_id_oficial: null, nome_chave: null }] }, { rows: [] }, { rows: [] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', nomeChave: '1kg|existente', oficialId: 77 });

      expect(r).toEqual({ id: 603, nome: 'Existente', produto_id_oficial: 77, match_type: 'nome_chave' });
      expect(c.query).toHaveBeenCalledWith(expect.stringMatching(/UPDATE produtos_aliases SET produto_id_oficial = \$1 WHERE id = \$2 AND produto_id_oficial IS NULL/), [77, 603]);
    });

    it('alias existente JÁ vinculado a outro oficial: não sobrescreve o vínculo e avisa', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 604, nome: 'Existente', produto_id_oficial: 5, nome_chave: '1kg|existente' }] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', nomeChave: '1kg|existente', oficialId: 77 });

      expect(r.produto_id_oficial).toBe(5);
      expect(r.match_type).toBe('exact');
      expect(c.query.mock.calls.some(([sql]) => /UPDATE produtos_aliases SET produto_id_oficial/.test(sql))).toBe(false);
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('já vinculado a outro oficial'), expect.any(Object));
    });

    it('alias existente com chave diferente: mantém a antiga e avisa', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 605, nome: 'Existente', produto_id_oficial: null, nome_chave: '500g|existente' }] }, { rows: [] });

      await Repository.getOrCreateProductAlias({ nome: 'Existente', nomeChave: '1kg|existente' });

      expect(c.query.mock.calls.some(([sql]) => /UPDATE produtos_aliases SET nome_chave/.test(sql))).toBe(false);
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('nome_chave diferente'), expect.any(Object));
    });

    it('SEM chave na mensagem: as mesmas consultas de antes e nenhuma toca na coluna nome_chave', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 606, nome: 'Antigo', produto_id_oficial: null }] }, { rows: [] });

      await Repository.getOrCreateProductAlias({ nome: 'Antigo' });

      expect(c.query).toHaveBeenCalledTimes(3);   // BEGIN, SELECT, COMMIT
      expect(c.query.mock.calls.every(([sql]) => !/nome_chave/.test(sql))).toBe(true);
    });
  });
  describe('atributos do passo 2 (marca, produto_base, variante, medida, chave canônica)', () => {
    const atributos = { marca: 'Ypê', marca_status: 'com_marca', produto_base: 'Detergente', variante: null, medida: '500ml/UN', chave_canonica: 'ype|detergente||limao|500ml/UN' };
    const clienteCom = (...respostas) => {
      const c = { query: jest.fn(), release: jest.fn() };
      respostas.forEach((r) => c.query.mockResolvedValueOnce(r));
      db.getClient.mockResolvedValue(c);
      return c;
    };

    it('alias novo: grava os atributos junto, com os parâmetros na ordem das colunas', async () => {
      const c = clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 700, nome: 'Novo', produto_id_oficial: null }] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Novo', imageId: 'img', atributos });

      expect(r).toEqual({ id: 700, nome: 'Novo', produto_id_oficial: null, match_type: 'creation' });
      const [sql, params] = c.query.mock.calls[2];
      expect(sql).toMatch(/INSERT INTO produtos_aliases \(nome, nome_lower, descricao, unidade, tamanho, categoria, produto_id_oficial, image_id, marca, marca_status, produto_base, variante, medida, chave_canonica\)/);
      expect(sql).toMatch(/VALUES \(\$1, \$2, COALESCE\(\$3, ''\), \$4, \$5, \$6, \$8, \$7, \$9, \$10, \$11, \$12, \$13, \$14\)/);
      expect(params.slice(8)).toEqual(['Ypê', 'com_marca', 'Detergente', null, '500ml/UN', 'ype|detergente||limao|500ml/UN']);
    });

    it('alias novo com nome_chave E atributos: as duas colunas extras, sem desalinhar os parâmetros', async () => {
      const c = clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 701, nome: 'Novo', produto_id_oficial: null }] }, { rows: [] });

      await Repository.getOrCreateProductAlias({ nome: 'Novo', nomeChave: '500ml|ype', atributos });

      const [sql, params] = c.query.mock.calls[2];
      expect(sql).toMatch(/image_id, nome_chave, marca, marca_status/);
      expect(sql).toMatch(/\$7, \$9, \$10, \$11/);
      expect(params[8]).toBe('500ml|ype');
      expect(params[9]).toBe('Ypê');
    });

    it('sem atributos: o INSERT e o SELECT não tocam nas colunas novas', async () => {
      const c = clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 702, nome: 'Novo', produto_id_oficial: null }] }, { rows: [] });

      await Repository.getOrCreateProductAlias({ nome: 'Novo' });

      expect(c.query.mock.calls.every(([sql]) => !/marca_status|chave_canonica|produto_base/.test(sql))).toBe(true);
    });

    it('alias existente sem extração: grava o conjunto inteiro e mantém o formato devolvido', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 703, nome: 'Existente', produto_id_oficial: 9, marca_status: null }] }, { rows: [] }, { rows: [] });

      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', atributos });

      expect(r).toEqual({ id: 703, nome: 'Existente', produto_id_oficial: 9, match_type: 'exact' });      // sem marca_status
      expect(c.query.mock.calls[1][0]).toMatch(/SELECT id, nome, produto_id_oficial, marca_status FROM produtos_aliases/);
      const [sql, params] = c.query.mock.calls[2];
      expect(sql).toMatch(/UPDATE produtos_aliases SET marca = COALESCE\(marca, \$1\), marca_status = \$2.*WHERE id = \$7 AND marca_status IS NULL/s);
      expect(params).toEqual(['Ypê', 'com_marca', 'Detergente', null, '500ml/UN', 'ype|detergente||limao|500ml/UN', 703]);
    });

    it('alias existente que JÁ foi extraído: não sobrescreve nada', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 704, nome: 'Existente', produto_id_oficial: null, marca_status: 'sem_marca' }] }, { rows: [] });

      await Repository.getOrCreateProductAlias({ nome: 'Existente', atributos });

      expect(c.query.mock.calls.some(([sql]) => /UPDATE produtos_aliases SET marca/.test(sql))).toBe(false);
    });
  });

  describe('preencherAtributosOficial', () => {
    const atributos = { marca: null, marca_status: 'sem_marca', produto_base: 'Banana', variante: 'Prata', medida: '1kg/KG', chave_canonica: '|banana|prata||1kg/KG' };

    it('grava o conjunto inteiro só se o oficial ainda não foi extraído', async () => {
      db.query.mockResolvedValueOnce({ rowCount: 1 });
      await Repository.preencherAtributosOficial(5, atributos);
      expect(db.query).toHaveBeenCalledWith(expect.stringMatching(/UPDATE produtos_oficiais SET marca = COALESCE\(marca, \$1\).*WHERE id = \$7 AND marca_status IS NULL/s),
        [null, 'sem_marca', 'Banana', 'Prata', '1kg/KG', '|banana|prata||1kg/KG', 5]);
    });

    it('uma falha do banco não propaga (o preço não pode depender disso)', async () => {
      db.query.mockRejectedValueOnce(new Error('banco indisponível'));
      await expect(Repository.preencherAtributosOficial(5, atributos)).resolves.toBeUndefined();
      expect(logger.warn).toHaveBeenCalled();
    });

    it('sem id ou sem atributos não faz nada', async () => {
      await Repository.preencherAtributosOficial(null, atributos);
      await Repository.preencherAtributosOficial(5, null);
      expect(db.query).not.toHaveBeenCalled();
    });
  });
  describe('findOfficialByChaveCanonica (vínculo pelo SKU)', () => {
    const chave = 'ype|detergente||limao|500ml/UN';

    it('devolve o oficial quando há exatamente um com a mesma chave', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 42, nome: 'Detergente Ypê Limão 500ml' }] });
      const r = await Repository.findOfficialByChaveCanonica(chave);
      expect(r).toEqual({ id: 42, nome: 'Detergente Ypê Limão 500ml', match_type: 'chave_canonica', score: 1.0 });
    });

    it('usa oficiais_por_chave: o oficial com a chave ou o de um alias já vinculado com ela', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      await Repository.findOfficialByChaveCanonica(chave);
      const [sql, params] = db.query.mock.calls[0];
      expect(sql).toMatch(/FROM oficiais_por_chave\(\$1\) LIMIT 2/);
      expect(params).toEqual([chave]);
    });

    it('mais de um oficial com a mesma chave: não vincula e avisa (possível duplicata)', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 1, nome: 'A' }, { id: 2, nome: 'B' }] });
      expect(await Repository.findOfficialByChaveCanonica(chave)).toBeNull();
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('chave_canonica'), expect.objectContaining({ oficiais: [1, 2] }));
    });

    it('nenhum oficial: null', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      expect(await Repository.findOfficialByChaveCanonica(chave)).toBeNull();
    });

    it.each([null, undefined, ''])('chave %j: nem consulta o banco', async (vazia) => {
      expect(await Repository.findOfficialByChaveCanonica(vazia)).toBeNull();
      expect(db.query).not.toHaveBeenCalled();
    });
  });

  describe('getOrCreateProductAlias com vinculoTipo', () => {
    const clienteCom = (...respostas) => {
      const c = { query: jest.fn(), release: jest.fn() };
      respostas.forEach((r) => c.query.mockResolvedValueOnce(r));
      db.getClient.mockResolvedValue(c);
      return c;
    };

    it('alias novo vinculado pelo SKU: match_type chave_canonica', async () => {
      clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 800, nome: 'Novo', produto_id_oficial: 42 }] }, { rows: [] });
      const r = await Repository.getOrCreateProductAlias({ nome: 'Novo', oficialId: 42, vinculoTipo: 'chave_canonica' });
      expect(r.match_type).toBe('chave_canonica');
      expect(r.produto_id_oficial).toBe(42);
    });

    it('sem vinculoTipo, o padrão continua nome_chave', async () => {
      clienteCom({ rows: [] }, { rows: [] }, { rows: [{ id: 801, nome: 'Novo', produto_id_oficial: 42 }] }, { rows: [] });
      const r = await Repository.getOrCreateProductAlias({ nome: 'Novo', oficialId: 42, nomeChave: '1kg|novo' });
      expect(r.match_type).toBe('nome_chave');
    });

    it('alias existente sem oficial: vincula pelo SKU mesmo sem nome_chave na mensagem', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 802, nome: 'Existente', produto_id_oficial: null }] }, { rows: [] }, { rows: [] });
      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', oficialId: 42, vinculoTipo: 'chave_canonica' });
      expect(r).toEqual({ id: 802, nome: 'Existente', produto_id_oficial: 42, match_type: 'chave_canonica' });
      expect(c.query).toHaveBeenCalledWith(expect.stringMatching(/UPDATE produtos_aliases SET produto_id_oficial = \$1 WHERE id = \$2 AND produto_id_oficial IS NULL/), [42, 802]);
    });

    it('alias existente já vinculado a outro oficial: mantém e avisa', async () => {
      const c = clienteCom({ rows: [] }, { rows: [{ id: 803, nome: 'Existente', produto_id_oficial: 5 }] }, { rows: [] });
      const r = await Repository.getOrCreateProductAlias({ nome: 'Existente', oficialId: 42, vinculoTipo: 'chave_canonica' });
      expect(r.produto_id_oficial).toBe(5);
      expect(c.query.mock.calls.some(([sql]) => /UPDATE produtos_aliases SET produto_id_oficial/.test(sql))).toBe(false);
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('já vinculado a outro oficial'), expect.objectContaining({ vinculoTipo: 'chave_canonica' }));
    });
  });
});
