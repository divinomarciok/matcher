# Quickstart Guide: Resolução de IDs no Banco de Dados

Este guia descreve como configurar e testar as funcionalidades de resolução de IDs do `Repository` de forma isolada.

## Requisitos

- Node.js (versão 18 ou superior)
- npm (geralmente vem com o Node.js)
- Um servidor PostgreSQL em execução e acessível
- As tabelas `supermercado`, `categoria` e `estado_conservacao` devem existir no banco de dados (conforme `schema.sql`).

## 1. Configuração do Ambiente

### a. Instale as Dependências
Certifique-se de que a biblioteca `pg` esteja instalada:
```bash
npm install pg
```

### b. Crie o Arquivo de Ambiente
Certifique-se de que seu arquivo `.env` na raiz do projeto contenha as seguintes variáveis de conexão com o PostgreSQL:
```ini
PGHOST=localhost
PGPORT=5432
PGDATABASE=your_database_name
PGUSER=your_username
PGPASSWORD=your_password
```
*Ajuste os valores acima conforme a configuração do seu servidor PostgreSQL.*

## 2. Testando o `Repository` Isoladamente

Você pode testar as funções do `Repository` diretamente em um script ou no console Node.js.

### Exemplo de Uso em um Script

Crie um arquivo `test-repository.js` na raiz do projeto:

```javascript
require('dotenv').config(); // Carrega as variáveis de ambiente
const Repository = require('./src/repository'); // Assumindo que o Repository será criado em src/repository.js
const logger = require('./src/logging'); // Para ver os logs

async function runTests() {
  logger.info('--- Teste de findOrCreateSupermercado ---');
  
  // Cenário 1: Supermercado existente com cidade
  let supermercadoId1 = await Repository.findOrCreateSupermercado('Supermercado Teste', 'Cidade Teste');
  logger.info('ID Supermercado 1 (existente ou criado):', supermercadoId1);

  // Cenário 2: Supermercado existente sem cidade
  let supermercadoId2 = await Repository.findOrCreateSupermercado('Supermercado Sem Cidade', null);
  logger.info('ID Supermercado 2 (existente ou criado):', supermercadoId2);

  // Cenário 3: Supermercado novo
  let supermercadoId3 = await Repository.findOrCreateSupermercado('Novo Supermercado', 'Nova Cidade');
  logger.info('ID Supermercado 3 (novo):', supermercadoId3);

  logger.info('--- Teste de findCategoriaId ---');
  // Cenário 4: Categoria existente (assumindo 'Carnes' existe no seu DB)
  let categoriaId1 = await Repository.findCategoriaId('Carnes');
  logger.info('ID Categoria (Carnes):', categoriaId1);

  // Cenário 5: Categoria não existente
  let categoriaId2 = await Repository.findCategoriaId('Categoria Inexistente');
  logger.info('ID Categoria (Inexistente):', categoriaId2);

  logger.info('--- Teste de findEstadoConservacaoId ---');
  // Cenário 6: Estado de Conservação existente (assumindo 'Congelado' existe no seu DB)
  let estadoId1 = await Repository.findEstadoConservacaoId('Congelado');
  logger.info('ID Estado (Congelado):', estadoId1);

  // Cenário 7: Estado de Conservação não existente
  let estadoId2 = await Repository.findEstadoConservacaoId('Estado Inexistente');
  logger.info('ID Estado (Inexistente):', estadoId2);

  // Fechar o pool de conexões após os testes
  Repository.closePool();
}

runTests().catch(error => {
  logger.error('Erro durante os testes do Repository:', error);
  Repository.closePool();
  process.exit(1);
});
```

Execute o script:
```bash
node test-repository.js
```

## 3. Executando os Testes Unitários

Os testes unitários para o `Repository` serão criados em `tests/repository.test.js`.

Para executar todos os testes do projeto:
```bash
npm test
```

## 4. Testando a Integração com o Worker

Após a implementação e integração do `Repository` no `ProductProcessor`, o `MatcherWorker` irá utilizar essa lógica para resolver os IDs.

Para testar o fluxo completo:
1.  Certifique-se de que o RabbitMQ e o PostgreSQL estão em execução.
2.  Inicie o `MatcherWorker`: `node src/matcher-worker.js`.
3.  Publique mensagens na fila `products.processed` e observe os logs do worker, que agora deverão incluir os IDs resolvidos.
