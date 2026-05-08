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
      id_panfleto: 'uuid-123'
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
      Repository.getOrCreateProductAlias.mockResolvedValue({ 
        id: 200, 
        nome: 'Alias Teste', 
        produto_id_oficial: 100, 
        match_type: 'exact' 
      });
      Repository.savePrice.mockResolvedValue(undefined);
    });

    it('should process a product and find an official product (Audit Log Check)', async () => {
      const mockOfficial = { id: 100, nome: 'Produto Oficial A', match_type: 'similarity', score: 0.85 };
      Repository.findOfficialProduct.mockResolvedValue(mockOfficial);

      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      
      expect(logger.info).toHaveBeenCalledWith('Preço salvo com auditoria de vínculo', expect.objectContaining({
        action: 'save_price_audit',
        match_type: 'similarity',
        similarity_score: 0.85,
        nome_produto_vinculado: 'Produto Oficial A'
      }));

      expect(Repository.savePrice).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        expect.any(Date),
        expect.any(Date),
        null,
        mockOfficial.id,
        1,
        mockNormalizedData.id_panfleto
      );
    });

    it('should not process if validation fails', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: false });

      await productProcessor.process(mockJsonData);

      expect(logger.warn).toHaveBeenCalledWith('Processamento interrompido devido a validação falha.', { jsonData: mockJsonData });
      expect(Repository.getOrCreateSupermercadoReferences).not.toHaveBeenCalled();
    });

    it('should use getOrCreateProductAlias when no official product is found (Audit Log Check)', async () => {
      Repository.findOfficialProduct.mockResolvedValue(null);
      const mockAlias = { 
        id: 200, 
        nome: 'Alias Criado X', 
        produto_id_oficial: null, 
        match_type: 'creation' 
      };
      Repository.getOrCreateProductAlias.mockResolvedValue(mockAlias);
      
      await productProcessor.process(mockJsonData);

      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({
        imageId: mockNormalizedData.id_panfleto
      }));

      expect(logger.info).toHaveBeenCalledWith('Preço salvo com auditoria de vínculo', expect.objectContaining({
        action: 'save_price_audit',
        match_type: 'creation',
        nome_produto_vinculado: 'Alias Criado X'
      }));

      expect(Repository.savePrice).toHaveBeenCalledWith(
        expect.any(Number),
        expect.any(Number),
        expect.any(Date),
        expect.any(Date),
        mockAlias.id,
        null,
        1,
        mockNormalizedData.id_panfleto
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
