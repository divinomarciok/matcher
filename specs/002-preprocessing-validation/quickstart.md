# Quickstart Guide: Pré-processamento e Validação

Este guia descreve como testar as funcionalidades de pré-processamento e validação do `Preprocessor` de forma isolada.

## Requisitos

- Node.js (versão 18 ou superior)
- npm (geralmente vem com o Node.js)
- Dependências do projeto instaladas (`npm install`)

## 1. Testando o `Preprocessor` Isoladamente

Você pode testar as funções do `Preprocessor` diretamente em um script ou no console Node.js.

### Exemplo de Uso em um Script

Crie um arquivo `test-preprocessor.js` na raiz do projeto:

```javascript
const Preprocessor = require('./src/preprocessor'); // Assumindo que o Preprocessor será criado em src/preprocessor.js
const logger = require('./src/logging'); // Para ver os logs

// Exemplo de JSON de entrada
const validJson = {
  nome_produto: "Pão de Queijo Campeão",
  nome_estabelecimento: "Campeão Supermercado",
  preco: 29.9,
  unidade: "KG",
  quantidade: 1.0,
  descricao: null,
  data_inicio: "12/10/2025",
  data_fim: "14/10/2025"
};

const invalidJson = {
  nome_estabelecimento: "Campeão Supermercado",
  preco: 29.9
};

const jsonWithNullDesc = {
  nome_produto: "Biscoito",
  nome_estabelecimento: "Mercado",
  descricao: null
};

const jsonWithDates = {
  nome_produto: "Produto com Data",
  nome_estabelecimento: "Loja",
  data_inicio: "2023-01-15T10:00:00Z",
  data_fim: "2023-01-20T10:00:00Z"
};

const jsonWithInvalidDates = {
  nome_produto: "Produto com Data Inválida",
  nome_estabelecimento: "Loja",
  data_inicio: "data-invalida",
  data_fim: null
};


logger.info('--- Teste de Validação ---');
let validationStatus = Preprocessor.validateInput(validJson);
logger.info('JSON Válido:', validationStatus); // Deve ser { shouldProcess: true, shouldSavePrice: true }

validationStatus = Preprocessor.validateInput(invalidJson);
logger.info('JSON Inválido (sem nome_produto):', validationStatus); // Deve ser { shouldProcess: false, shouldSavePrice: true }

logger.info('--- Teste de Normalização e Derivação ---');
let normalizedData = Preprocessor.normalizeAndDerive(validJson);
logger.info('Dados Normalizados:', normalizedData); // Deve ter tamanho_derivado e descricao como ''

normalizedData = Preprocessor.normalizeAndDerive(jsonWithNullDesc);
logger.info('Dados com descricao nula:', normalizedData); // Deve ter descricao como ''

logger.info('--- Teste de Parsing de Datas ---');
let parsedDates = Preprocessor.parseDates(jsonWithDates);
logger.info('Datas Válidas:', parsedDates); // Deve ter objetos Date

parsedDates = Preprocessor.parseDates(jsonWithInvalidDates);
logger.info('Datas Inválidas:', parsedDates); // Deve ter null para as datas
```

Execute o script:
```bash
node test-preprocessor.js
```

## 2. Executando os Testes Unitários

Os testes unitários para o `Preprocessor` serão criados em `tests/preprocessor.test.js`.

Para executar todos os testes do projeto:
```bash
npm test
```

## 3. Testando a Integração com o Worker

Após a implementação e integração do `Preprocessor` no `ProductProcessor`, o `MatcherWorker` (implementado na feature anterior) irá utilizar essa lógica.

Para testar o fluxo completo:
1.  Certifique-se de que o RabbitMQ está em execução.
2.  Inicie o `MatcherWorker`: `node src/matcher-worker.js`.
3.  Publique mensagens na fila `products.processed` (válidas e inválidas) e observe os logs do worker.
    - Mensagens válidas devem ser processadas e logadas.
    - Mensagens inválidas (sem `nome_produto` ou `nome_estabelecimento`) devem ser descartadas e logadas como tal.
