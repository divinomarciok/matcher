# Tasks for Feature: Queue Consumer Orchestration

**Feature Branch**: `001-queue-consumer-orchestration`
**Plan**: `plan.md`
**Spec**: `spec.md`

## Implementation Strategy
A implementação seguirá uma abordagem incremental, focada em entregar valor por User Story.
1.  **MVP (User Story 1)**: O foco inicial é estabelecer o "walking skeleton" - um worker que consome e loga mensagens válidas.
2.  **Robustez (User Story 2)**: Em seguida, adicionaremos a lógica de tratamento de erros e a Dead Letter Queue.

## Phase 1: Project Setup
*Estas tarefas preparam a estrutura básica do projeto Node.js.*

- [X] T001 Criar a estrutura de diretórios inicial: `src/`, `tests/`.
- [X] T002 Inicializar o projeto Node.js com `npm init -y` na raiz do projeto.
- [X] T003 Instalar as dependências principais: `npm install amqplib winston dotenv`.
- [X] T004 Instalar dependências de desenvolvimento para testes: `npm install --save-dev jest`.
- [X] T005 Configurar o script de teste no `package.json` para usar `jest`.
- [X] T006 Criar o arquivo de ambiente `.env` na raiz do projeto com as variáveis de conexão do RabbitMQ.
- [X] T007 Criar o módulo de configuração de logging em `src/logging.js` usando `winston`.

## Phase 2: User Story 1 - Consumir Mensagem Válida
*Objetivo: Implementar o fluxo principal de consumo e log de mensagens válidas.*

- [X] T008 [US1] Criar o arquivo principal do worker em `src/matcher-worker.js`.
- [X] T009 [US1] Implementar a lógica de conexão com o RabbitMQ em `src/matcher-worker.js` usando `amqplib`.
- [X] T010 [US1] Criar a classe `ProductProcessor` em `src/product-processor.js` com um método `process` que recebe e loga os dados.
- [X] T011 [US1] No `matcher-worker.js`, implementar o consumo da fila `products.processed`.
- [X] T012 [US1] No `matcher-worker.js`, ao receber uma mensagem, chamar o método `ProductProcessor.process`.
- [X] T013 [US1] Implementar a confirmação manual da mensagem (`channel.ack`) após o processamento bem-sucedido.
- [X] T014 [US1] Criar um teste de integração em `tests/consumer.test.js` que publica uma mensagem válida e verifica se o log foi chamado.

## Phase 3: User Story 2 - Tratar Mensagem Inválida
*Objetivo: Adicionar robustez ao worker, tratando JSONs inválidos e usando uma DLQ.*

- [X] T015 [US2] No `matcher-worker.js`, adicionar um bloco `try...catch` para validar o `JSON.parse()` do corpo da mensagem.
- [X] T016 [US2] No `catch` do bloco, implementar a rejeição da mensagem (`channel.nack`) com `requeue=false` para enviá-la à DLQ.
- [X] T017 [US2] Adicionar um log de erro claro quando uma mensagem inválida for capturada.
- [X] T018 [US2] Atualizar o teste de integração em `tests/consumer.test.js` para incluir um cenário que publica uma mensagem inválida e verifica se `channel.nack` foi chamado.

## Phase 4: Polish & Cross-Cutting Concerns
*Tarefas finais para garantir a qualidade e a manutenibilidade do código.*

- [X] T019 Adicionar comentários JSDoc nas principais funções e classes.
- [X] T020 Criar um `README.md` na raiz do projeto explicando como configurar e executar o worker.
- [X] T021 Implementar um mecanismo de reconexão automática com `backoff` exponencial no `matcher-worker.js` para o caso de a conexão com o RabbitMQ cair.

## Dependencies
- A **Phase 3 (US2)** depende da conclusão da **Phase 2 (US1)**.
- A **Phase 4** pode ser trabalhada em paralelo, mas idealmente é feita após a conclusão das fases de feature.

## Parallel Execution
- Dentro da **Phase 2**, as tarefas T008, T010 podem ser feitas em paralelo.
- Dentro da **Phase 3**, as tarefas T016 e T017 podem ser feitas em paralelo.
