require('dotenv').config();
const { randomUUID } = require('crypto'); // Usar gerador nativo do Node.js
const amqp = require('amqplib');
const logger = require('./logging');
const ProductProcessorClass = require('./product-processor'); // Renamed to avoid confusion
const productProcessor = new ProductProcessorClass(); // Instantiate once

let connection = null;
let channel = null;
let retryInterval = 1000; // 1 segundo inicial
const maxRetryInterval = 30000; // 30 segundos máximo

/**
 * Tenta estabelecer conexão com o RabbitMQ.
 */
async function connectToRabbitMQ() {
  const rabbitmqHost = process.env.RABBITMQ_HOST || 'localhost';
  const rabbitmqUser = process.env.RABBITMQ_USER || 'guest';
  const rabbitmqPass = process.env.RABBITMQ_PASSWORD || 'guest';
  const rabbitmqPort = process.env.RABBITMQ_PORT || '5672';

  try {
    const connectionUrl = `amqp://${rabbitmqUser}:${rabbitmqPass}@${rabbitmqHost}:${rabbitmqPort}`;
    connection = await amqp.connect(connectionUrl);
    channel = await connection.createChannel();
    
    connection.on('error', (err) => {
      logger.error('Erro na conexão RabbitMQ:', err);
      handleDisconnect();
    });

    connection.on('close', () => {
      logger.warn('Conexão RabbitMQ fechada. Tentando reconectar...');
      handleDisconnect();
    });

    logger.info('Conectado ao RabbitMQ com sucesso.');
    retryInterval = 1000; // Reseta o intervalo de retry após sucesso
    startConsumer();
  } catch (error) {
    logger.error('Falha ao conectar ao RabbitMQ:', error.message);
    handleDisconnect();
  }
}

/**
 * Lida com a desconexão e agenda a reconexão.
 */
function handleDisconnect() {
  connection = null;
  channel = null;
  setTimeout(connectToRabbitMQ, retryInterval);
  logger.info(`Tentando reconectar em ${retryInterval / 1000} segundos...`);
  retryInterval = Math.min(retryInterval * 2, maxRetryInterval); // Backoff exponencial
}

/**
 * Inicia o consumidor da fila.
 */
async function startConsumer() {
  if (!channel) {
    logger.error('Canal RabbitMQ não está disponível. Não é possível iniciar o consumidor.');
    return;
  }

  const queueName = process.env.RABBITMQ_QUEUE_NAME || 'products.processed';
  await channel.assertQueue(queueName, { durable: true });

  logger.info(`[*] Aguardando por mensagens na fila ${queueName}. Para sair, pressione CTRL+C`);

  channel.consume(queueName, (msg) => {
    if (msg !== null) {
      try {
        const content = msg.content.toString();
        const jsonData = JSON.parse(content);
        productProcessor.process(jsonData);
        channel.ack(msg);
      } catch (error) {
        logger.error('Erro ao processar mensagem: JSON inválido.', { content: msg.content.toString(), error: error.message });
        channel.nack(msg, false, false); // requeue=false para enviar à DLQ
      }
    }
  });
}


/**
 * Função principal do Matcher Worker.
 */
async function main() {
  const instanceId = randomUUID(); // Gerar um ID único para esta instância usando crypto nativo
  logger.info(`Iniciando Matcher Worker (ID: ${instanceId})...`);
  connectToRabbitMQ();
}

main().catch(error => {
  logger.error('Erro fatal no Matcher Worker:', error);
  process.exit(1);
});
