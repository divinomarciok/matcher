const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Caminho absoluto para o .env.test
const envPath = path.resolve(__dirname, '../.env.test');

if (fs.existsSync(envPath)) {
  // O 'override: true' é CRUCIAL para garantir que o banco de teste seja usado
  dotenv.config({ path: envPath, override: true });
} else {
  console.error('[Jest Setup] ERRO: Arquivo .env.test não encontrado em ' + envPath);
  process.exit(1);
}

// Força o mapeamento para as variáveis do Matcher
process.env.PGUSER = process.env.DB_USER;
process.env.PGHOST = process.env.DB_HOST;
process.env.PGDATABASE = process.env.DB_NAME;
process.env.PGPASSWORD = process.env.DB_PASSWORD;
process.env.PGPORT = process.env.DB_PORT;

// Desativa logs em arquivo durante os testes para evitar erro de permissão (EACCES)
process.env.LOG_DIR = '';
process.env.NODE_ENV = 'test';

console.log(`[Jest Setup] FORÇANDO banco de teste: ${process.env.PGDATABASE} em ${process.env.PGHOST}:${process.env.PGPORT}`);

if (process.env.PGDATABASE === 'OiVizinhaDB') {
  console.error('🛑 [Jest Setup] CRITICAL ERROR: Tentativa de rodar testes no banco de PRODUÇÃO/DEV! Abortando.');
  process.exit(1);
}
