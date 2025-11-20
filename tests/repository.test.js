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
            .map(line => line.split('--')[0].trim()) // Remove comments and trim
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

  describe('findOfficialProduct', () => {
    const queryExactExpected = `
      SELECT id FROM produtos_oficiais
      WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        AND tamanho = $2
      LIMIT 1;
    `;
    const querySimilarityExpected = `
      SELECT id FROM produtos_oficiais
      WHERE similarity(LOWER(f_unaccent(nome)), LOWER(f_unaccent($1))) > 0.8
        AND tamanho = $2
      ORDER BY similarity(LOWER(f_unaccent(nome)), LOWER(f_unaccent($1))) DESC
      LIMIT 1;
    `;

    it('deve retornar o ID do produto oficial se houver uma correspondência exata', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 100 }] }); // Exact match
      const result = await Repository.findOfficialProduct('Produto A', '100G');
      expect(result).toBe(100);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExactExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Produto A', '100G']);
    });

    it('deve retornar o ID do produto oficial se houver uma correspondência por similaridade após falha na busca exata', async () => {
      db.query.mockResolvedValueOnce({ rows: [] }) // No exact match
              .mockResolvedValueOnce({ rows: [{ id: 101 }] }); // Similarity match
      const result = await Repository.findOfficialProduct('Produtoo A', '100G');
      expect(result).toBe(101);
      expect(db.query).toHaveBeenCalledTimes(2);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExactExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Produtoo A', '100G']);
      expect(normalizeSqlQuery(db.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(querySimilarityExpected));
      expect(db.query.mock.calls[1][1]).toEqual(['Produtoo A', '100G']);
    });

    it('deve retornar null se nenhum produto oficial for encontrado', async () => {
      db.query.mockResolvedValueOnce({ rows: [] }) // No exact match
              .mockResolvedValueOnce({ rows: [] }); // No similarity match
      const result = await Repository.findOfficialProduct('Produto Inexistente', '500ML');
      expect(result).toBeNull();
      expect(db.query).toHaveBeenCalledTimes(2);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExactExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Produto Inexistente', '500ML']);
      expect(normalizeSqlQuery(db.query.mock.calls[1][0])).toEqual(normalizeSqlQuery(querySimilarityExpected));
      expect(db.query.mock.calls[1][1]).toEqual(['Produto Inexistente', '500ML']);
    });
  });

  describe('findProductAlias', () => {
    const queryExpected = `
      SELECT id, produto_id_oficial
      FROM produtos_aliases
      WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent($1))
        AND tamanho = $2
        AND LOWER(f_unaccent(COALESCE(descricao, ''))) = LOWER(f_unaccent(COALESCE($3, '')));
    `;

    it('deve retornar o ID do alias e o ID oficial se encontrado (com link oficial)', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 200, produto_id_oficial: 100 }] });
      const result = await Repository.findProductAlias('Alias Produto X', '500G', 'Descricao do Alias');
      expect(result).toEqual({ id: 200, produto_id_oficial: 100 });
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Alias Produto X', '500G', 'Descricao do Alias']);
    });

    it('deve retornar o ID do alias e null para ID oficial se encontrado (sem link oficial)', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 201, produto_id_oficial: null }] });
      const result = await Repository.findProductAlias('Alias Produto Y', '1L', null);
      expect(result).toEqual({ id: 201, produto_id_oficial: null });
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Alias Produto Y', '1L', null]);
    });

    it('deve retornar null se nenhum alias for encontrado', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await Repository.findProductAlias('Alias Inexistente', '250ML', 'Outra Descricao');
      expect(result).toBeNull();
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Alias Inexistente', '250ML', 'Outra Descricao']);
    });
  });

  describe('createProductAlias', () => {
    const insertQueryExpected = `
      INSERT INTO produtos_aliases (nome, descricao, unidade, tamanho, categoria, produto_id_oficial)
      VALUES ($1, COALESCE($2, ''), $3, $4, $5, NULL)
      RETURNING id;
    `;

    it('deve criar um novo produto alias e retornar seu ID', async () => {
      db.query.mockResolvedValueOnce({ rows: [{ id: 300 }] });
      const result = await Repository.createProductAlias('Novo Alias', 'Descricao Nova', 'UN', '1 UN', 'Limpeza');
      expect(result).toBe(300);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Novo Alias', 'Descricao Nova', 'UN', '1 UN', 'Limpeza']);
    });
  });

  describe('savePrice', () => {
    const insertQueryExpected = `
      INSERT INTO precos (valor, supermercado_id, data_inicio_vigencia, data_fim_vigencia, produto_alias_id, produto_id_oficial)
      VALUES ($1, $2, $3, $4, $5, $6);
    `;
    const mockDate1 = new Date('2025-01-01T00:00:00.000Z');
    const mockDate2 = new Date('2025-01-31T23:59:59.999Z');

    it('deve inserir um preço com produto oficial e alias', async () => {
      db.query.mockResolvedValueOnce({});
      await Repository.savePrice(10.50, 1, mockDate1, mockDate2, 200, 100);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1]).toEqual([10.50, 1, mockDate1, mockDate2, 200, 100]);
    });

    it('deve inserir um preço apenas com produto oficial', async () => {
      db.query.mockResolvedValueOnce({});
      await Repository.savePrice(20.00, 2, mockDate1, mockDate2, null, 101);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1]).toEqual([20.00, 2, mockDate1, mockDate2, null, 101]);
    });

    it('deve inserir um preço apenas com produto alias', async () => {
      db.query.mockResolvedValueOnce({});
      await Repository.savePrice(5.99, 3, mockDate1, mockDate2, 202, null);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1]).toEqual([5.99, 3, mockDate1, mockDate2, 202, null]);
    });
  });

  describe('generateLinkingSuggestions', () => {
    const queryExpected = `
      SELECT po.id, po.nome, po.tamanho
      FROM produtos_oficiais po
      JOIN categoria c ON po.categoria_id = c.id
      WHERE LOWER(f_unaccent(c.nome)) = LOWER(f_unaccent($1))
        AND similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) > 0.3
      ORDER BY similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) DESC
      LIMIT 5;
    `;

    it('deve retornar uma lista de sugestões de produtos oficiais', async () => {
      const mockSuggestions = [
        { id: 100, nome: 'Produto Oficial A', tamanho: '100G' },
        { id: 101, nome: 'Produto Oficial B', tamanho: '200G' },
      ];
      db.query.mockResolvedValueOnce({ rows: mockSuggestions });
      const result = await Repository.generateLinkingSuggestions('Produto Similar', 'Limpeza');
      expect(result).toEqual(mockSuggestions);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Limpeza', 'Produto Similar']);
    });

    it('deve retornar uma lista vazia se nenhuma sugestão for encontrada', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await Repository.generateLinkingSuggestions('Produto Inexistente', 'Alimentos');
      expect(result).toEqual([]);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Alimentos', 'Produto Inexistente']);
    });
  });

  describe('generateLinkingSuggestions', () => {
    const queryExpected = `
      SELECT po.id, po.nome, po.tamanho
      FROM produtos_oficiais po
      JOIN categoria c ON po.categoria_id = c.id
      WHERE LOWER(f_unaccent(c.nome)) = LOWER(f_unaccent($1))
        AND similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) > 0.3
      ORDER BY similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent($2))) DESC
      LIMIT 5;
    `;

    it('deve retornar uma lista de sugestões de produtos oficiais', async () => {
      const mockSuggestions = [
        { id: 100, nome: 'Produto Oficial A', tamanho: '100G' },
        { id: 101, nome: 'Produto Oficial B', tamanho: '200G' },
      ];
      db.query.mockResolvedValueOnce({ rows: mockSuggestions });
      const result = await Repository.generateLinkingSuggestions('Produto Similar', 'Limpeza');
      expect(result).toEqual(mockSuggestions);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Limpeza', 'Produto Similar']);
    });

    it('deve retornar uma lista vazia se nenhuma sugestão for encontrada', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });
      const result = await Repository.generateLinkingSuggestions('Produto Inexistente', 'Alimentos');
      expect(result).toEqual([]);
      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(queryExpected));
      expect(db.query.mock.calls[0][1]).toEqual(['Alimentos', 'Produto Inexistente']);
    });
  });

  describe('saveLinkingSuggestion', () => {
    const insertQueryExpected = `
      INSERT INTO sugestoes_vinculo_produto (produto_alias_id, produto_oficial_id, similaridade, data_sugestao)
      VALUES ($1, $2, $3, NOW());
    `;

    it('deve inserir uma sugestão de vinculação no banco de dados', async () => {
      db.query.mockResolvedValueOnce({}); // Mock the insert operation
      const produtoAliasId = 1;
      const produtoOficialId = 101;
      const similaridade = 0.85; // Changed from confianca

      await Repository.saveLinkingSuggestion(produtoAliasId, produtoOficialId, similaridade);

      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1][0]).toEqual(produtoAliasId);
      expect(db.query.mock.calls[0][1][1]).toEqual(produtoOficialId);
      expect(db.query.mock.calls[0][1][2]).toEqual(similaridade); // Changed from confianca
      // We don't check the fourth parameter (NOW()) as it's generated by the DB
    });

    it('deve lançar um erro se a inserção falhar', async () => {
      const error = new Error('Database error');
      db.query.mockRejectedValueOnce(error); // Mock a failed insert

      const produtoAliasId = 1;
      const produtoOficialId = 101;
      const similaridade = 0.85; // Changed from confianca

      await expect(Repository.saveLinkingSuggestion(produtoAliasId, produtoOficialId, similaridade))
        .rejects.toThrow('Database error');

      expect(db.query).toHaveBeenCalledTimes(1);
      expect(normalizeSqlQuery(db.query.mock.calls[0][0])).toEqual(normalizeSqlQuery(insertQueryExpected));
      expect(db.query.mock.calls[0][1][0]).toEqual(produtoAliasId);
      expect(db.query.mock.calls[0][1][1]).toEqual(produtoOficialId);
      expect(db.query.mock.calls[0][1][2]).toEqual(similaridade); // Changed from confianca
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