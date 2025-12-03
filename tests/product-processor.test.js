const ProductProcessorClass = require('../src/product-processor');
const Preprocessor = require('../src/preprocessor');
const Repository = require('../src/repository');
const logger = require('../src/logging');

jest.mock('../src/preprocessor', () => ({
  validateInput: jest.fn(),
  normalizeAndDerive: jest.fn(),
}));

jest.mock('../src/repository', () => ({
  findOrCreateSupermercado: jest.fn(),
  findCategoriaId: jest.fn(),
  findEstadoConservacaoId: jest.fn(),
  findOfficialProduct: jest.fn(),
  findProductAlias: jest.fn(),
  createProductAlias: jest.fn(),
  savePrice: jest.fn(),
  generateLinkingSuggestions: jest.fn(),
  saveLinkingSuggestion: jest.fn(), // Add this line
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

    it('should process a product and find an official product', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(100);
      Repository.savePrice.mockResolvedValue(undefined); // Mock savePrice

      await productProcessor.process(mockJsonData);

      expect(Preprocessor.validateInput).toHaveBeenCalledWith(mockJsonData);
      expect(Preprocessor.normalizeAndDerive).toHaveBeenCalledWith(mockJsonData);
      expect(Repository.findOrCreateSupermercado).toHaveBeenCalledWith(
        mockNormalizedData.nome_estabelecimento,
        mockNormalizedData.cidade
      );
      expect(Repository.findCategoriaId).toHaveBeenCalledWith(mockNormalizedData.categoria);
      expect(Repository.findEstadoConservacaoId).toHaveBeenCalledWith(mockNormalizedData.estado_conservacao);
      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      expect(Repository.savePrice).toHaveBeenCalledWith(
        mockNormalizedData.preco,
        1,
        mockNormalizedData.data_inicio_vigencia,
        mockNormalizedData.data_fim_vigencia,
        null,
        100
      );
      expect(logger.info).toHaveBeenCalledWith('Processando produto:', expect.objectContaining({
        ...mockNormalizedData,
        supermercadoId: 1,
        categoriaId: 10,
        estadoConservacaoId: 20,
        produtoOficialIdParaPreco: 100,
        produtoAliasIdParaPreco: null,
      }));
    });

    it('should not process if validation fails', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: false });

      await productProcessor.process(mockJsonData);

      expect(Preprocessor.validateInput).toHaveBeenCalledWith(mockJsonData);
      expect(logger.warn).toHaveBeenCalledWith('Processamento interrompido devido a validação falha.', { jsonData: mockJsonData });
      expect(Preprocessor.normalizeAndDerive).not.toHaveBeenCalled();
      expect(Repository.findOrCreateSupermercado).not.toHaveBeenCalled();
      expect(Repository.findOfficialProduct).not.toHaveBeenCalled();
      expect(Repository.savePrice).not.toHaveBeenCalled();
      expect(logger.info).not.toHaveBeenCalled();
    });

    it('should find an existing product alias if no official product is found (with official link)', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.findProductAlias.mockResolvedValue({ id: 200, produto_id_oficial: 100 });
      Repository.savePrice.mockResolvedValue(undefined);

      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      expect(Repository.findProductAlias).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado,
        mockNormalizedData.descricao
      );
      expect(Repository.createProductAlias).not.toHaveBeenCalled();
      expect(Repository.savePrice).toHaveBeenCalledWith(
        mockNormalizedData.preco,
        1,
        mockNormalizedData.data_inicio_vigencia,
        mockNormalizedData.data_fim_vigencia,
        200,
        100
      );
      expect(logger.info).toHaveBeenCalledWith('Processando produto:', expect.objectContaining({
        produtoOficialIdParaPreco: 100,
        produtoAliasIdParaPreco: 200,
      }));
    });

    it('should find an existing product alias if no official product is found (without official link)', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.findProductAlias.mockResolvedValue({ id: 201, produto_id_oficial: null });
      Repository.savePrice.mockResolvedValue(undefined);

      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      expect(Repository.findProductAlias).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado,
        mockNormalizedData.descricao
      );
      expect(Repository.createProductAlias).not.toHaveBeenCalled();
      expect(Repository.savePrice).toHaveBeenCalledWith(
        mockNormalizedData.preco,
        1,
        mockNormalizedData.data_inicio_vigencia,
        mockNormalizedData.data_fim_vigencia,
        201,
        null
      );
      expect(logger.info).toHaveBeenCalledWith('Processando produto:', expect.objectContaining({
        produtoOficialIdParaPreco: null,
        produtoAliasIdParaPreco: 201,
      }));
    });

    it('should create a new product alias if no official product or existing alias is found and save price', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.findProductAlias.mockResolvedValue(null);
      Repository.createProductAlias.mockResolvedValue(300);
      Repository.savePrice.mockResolvedValue(undefined);

      await productProcessor.process(mockJsonData);

      expect(Repository.findOfficialProduct).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado
      );
      expect(Repository.findProductAlias).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.tamanho_derivado,
        mockNormalizedData.descricao
      );
      expect(Repository.createProductAlias).toHaveBeenCalledWith(
        mockNormalizedData.nome_produto,
        mockNormalizedData.descricao,
        mockNormalizedData.unidade,
        mockNormalizedData.tamanho_derivado,
        mockNormalizedData.categoria
      );
      expect(Repository.savePrice).toHaveBeenCalledWith(
        mockNormalizedData.preco,
        1,
        mockNormalizedData.data_inicio_vigencia,
        mockNormalizedData.data_fim_vigencia,
        300,
        null
      );
      expect(logger.info).toHaveBeenCalledWith('Processando produto:', expect.objectContaining({
        produtoOficialIdParaPreco: null,
        produtoAliasIdParaPreco: 300,
      }));
    });

    it('should not save price if preco is null', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue({ ...mockNormalizedData, preco: null });
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(100);
      Repository.savePrice.mockResolvedValue(undefined);

      await productProcessor.process(mockJsonData);

      expect(Repository.savePrice).not.toHaveBeenCalled();
      expect(logger.warn).toHaveBeenCalledWith('Preço ausente ou inválido. Registro de preço não será salvo.', { normalizedData: { ...mockNormalizedData, preco: null } });
    });

    it('should log an error if both official and alias IDs are null when attempting to save price', async () => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockReturnValue({ ...mockNormalizedData, preco: 5.00 });
      Repository.findOrCreateSupermercado.mockResolvedValue(1);
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null); // No official product
      Repository.findProductAlias.mockResolvedValue(null); // No alias found
      Repository.createProductAlias.mockResolvedValue(null); // Simulate failure to create alias
      Repository.savePrice.mockResolvedValue(undefined);

      await productProcessor.process(mockJsonData);

      expect(Repository.savePrice).not.toHaveBeenCalled();
      expect(logger.error).toHaveBeenCalledWith(
        'Falha crítica: Ambos produto_alias_id_para_preco e produto_oficial_id_para_preco são NULL. Preço não será salvo.',
        { normalizedData: { ...mockNormalizedData, preco: 5.00 } }
      );
    });

    // TODO: Re-enable this test when the linking suggestion feature is implemented.
    // it('should generate linking suggestions if no official product is found and an alias is used', async () => {
    //   Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
    //   Preprocessor.normalizeAndDerive.mockReturnValue(mockNormalizedData);
    //   Repository.findOrCreateSupermercado.mockResolvedValue(1);
    //   Repository.findCategoriaId.mockResolvedValue(10);
    //   Repository.findEstadoConservacaoId.mockResolvedValue(20);
    //   Repository.findOfficialProduct.mockResolvedValue(null); // No official product
    //   Repository.findProductAlias.mockResolvedValue({ id: 200, produto_id_oficial: null }); // Alias found, no official link
    //   Repository.savePrice.mockResolvedValue(undefined);
    //   const mockSuggestions = [{ id: 100, nome: 'Sugestao A', tamanho: '1KG' }];
    //   Repository.generateLinkingSuggestions.mockResolvedValue(mockSuggestions);
    //   Repository.saveLinkingSuggestion.mockResolvedValue(undefined); // Mock saveLinkingSuggestion

    //   await productProcessor.process(mockJsonData);

    //   expect(Repository.generateLinkingSuggestions).toHaveBeenCalledWith(
    //     mockNormalizedData.nome_produto,
    //     mockNormalizedData.categoria
    //   );
    //   expect(logger.info).toHaveBeenCalledWith('Sugestões de vinculação geradas:', {
    //     produtoAliasId: 200,
    //     suggestions: mockSuggestions,
    //   });
    //   expect(Repository.saveLinkingSuggestion).toHaveBeenCalledWith(
    //     200, // produtoAliasId
    //     100, // produtoOficialId from mockSuggestions
    //     0.3  // similaridade
    //   );
    // });
  });
});
