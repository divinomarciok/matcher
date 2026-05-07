const winston = require('winston');
require('winston-daily-rotate-file');
const fs = require('fs');
const path = require('path');

// Carrega variáveis de ambiente caso ainda não tenham sido carregadas
require('dotenv').config();

const transports = [
  new winston.transports.Console(),
];

// Se LOG_DIR estiver configurado, adiciona o transporte de arquivo com rotação diária
if (process.env.LOG_DIR) {
  const logDir = process.env.LOG_DIR;
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
  
  transports.push(
    new winston.transports.DailyRotateFile({
      filename: path.join(logDir, 'matcher-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '14d', // Mantém logs por 14 dias
    })
  );
}

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json({ space: 2 })
  ),
  transports: transports,
});

module.exports = logger;
