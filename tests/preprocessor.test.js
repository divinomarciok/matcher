const Preprocessor = require('../src/preprocessor');
const logger = require('../src/logging');

jest.mock('../src/logging', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('Preprocessor', () => {
  beforeEach(() => {
    logger.warn.mockClear();
  });

  describe('validateInput', () => {
    it('deve retornar shouldProcess: true para JSON válido com campos críticos', () => {
      const jsonData = { nome_produto: 'Produto A', nome_estabelecimento: 'Loja X' };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldProcess).toBe(true);
      expect(logger.warn).not.toHaveBeenCalled();
    });

    it('deve retornar shouldProcess: false e logar aviso para JSON sem nome_produto', () => {
      const jsonData = { nome_estabelecimento: 'Loja X' };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldProcess).toBe(false);
      expect(logger.warn).toHaveBeenCalledWith(
        'Mensagem descartada: nome_produto ou nome_estabelecimento ausente.',
        { jsonData }
      );
    });

    it('deve retornar shouldProcess: false e logar aviso para JSON sem nome_estabelecimento', () => {
      const jsonData = { nome_produto: 'Produto A' };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldProcess).toBe(false);
      expect(logger.warn).toHaveBeenCalledWith(
        'Mensagem descartada: nome_produto ou nome_estabelecimento ausente.',
        { jsonData }
      );
    });

    it('deve retornar shouldSavePrice: true se preco não for nulo', () => {
      const jsonData = { nome_produto: 'Produto A', nome_estabelecimento: 'Loja X', preco: 10.5 };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldSavePrice).toBe(true);
    });

    it('deve retornar shouldSavePrice: false se preco for nulo', () => {
      const jsonData = { nome_produto: 'Produto A', nome_estabelecimento: 'Loja X', preco: null };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldSavePrice).toBe(false);
    });

    it('deve retornar shouldSavePrice: false se preco for undefined', () => {
      const jsonData = { nome_produto: 'Produto A', nome_estabelecimento: 'Loja X' };
      const result = Preprocessor.validateInput(jsonData);
      expect(result.shouldSavePrice).toBe(false);
    });
  });

  describe('normalizeAndDerive', () => {
    it('deve derivar tamanho_derivado usando o campo tamanho se presente', () => {
      const jsonData = { tamanho: '800g', quantidade: 1, unidade: 'UN' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.tamanho_derivado).toBe('800g');
    });

    it('deve derivar tamanho_derivado usando quantidade e unidade como fallback', () => {
      const jsonData = { quantidade: 100, unidade: 'g' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.tamanho_derivado).toBe('100 g');
    });

    it('deve definir tamanho_derivado como null se tamanho, quantidade e unidade estiverem ausentes', () => {
      const jsonData = {};
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.tamanho_derivado).toBeNull();
    });

    it('deve converter descricao nula para string vazia', () => {
      const jsonData = { descricao: null };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.descricao).toBe('');
    });

    it('deve manter descricao se não for nula', () => {
      const jsonData = { descricao: 'Descrição do produto' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.descricao).toBe('Descrição do produto');
    });

    it('deve converter strings de data válidas (YYYY-MM-DD) para objetos Date', () => {
      const jsonData = { data_inicio: '2023-01-01', data_fim: '2023-01-31' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.data_inicio_vigencia).toEqual(new Date('2023-01-01T00:00:00.000Z')); // Use Z for UTC
      expect(result.data_fim_vigencia).toEqual(new Date('2023-01-31T00:00:00.000Z'));
    });

    it('deve retornar null para datas ausentes ou nulas', () => {
      const jsonData = { data_inicio: null, data_fim: undefined };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.data_inicio_vigencia).toBeNull();
      expect(result.data_fim_vigencia).toBeNull();
    });

    it('deve retornar null para datas mal formatadas', () => {
      const jsonData = { data_inicio: 'data-invalida', data_fim: 'outro-formato' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.data_inicio_vigencia).toBeNull();
      expect(result.data_fim_vigencia).toBeNull();
    });

    it('deve passar adiante novos campos como id_panfleto, rede_estabelecimento e detalhes_loja', () => {
      const jsonData = {
        id_panfleto: '2be03210-f5fb-4ea9-b40c-53268c8ce9f4',
        rede_estabelecimento: 'Rede Teste',
        detalhes_loja: 'Detalhes da Loja',
        nome: 'Item',
        valor: 50
      };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.id_panfleto).toBe('2be03210-f5fb-4ea9-b40c-53268c8ce9f4');
      expect(result.rede_estabelecimento).toBe('Rede Teste');
      expect(result.detalhes_loja).toBe('Detalhes da Loja');
      expect(result.nome).toBe('Item');
      expect(result.valor).toBe(50);
    });
  });
});
