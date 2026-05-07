const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Configura LOG_DIR temporário
const logDir = path.join(__dirname, 'temp_logs');
process.env.LOG_DIR = logDir;

// Carrega o logger após configurar o ENV
const logger = require('../src/logging');

async function testLogging() {
  console.log('--- Iniciando Teste de Logging (Spec 008) ---');
  
  // 1. Testa se o diretório foi criado
  if (fs.existsSync(logDir)) {
    console.log('✅ Diretório de logs criado com sucesso.');
  } else {
    console.error('❌ Falha ao criar diretório de logs.');
  }

  // 2. Testa gravação de log
  const testMessage = 'Teste de log para Spec 008';
  logger.info(testMessage, { action: 'test_action', value: 123 });

  // Aguarda um pouco para o winston escrever no arquivo
  setTimeout(() => {
    const logFile = path.join(logDir, 'matcher.log');
    if (fs.existsSync(logFile)) {
      const content = fs.readFileSync(logFile, 'utf8');
      if (content.includes(testMessage)) {
        console.log('✅ Log gravado no arquivo com sucesso.');
        console.log('Conteúdo do log:\n', content);
      } else {
        console.error('❌ Mensagem não encontrada no arquivo de log.');
      }
    } else {
      console.error('❌ Arquivo de log não foi criado.');
    }
    
    // Limpeza
    // fs.rmSync(logDir, { recursive: true, force: true });
  }, 500);
}

testLogging();
