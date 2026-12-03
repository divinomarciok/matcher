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
  findOfficialByNomeChave: jest.fn(),
  findOfficialByChaveCanonica: jest.fn(),
  preencherNomeChaveOficial: jest.fn(),
  preencherAtributosOficial: jest.fn(),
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
    Repository.findOfficialByNomeChave.mockResolvedValue(null);
    Repository.findOfficialByChaveCanonica.mockResolvedValue(null);
    Repository.preencherNomeChaveOficial.mockResolvedValue(undefined);
    Repository.preencherAtributosOficial.mockResolvedValue(undefined);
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

describe('ProductProcessor: vinculação pela nome_chave (estágio 1)', () => {
  let productProcessor;
  const dados = {
    nome_estabelecimento: 'Supermercado Teste', cidade: 'Cidade Teste', nome_produto: 'Queijo Mussarela Deale KG (Peça ou Pedaço)',
    tamanho_derivado: '1kg', preco: 29.9, data_inicio_vigencia: new Date(), data_fim_vigencia: new Date(),
    categoria: 'Laticínios e frios', estado_conservacao: null, unidade: 'Kg', descricao: '', id_panfleto: 'uuid-9',
    nome_chave: '1kg|deale kg mussarela peca pedaco queijo',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    productProcessor = new ProductProcessorClass();
    Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
    Preprocessor.normalizeAndDerive.mockReturnValue(dados);
    Repository.getOrCreateSupermercadoReferences.mockResolvedValue({ supermercadoId: 1, supermercadoAliasId: 1 });
    Repository.findCategoriaId.mockResolvedValue(10);
    Repository.findEstadoConservacaoId.mockResolvedValue(20);
    Repository.findOfficialProduct.mockResolvedValue(null);
    Repository.findOfficialByNomeChave.mockResolvedValue(null);
    Repository.preencherNomeChaveOficial.mockResolvedValue(undefined);
    Repository.getOrCreateProductAlias.mockResolvedValue({ id: 300, nome: dados.nome_produto, produto_id_oficial: null, match_type: 'creation' });
    Repository.savePrice.mockResolvedValue(undefined);
  });

  it('um único oficial equivalente pela chave: o alias nasce vinculado e o preço vai para o alias e o oficial', async () => {
    Repository.findOfficialByNomeChave.mockResolvedValue({ id: 77, nome: 'Queijo Mussarela Deale Peça ou Pedaço KG', match_type: 'nome_chave', score: 1.0 });
    Repository.getOrCreateProductAlias.mockResolvedValue({ id: 301, nome: dados.nome_produto, produto_id_oficial: 77, match_type: 'nome_chave' });

    await productProcessor.process(dados);

    expect(Repository.findOfficialByNomeChave).toHaveBeenCalledWith(dados.nome_chave);
    expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ nomeChave: dados.nome_chave, oficialId: 77 }));
    expect(Repository.savePrice).toHaveBeenCalledWith(29.9, 1, expect.any(Date), expect.any(Date), 301, 77, 1, 'uuid-9');
    expect(logger.info).toHaveBeenCalledWith('Preço salvo com auditoria de vínculo', expect.objectContaining({ match_type: 'nome_chave', produto_oficial_id: 77, produto_alias_id: 301 }));
  });

  it('nenhum oficial equivalente: cria o alias sem vínculo, mas já com a chave', async () => {
    await productProcessor.process(dados);

    expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ nomeChave: dados.nome_chave, oficialId: null }));
    expect(Repository.savePrice).toHaveBeenCalledWith(29.9, 1, expect.any(Date), expect.any(Date), 300, null, 1, 'uuid-9');
  });

  it('sem nome_chave na mensagem (flyer antigo ou tamanho indeterminado): nem consulta pela chave e segue como antes', async () => {
    Preprocessor.normalizeAndDerive.mockReturnValue({ ...dados, nome_chave: null });

    await productProcessor.process({ ...dados, nome_chave: null });

    expect(Repository.findOfficialByNomeChave).not.toHaveBeenCalled();
    expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ nomeChave: null, oficialId: null }));
    expect(Repository.savePrice).toHaveBeenCalledTimes(1);
  });

  it('nome exato de um oficial: usa o oficial e grava a chave nele; não consulta pela chave nem cria alias', async () => {
    Repository.findOfficialProduct.mockResolvedValue({ id: 5, nome: dados.nome_produto, match_type: 'exact', score: 1.0 });

    await productProcessor.process(dados);

    expect(Repository.preencherNomeChaveOficial).toHaveBeenCalledWith(5, dados.nome_chave);
    expect(Repository.findOfficialByNomeChave).not.toHaveBeenCalled();
    expect(Repository.getOrCreateProductAlias).not.toHaveBeenCalled();
    expect(Repository.savePrice).toHaveBeenCalledWith(29.9, 1, expect.any(Date), expect.any(Date), null, 5, 1, 'uuid-9');
  });

  it('oficial achado por outro caminho (similaridade religada) não recebe a chave', async () => {
    Repository.findOfficialProduct.mockResolvedValue({ id: 6, nome: 'Outro nome', match_type: 'similarity', score: 0.9 });

    await productProcessor.process(dados);

    expect(Repository.preencherNomeChaveOficial).not.toHaveBeenCalled();
  });

  it('o preço é salvo mesmo quando não há chave para gravar no oficial', async () => {
    Preprocessor.normalizeAndDerive.mockReturnValue({ ...dados, nome_chave: null });
    Repository.findOfficialProduct.mockResolvedValue({ id: 5, nome: dados.nome_produto, match_type: 'exact', score: 1.0 });

    await productProcessor.process({ ...dados, nome_chave: null });

    expect(Repository.preencherNomeChaveOficial).not.toHaveBeenCalled();
    expect(Repository.savePrice).toHaveBeenCalledTimes(1);
  });
  describe('atributos do passo 2', () => {
    const base = {
      nome_produto: 'Detergente Ypê Limão 500ml', tamanho_derivado: '500ml', preco: 2.99, id_panfleto: 'uuid-1',
      nome_estabelecimento: 'Mercado', cidade: 'Goiânia', categoria: 'Limpeza', nome_chave: '500ml|detergente limao ype',
      data_inicio_vigencia: new Date(), data_fim_vigencia: new Date(),
    };
    const comAtributos = {
      ...base, marca: 'Ypê', marca_normalizada: 'ype', marca_status: 'com_marca', produto_base: 'Detergente', variante: null,
      sabor: 'Limão', medida: '500ml/UN', chave_canonica: 'ype|detergente||limao|500ml/UN',
    };
    const esperados = { marca: 'Ypê', marca_status: 'com_marca', produto_base: 'Detergente', variante: null, medida: '500ml/UN', chave_canonica: 'ype|detergente||limao|500ml/UN' };

    beforeEach(() => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Repository.getOrCreateSupermercadoReferences.mockResolvedValue({ supermercadoId: 1, supermercadoAliasId: 1 });
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 300, nome: base.nome_produto, produto_id_oficial: null, match_type: 'creation' });
      Repository.savePrice.mockResolvedValue(undefined);
    });

    it('alias: recebe os atributos para gravar (o sabor fica só dentro da chave)', async () => {
      Preprocessor.normalizeAndDerive.mockReturnValue(comAtributos);
      await productProcessor.process(comAtributos);
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ atributos: esperados }));
      expect(Repository.getOrCreateProductAlias.mock.calls[0][0].atributos).not.toHaveProperty('sabor');
    });

    it('nome exato de um oficial: o oficial também recebe os atributos', async () => {
      Preprocessor.normalizeAndDerive.mockReturnValue(comAtributos);
      Repository.findOfficialProduct.mockResolvedValue({ id: 5, nome: base.nome_produto, match_type: 'exact', score: 1 });
      await productProcessor.process(comAtributos);
      expect(Repository.preencherAtributosOficial).toHaveBeenCalledWith(5, esperados);
      expect(Repository.getOrCreateProductAlias).not.toHaveBeenCalled();
    });

    it('oficial achado por similaridade NÃO recebe atributos (só o nome exato prova que é o mesmo produto)', async () => {
      Preprocessor.normalizeAndDerive.mockReturnValue(comAtributos);
      Repository.findOfficialProduct.mockResolvedValue({ id: 5, nome: 'Outro nome', match_type: 'similarity', score: 0.9 });
      await productProcessor.process(comAtributos);
      expect(Repository.preencherAtributosOficial).not.toHaveBeenCalled();
    });

    it.each([
      ['passo 2 desligado (sem marca_status)', { ...comAtributos, marca_status: null }],
      ['passo 2 falhou', { ...comAtributos, marca_status: 'nao_extraida', produto_base: null, chave_canonica: null }],
      ['mensagem antiga, sem nenhum campo', base],
      ['sem produto_base', { ...comAtributos, produto_base: '' }],
      ['sem chave (medida indeterminada)', { ...comAtributos, chave_canonica: null }],
      ['status fora do conhecido', { ...comAtributos, marca_status: 'oficial' }],
    ])('%s: segue como antes, sem atributos', async (_, dados) => {
      Preprocessor.normalizeAndDerive.mockReturnValue(dados);
      await productProcessor.process(dados);
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ atributos: null }));
      expect(Repository.savePrice).toHaveBeenCalled();
    });

    it.each([
      ['produto_base', { produto_base: 'x'.repeat(101) }],
      ['marca', { marca: 'm'.repeat(101) }],
      ['variante', { variante: 'v'.repeat(101) }],
      ['medida', { medida: '1'.repeat(41) }],
    ])('%s maior que a coluna: descarta os atributos em vez de derrubar o insert (o preço não se perde)', async (_, extra) => {
      const dados = { ...comAtributos, ...extra };
      Preprocessor.normalizeAndDerive.mockReturnValue(dados);
      await productProcessor.process(dados);
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ atributos: null }));
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('maior que a coluna'), expect.any(Object));
      expect(Repository.savePrice).toHaveBeenCalled();
    });

    it('limite exato das colunas é aceito', async () => {
      const dados = { ...comAtributos, produto_base: 'x'.repeat(100), medida: '1'.repeat(40) };
      Preprocessor.normalizeAndDerive.mockReturnValue(dados);
      await productProcessor.process(dados);
      expect(Repository.getOrCreateProductAlias.mock.calls[0][0].atributos).not.toBeNull();
    });
  });
  describe('vínculo pela chave canônica (SKU)', () => {
    const chave = 'triangulo|leite condensado|semidesnatado||395g/UN';
    const dados = {
      nome_produto: 'Leite Condensado Triângulo 395g Semidesnatado', tamanho_derivado: '395g', preco: 6.5, id_panfleto: 'uuid-5',
      nome_estabelecimento: 'Mercado', cidade: 'Goiânia', categoria: 'Laticínios e frios', nome_chave: '395g|condensado leite semidesnatado triangulo',
      marca: 'Triângulo', marca_normalizada: 'triangulo', marca_status: 'com_marca', produto_base: 'Leite Condensado',
      variante: 'Semidesnatado', sabor: null, medida: '395g/UN', chave_canonica: chave,
      data_inicio_vigencia: new Date(), data_fim_vigencia: new Date(),
    };
    const oficial = { id: 42, nome: 'Leite Condensado Triângulo Semidesnatado TP 395g', match_type: 'chave_canonica', score: 1.0 };

    beforeEach(() => {
      Preprocessor.validateInput.mockReturnValue({ shouldProcess: true });
      Preprocessor.normalizeAndDerive.mockImplementation((d) => d);
      Repository.findOfficialByChaveCanonica.mockResolvedValue(null);      // cada teste parte de "nada achado"
      Repository.findOfficialByNomeChave.mockResolvedValue(null);
      Repository.getOrCreateSupermercadoReferences.mockResolvedValue({ supermercadoId: 1, supermercadoAliasId: 1 });
      Repository.findCategoriaId.mockResolvedValue(10);
      Repository.findEstadoConservacaoId.mockResolvedValue(20);
      Repository.findOfficialProduct.mockResolvedValue(null);
      Repository.savePrice.mockResolvedValue(undefined);
    });

    it('um único oficial com a mesma chave canônica: o alias nasce vinculado e o preço vai para o oficial', async () => {
      Repository.findOfficialByChaveCanonica.mockResolvedValue(oficial);
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 900, nome: dados.nome_produto, produto_id_oficial: 42, match_type: 'chave_canonica' });

      await productProcessor.process(dados);

      expect(Repository.findOfficialByChaveCanonica).toHaveBeenCalledWith(chave);
      expect(Repository.findOfficialByNomeChave).not.toHaveBeenCalled();      // já achou pelo SKU
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ oficialId: 42, vinculoTipo: 'chave_canonica' }));
      expect(Repository.savePrice).toHaveBeenCalledWith(6.5, 1, expect.any(Date), expect.any(Date), 900, 42, 1, 'uuid-5');
      expect(logger.info).toHaveBeenCalledWith('Preço salvo com auditoria de vínculo', expect.objectContaining({ match_type: 'chave_canonica', produto_oficial_id: 42, similarity_score: 1.0 }));
    });

    it('nenhum oficial com a chave canônica: cai para a chave do nome', async () => {
      Repository.findOfficialByNomeChave.mockResolvedValue({ id: 77, nome: 'Outro', match_type: 'nome_chave', score: 1.0 });
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 901, nome: dados.nome_produto, produto_id_oficial: 77, match_type: 'nome_chave' });

      await productProcessor.process(dados);

      expect(Repository.findOfficialByChaveCanonica).toHaveBeenCalledWith(chave);
      expect(Repository.findOfficialByNomeChave).toHaveBeenCalledWith(dados.nome_chave);
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ oficialId: 77, vinculoTipo: 'nome_chave' }));
    });

    it('nenhum dos dois acha: alias sem vínculo', async () => {
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 902, nome: dados.nome_produto, produto_id_oficial: null, match_type: 'creation' });

      await productProcessor.process(dados);

      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ oficialId: null }));
      expect(Repository.savePrice).toHaveBeenCalledWith(6.5, 1, expect.any(Date), expect.any(Date), 902, null, 1, 'uuid-5');
    });

    it.each(['Bazar', 'BAZAR', ' bazar '])('categoria %j: a chave canônica é gravada mas NÃO vincula', async (categoria) => {
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 903, nome: dados.nome_produto, produto_id_oficial: null, match_type: 'creation' });

      await productProcessor.process({ ...dados, categoria });

      expect(Repository.findOfficialByChaveCanonica).not.toHaveBeenCalled();
      expect(Repository.getOrCreateProductAlias).toHaveBeenCalledWith(expect.objectContaining({ atributos: expect.objectContaining({ chave_canonica: chave }) }));
    });

    it.each([
      ['passo 2 desligado', { marca_status: null }],
      ['passo 2 falhou', { marca_status: 'nao_extraida', produto_base: null, chave_canonica: null }],
      ['medida indeterminada (sem chave)', { chave_canonica: null }],
      ['mensagem antiga', { marca_status: undefined, produto_base: undefined, chave_canonica: undefined }],
    ])('%s: nem consulta a chave canônica', async (_, mudanca) => {
      Repository.getOrCreateProductAlias.mockResolvedValue({ id: 904, nome: dados.nome_produto, produto_id_oficial: null, match_type: 'creation' });

      await productProcessor.process({ ...dados, ...mudanca });

      expect(Repository.findOfficialByChaveCanonica).not.toHaveBeenCalled();
      expect(Repository.findOfficialByNomeChave).toHaveBeenCalled();           // o estágio 1 segue como antes
    });

    it('nome exato de um oficial vem antes: nem procura pela chave', async () => {
      Repository.findOfficialProduct.mockResolvedValue({ id: 5, nome: dados.nome_produto, match_type: 'exact', score: 1 });

      await productProcessor.process(dados);

      expect(Repository.findOfficialByChaveCanonica).not.toHaveBeenCalled();
      expect(Repository.savePrice).toHaveBeenCalledWith(6.5, 1, expect.any(Date), expect.any(Date), null, 5, 1, 'uuid-5');
    });
  });
});
