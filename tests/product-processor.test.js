const ProductProcessorClass = require('../src/product-processor');
const Preprocessor = require('../src/preprocessor');
const Repository = require('../src/repository');
const logger = require('../src/logging');

jest.mock('../src/preprocessor', () => ({
  validateInput: jest.fn(),
  normalizeAndDerive: jest.fn(),
}));

jest.mock('../src/repository', () => ({
  getOrCreateSupermercadoReferences: jest.fn(),
  findCategoriaId: jest.fn(),
  findEstadoConservacaoId: jest.fn(),
  findOfficialProduct: jest.fn(),
  getOrCreateProductAlias: jest.fn(), // Updated function
  savePrice: jest.fn(),
  generateLinkingSuggestions: jest.fn(),
  saveLinkingSuggestion: jest.fn(),
}));

jest.mock('../src/logging', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('ProductProcessor', () => {
  let productProcessor;

  beforeEach(() => {
    jest.clearAllMocks();
    productProcessor = new ProductProcessorClass();
    Repository.generateLinkingSuggestions.mockResolvedValue([]);
  });

  describe('process', () => {
    const mockJsonData = {
      id_extracao: 1,
      nome_estabelecimento: 'Supermercado Teste',
      cidade: 'Cidade Teste',
      nome_produto: 'Produto Oficial Teste',
      tamanho_derivado: '1 KG',
      preco: 10.00,
      data_inicio_vigencia: new Date(),
      data_fim_vigencia: new Date(),
      categoria: 'Categoria Teste',
      estado_conservacao: 'Novo',
    };

    const mockNormalizedData = {
      ...mockJsonData,
      nome_estabelecimento: 'Supermercado Teste',
      cidade: 'Cidade Teste',
      nome_produto: 'Produto Oficial Teste',
      tamanho_derivado: '1 KG',
      categoria: 'Categoria Teste',
      estado_conservacao: 'Novo',
      unidade: 'UN',
      descricao: 'Descricao do Produto',
    };

    beforeEach(() => {
      // Setup default mocks for repository functions
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
      Repository.getOrCreateSupermercadoReferences.mockResolvedValue({ supermercadoId: 1, supermercadoAliasId: 1 });
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 200, produto_id_oficial: 100 });
      Repository.savePrice.mockResolvedValue(undefined);
    });

    it('should process a product and find an official product', async () => {
      Repository.findOfficialProduct.mockResolvedValue(100);

      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      // findOrCreateProductAlias should not be called if an official product is found
      expect(Repository.getOrCreateProductAlias).not.toHaveBeenCalled();
      expect(Repository.savePrice).toHaveBeenCalledWith(
        mockNormalizedData.preco,
        1,
        mockNormalizedData.data_inicio_vigencia,
        mockNormalizedData.data_fim_vigencia,
        null, // produtoAliasIdParaPreco
        100,  // produtoOficialIdParaPreco
        1     // supermercadoAliasId
      );
    });

    it('should not process if validation fails', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: false });

      await productProcessor.process(mockJsonData);

      expect(logger.warn).toHaveBeenCalledWith('Processamento interrompido devido a validação falha.', { jsonData: mockJsonData });
      expect(Repository.getOrCreateSupermercadoReferences).not.toHaveBeenCalled();
    });

    it('should use findOrCreateProductAlias when no official product is found', async () => {
      // Mock that no official product is found
      Repository.findOfficialProduct.mockResolvedValue(null);
      // Mock that findOrCreate returns an existing alias with an official link
      const mockAlias = { id: 200, produto_id_oficial: 100 };
      Repository.getOrCreateProductAlias.mockResolvedValue(mockAlias);
      
      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledTimes(1);
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.descricao,
        mockNormalizedData.unidade,
        mockNormalizedData.tamanho_derivado,
        mockNormalizedData.categoria
      );
      expect(Repository.savePrice).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        expect.any(Date),
        expect.any(Date),
        mockAlias.id, // produtoAliasIdParaPreco
        mockAlias.produto_id_oficial, // produtoOficialIdParaPreco
        1 // supermercadoAliasId
      );
    });
    
    it('should handle newly created alias (no official link)', async () => {
      Repository.findOfficialProduct.mockResolvedValue(null);
      // Mock that findOrCreate returns a newly created alias
      const newAlias = { id: 300, produto_id_oficial: null };
      Repository.getOrCreateProductAlias.mockResolvedValue(newAlias);

      await productProcessor.process(mockJsonData);

      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledTimes(1);
      expect(Repository.savePrice).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        expect.any(Date),
        expect.any(Date),
        newAlias.id, // produtoAliasIdParaPreco
        newAlias.produto_id_oficial, // produtoOficialIdParaPreco (null)
        1 // supermercadoAliasId
      );
    });

    it('should not save price if preco is null', async () => {
      Preprocessor.normalizeAndDerive.mockReturnValue({ ...mockNormalizedData, preco: null });

      await productProcessor.process(mockJsonData);

      expect(Repository.savePrice).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledWith('Preço ausente ou inválido. Registro de preço não será salvo.', expect.any(Object));
    });

    it('should log an error if both official and alias IDs are somehow null when saving price', async () => {
      Repository.findOfficialProduct.mockResolvedValue(null);
      // Simulate findOrCreateProductAlias returning nothing, which would be an anomaly
      Repository.getOrCreateProductAlias.mockResolvedValue(null);

      await productProcessor.process(mockJsonData);

      expect(Repository.savePrice).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith(
        'Falha crítica: Ambos produto_alias_id_para_preco e produto_oficial_id_para_preco são NULL. Preço não será salvo.',
        expect.any(Object)
      );
    });
  });
});
