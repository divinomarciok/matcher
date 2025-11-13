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
    it('deve derivar tamanho_derivado corretamente quando quantidade e unidade estão presentes', () => {
      const jsonData = { quantidade: 100, unidade: 'g' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.tamanho_derivado).toBe('100 g');
    });

    it('deve definir tamanho_derivado como null se quantidade estiver ausente', () => {
      const jsonData = { unidade: 'g' };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.tamanho_derivado).toBeNull();
    });

    it('deve definir tamanho_derivado como null se unidade estiver ausente', () => {
      const jsonData = { quantidade: 100 };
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

    it('deve manter outros campos inalterados', () => {
      const jsonData = { nome: 'Item', valor: 50 };
      const result = Preprocessor.normalizeAndDerive(jsonData);
      expect(result.nome).toBe('Item');
      expect(result.valor).toBe(50);
    });
  });

  describe('parseDates', () => {
    it('deve converter strings de data válidas para objetos Date', () => {
      const jsonData = { data_inicio: '2023-01-01', data_fim: '2023-01-31' };
      const result = Preprocessor.parseDates(jsonData);
      expect(result.data_inicio_vigencia).toEqual(new Date('2023-01-01'));
      expect(result.data_fim_vigencia).toEqual(new Date('2023-01-31'));
    });

    it('deve retornar null para datas ausentes', () => {
      const jsonData = {};
      const result = Preprocessor.parseDates(jsonData);
      expect(result.data_inicio_vigencia).toBeNull();
      expect(result.data_fim_vigencia).toBeNull();
    });

    it('deve retornar null para datas nulas', () => {
      const jsonData = { data_inicio: null, data_fim: null };
      const result = Preprocessor.parseDates(jsonData);
      expect(result.data_inicio_vigencia).toBeNull();
      expect(result.data_fim_vigencia).toBeNull();
    });

    it('deve retornar null para datas mal formatadas', () => {
      const jsonData = { data_inicio: 'data-invalida', data_fim: 'outro-formato' };
      const result = Preprocessor.parseDates(jsonData);
      expect(result.data_inicio_vigencia).toBeNull();
      expect(result.data_fim_vigencia).toBeNull();
    });
  });
});
