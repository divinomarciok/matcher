const logger = require('./logging');

/**
 * Trata UMA mensagem da fila do matcher.
 *
 * Só confirma (ack) a mensagem depois que o processamento TERMINA com sucesso. Antes, o worker chamava
 * `process()` (assíncrono) sem esperar e confirmava na hora: se o banco falhasse no meio, a mensagem já tinha
 * sido confirmada e o preço se perdia sem nenhum aviso.
 *
 * - JSON inválido: nunca vai funcionar, então é rejeitada sem reenfileirar.
 * - Falha ao processar: é reenfileirada UMA vez (erro transitório do banco). Se falhar de novo (a mensagem volta
 *   marcada como `redelivered`), é rejeitada e o conteúdo completo vai para o log, para poder ser reenviada.
 *   A fila não tem dead-letter configurada, então a rejeição descarta a mensagem: o log é o único registro.
 *
 * @param {object} channel Canal do amqplib (ack e nack).
 * @param {object|null} msg Mensagem recebida (ou null, quando a fila é cancelada).
 * @param {{process: function(object): Promise<void>}} processor Quem processa o produto.
 */
async function handleMessage(channel, msg, processor) {
  if (msg === null || msg === undefined) {
    return;
  }

  const conteudo = msg.content.toString();
  let jsonData;
  try {
    jsonData = JSON.parse(conteudo);
  } catch (error) {
    logger.error('Erro ao processar mensagem: JSON inválido.', { content: conteudo, error: error.message });
    channel.nack(msg, false, false);
    return;
  }

  let falha = null;
  try {
    await processor.process(jsonData);
  } catch (error) {
    falha = error;
  }

  try {
    if (!falha) {
      channel.ack(msg);
      return;
    }
    const segundaTentativa = Boolean(msg.fields && msg.fields.redelivered);
    if (segundaTentativa) {
      logger.error('Erro ao processar mensagem pela 2ª vez: descartada. Conteúdo registrado para reenvio.', {
        error: falha.message,
        content: conteudo,
      });
    } else {
      logger.error('Erro ao processar mensagem: será reenfileirada uma vez.', { error: falha.message });
    }
    channel.nack(msg, false, !segundaTentativa);
  } catch (error) {
    // canal fechado no meio do caminho: o RabbitMQ reentrega a mensagem não confirmada quando reconectar
    logger.error('Falha ao confirmar ou rejeitar a mensagem (canal fechado?).', { error: error.message });
  }
}

module.exports = { handleMessage };
