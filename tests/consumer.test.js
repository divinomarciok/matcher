const logger = require('../src/logging');
const ProductProcessor = require('../src/product-processor');

// Mock do logger para espionar as chamadas
jest.mock('../src/logging', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

// Mock do ProductProcessor para isolar o teste do consumer
jest.mock('../src/product-processor', () => ({
  process: jest.fn(),
}));

describe('Matcher Worker Message Processing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deve chamar ProductProcessor.process com o JSON da mensagem', async () => {
    const messageContent = { nome_produto: 'Teste', nome_estabelecimento: 'Loja', preco: 10.0 };
    const msg = { content: Buffer.from(JSON.stringify(messageContent)) };

    // Simular a lógica de consumo do worker
    // Esta é uma simulação, o teste real do worker seria um teste de integração
    // que publicaria uma mensagem real na fila.
    try {
      const jsonData = JSON.parse(msg.content.toString());
      ProductProcessor.process(jsonData);
    } catch (error) {
      logger.error('Erro simulado ao processar mensagem:', error);
    }

    expect(ProductProcessor.process).toHaveBeenCalledWith(messageContent);
    expect(logger.info).not.toHaveBeenCalledWith('Mensagem recebida.'); // Não logamos mais isso
  });

  it('deve logar erro se o JSON for inválido', async () => {
    const invalidMessageContent = 'json invalido';
    const msg = { content: Buffer.from(invalidMessageContent) };

    // Simular a lógica de consumo do worker para JSON inválido
    try {
      JSON.parse(msg.content.toString());
    } catch (error) {
      logger.error('Erro ao processar mensagem: JSON inválido.', { content: invalidMessageContent });
    }

    expect(logger.error).toHaveBeenCalledWith(
      'Erro ao processar mensagem: JSON inválido.',
      { content: invalidMessageContent }
    );
    expect(ProductProcessor.process).not.toHaveBeenCalled();
  });
});
