const logger = require('../src/logging');
const { handleMessage } = require('../src/message-handler');

jest.mock('../src/logging', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const msgDe = (conteudo, redelivered = false) => ({
  content: Buffer.from(typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo)),
  fields: { redelivered },
});

const canalFalso = () => ({ ack: jest.fn(), nack: jest.fn() });
const produto = { nome_produto: 'Arroz Titular 5kg', nome_estabelecimento: 'Loja', preco: 22.98 };

describe('handleMessage (tratamento real das mensagens da fila)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('processa o JSON da mensagem e confirma (ack) depois', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn().mockResolvedValue(undefined) };
    const msg = msgDe(produto);

    await handleMessage(canal, msg, processor);

    expect(processor.process).toHaveBeenCalledWith(produto);
    expect(canal.ack).toHaveBeenCalledTimes(1);
    expect(canal.ack).toHaveBeenCalledWith(msg);
    expect(canal.nack).not.toHaveBeenCalled();
  });

  it('NÃO confirma enquanto o processamento não terminou', async () => {
    const canal = canalFalso();
    let terminar;
    const processor = { process: jest.fn(() => new Promise((resolve) => { terminar = resolve; })) };

    const execucao = handleMessage(canal, msgDe(produto), processor);
    await Promise.resolve();
    await Promise.resolve();
    expect(processor.process).toHaveBeenCalled();
    expect(canal.ack).not.toHaveBeenCalled();     // o bug antigo confirmava aqui

    terminar();
    await execucao;
    expect(canal.ack).toHaveBeenCalledTimes(1);
  });

  it('reenfileira uma vez quando o processamento falha (erro transitório do banco)', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn().mockRejectedValue(new Error('conexão com o banco perdida')) };
    const msg = msgDe(produto, false);

    await handleMessage(canal, msg, processor);

    expect(canal.ack).not.toHaveBeenCalled();
    expect(canal.nack).toHaveBeenCalledWith(msg, false, true);
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('reenfileirada'),
      expect.objectContaining({ error: 'conexão com o banco perdida' }),
    );
  });

  it('na segunda falha descarta a mensagem e registra o conteúdo completo para reenvio', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn().mockRejectedValue(new Error('falhou de novo')) };
    const msg = msgDe(produto, true);

    await handleMessage(canal, msg, processor);

    expect(canal.ack).not.toHaveBeenCalled();
    expect(canal.nack).toHaveBeenCalledWith(msg, false, false);
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('2ª vez'),
      expect.objectContaining({ content: JSON.stringify(produto), error: 'falhou de novo' }),
    );
  });

  it('rejeita JSON inválido sem reenfileirar e sem chamar o processador', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn() };
    const msg = msgDe('json invalido');

    await handleMessage(canal, msg, processor);

    expect(processor.process).not.toHaveBeenCalled();
    expect(canal.nack).toHaveBeenCalledWith(msg, false, false);
    expect(canal.ack).not.toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledWith(
      'Erro ao processar mensagem: JSON inválido.',
      expect.objectContaining({ content: 'json invalido' }),
    );
  });

  it('ignora mensagem nula (fila cancelada)', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn() };

    await handleMessage(canal, null, processor);

    expect(processor.process).not.toHaveBeenCalled();
    expect(canal.ack).not.toHaveBeenCalled();
    expect(canal.nack).not.toHaveBeenCalled();
  });

  it('não propaga erro se o canal fechar na hora de confirmar', async () => {
    const canal = { ack: jest.fn(() => { throw new Error('canal fechado'); }), nack: jest.fn() };
    const processor = { process: jest.fn().mockResolvedValue(undefined) };

    await expect(handleMessage(canal, msgDe(produto), processor)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('Falha ao confirmar'),
      expect.objectContaining({ error: 'canal fechado' }),
    );
  });

  it('não propaga erro se o canal fechar na hora de rejeitar', async () => {
    const canal = { ack: jest.fn(), nack: jest.fn(() => { throw new Error('canal fechado'); }) };
    const processor = { process: jest.fn().mockRejectedValue(new Error('x')) };

    await expect(handleMessage(canal, msgDe(produto), processor)).resolves.toBeUndefined();
  });

  it('aceita mensagem sem o campo fields (trata como primeira entrega)', async () => {
    const canal = canalFalso();
    const processor = { process: jest.fn().mockRejectedValue(new Error('x')) };
    const msg = { content: Buffer.from(JSON.stringify(produto)) };

    await handleMessage(canal, msg, processor);

    expect(canal.nack).toHaveBeenCalledWith(msg, false, true);
  });
});
