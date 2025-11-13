# Implementation Plan: Queue Consumer Orchestration

**Feature Branch**: `001-queue-consumer-orchestration`
**Created**: 2025-11-13
**Status**: Draft
**Spec**: /home/divinopc/testes/projects/matcher_aliases/matcher/specs/001-queue-consumer-orchestration/spec.md

## Technical Context *(mandatory)*

### Technology Choices

- **Language**: Node.js
- **Frameworks/Libraries**: `amqplib` (para comunicação com RabbitMQ), `winston` ou `pino` (para logging)
- **Database**: Não aplicável para esta feature.
- **Messaging Queue**: RabbitMQ

### Architecture & Components

- **`MatcherWorker`**: Componente principal responsável por estabelecer a conexão com o RabbitMQ, consumir mensagens da fila `products.processed`, validar o formato JSON das mensagens e encaminhar mensagens inválidas para a `products.processed.dlq`. Também é responsável por passar mensagens válidas e deserializadas para o `ProductProcessor`.
- **`ProductProcessor`**: Componente que recebe o objeto JSON deserializado. Nesta fase, sua responsabilidade é apenas registrar (log) o conteúdo do JSON. Futuramente, conterá a lógica de negócio principal.

### Dependencies

- **Internal**: Nenhuma dependência interna direta nesta fase.
- **External**: Servidor RabbitMQ em execução.

### Configuration

- **Environment Variables**:
    - `RABBITMQ_HOST`: Endereço do host do RabbitMQ.
    - `RABBITMQ_PORT`: Porta do RabbitMQ (padrão: 5672).
    - `RABBITMQ_USER`: Usuário para autenticação no RabbitMQ.
    - `RABBITMQ_PASSWORD`: Senha para autenticação no RabbitMQ.
    - `RABBITMQ_QUEUE_NAME`: Nome da fila principal a ser consumida (ex: `products.processed`).
    - `RABBITMQ_DLQ_NAME`: Nome da fila de descarte (Dead Letter Queue) para mensagens inválidas (ex: `products.processed.dlq`).

- **Configuration Files**: `package.json` para gerenciamento de dependências.

## Constitution Check *(mandatory)*

### Principles Adherence

- **I. Idioma Padrão**: Conforme. Toda a documentação e comunicação estão em Português (Brasil).
- **II. Simplicidade e Clareza**: Conforme. A feature foca em um "walking skeleton", promovendo simplicidade e clareza na implementação inicial.
- **III. Testes Unitários**: Conforme. A especificação inclui cenários de aceitação que guiarão a criação de testes unitários e de integração.
- **IV. Microsserviços e Comunicação via Filas**: Conforme. A feature implementa um consumidor de fila RabbitMQ, alinhado à arquitetura de microsserviços e comunicação assíncrona.
- **V. Versionamento Semântico**: Não aplicável diretamente a esta fase de planejamento.
- **VI. Acesso Direto a Dados**: Não aplicável diretamente a esta feature, pois ainda não há acesso a dados.

### Naming Conventions

- **Features**: Conforme. O nome da feature (`001-queue-consumer-orchestration`) segue o padrão de numeração e idioma.

## Phase 0: Outline & Research *(mandatory)*

### Research Tasks

- **RT-001**: Pesquisar as melhores práticas para conexão e consumo de mensagens no RabbitMQ usando a biblioteca `amqplib` em Node.js, incluindo tratamento de reconexão, consumo seguro e confirmação de mensagens (acknowledgements).
- **RT-002**: Pesquisar estratégias para Dead Letter Queues (DLQ) no RabbitMQ com `amqplib`, como configurá-las e como encaminhar mensagens inválidas para elas.
- **RT-003**: Pesquisar as melhores práticas de logging em aplicações Node.js para workers assíncronos, utilizando bibliotecas como `winston` ou `pino`.

### Research Findings *(to be filled after research)*

- **Decision**: [O que foi escolhido]
- **Rationale**: [Por que foi escolhido]
- **Alternatives considered**: [O que mais foi avaliado]

## Phase 1: Design & Contracts *(mandatory)*

### Data Model *(if applicable)*

- **Mensagem da Fila**: Um objeto JSON que representa os dados de um produto. A estrutura exata será definida em features futuras, mas para esta feature, qualquer JSON válido é aceitável.

### API Contracts *(if applicable)*

- Não aplicável. Esta feature implementa um worker consumidor de fila, não uma API.

### Quickstart Guide *(mandatory)*

- **Setup**:
    1.  Instalar Node.js (versão 18+ recomendada) e npm.
    2.  Inicializar o projeto Node.js (`npm init -y`).
    3.  Instalar as dependências do projeto (`npm install amqplib winston`).
    4.  Configurar as variáveis de ambiente para a conexão com o RabbitMQ (RABBITMQ_HOST, RABBITMQ_PORT, RABBITMQ_USER, RABBITMQ_PASSWORD, RABBITMQ_QUEUE_NAME, RABBITMQ_DLQ_NAME).
- **Run**:
    1.  Garantir que um servidor RabbitMQ esteja em execução e acessível.
    2.  Executar o script principal do `MatcherWorker` (ex: `node matcher-worker.js`).
- **Test**:
    1.  Publicar uma mensagem JSON válida na fila `products.processed` (usando uma ferramenta como `rabbitmqadmin` ou um script simples).
    2.  Publicar uma mensagem com JSON inválido na fila `products.processed`.
    3.  Verificar os logs do `MatcherWorker` para mensagens válidas e a fila `products.processed.dlq` para mensagens inválidas.

## Phase 2: Implementation & Testing *(mandatory)*

### Implementation Tasks

- **IT-001**: Implementar a configuração da conexão com o RabbitMQ no `MatcherWorker` usando `amqplib`.
- **IT-002**: Desenvolver o loop principal de consumo de mensagens no `MatcherWorker`, garantindo que ele escute a fila `products.processed` continuamente.
- **IT-003**: Implementar a lógica de validação de JSON para o corpo da mensagem recebida.
- **IT-004**: Implementar o encaminhamento de mensagens com JSON inválido para a fila `products.processed.dlq`.
- **IT-005**: Criar a classe `ProductProcessor` e implementar o método `process(jsonData)` para registrar (log) o JSON recebido.
- **IT-006**: Adicionar tratamento de reconexão robusto para a conexão RabbitMQ, garantindo resiliência a falhas temporárias.
- **IT-007**: Configurar o sistema de logging da aplicação com `winston` ou `pino`.

### Testing Strategy

- **Unit Tests**:
    - Usar um framework como `jest` ou `mocha`.
    - Testar a função de validação de JSON com entradas válidas e inválidas.
    - Testar a lógica de encaminhamento para DLQ (simulando a interação com a fila).
    - Testar o método `ProductProcessor.process` para verificar se o logging ocorre corretamente.
- **Integration Tests**:
    - Testar a conexão completa do `MatcherWorker` com um servidor RabbitMQ real (ou mockado).
    - Publicar mensagens JSON válidas e verificar se são consumidas e logadas.
    - Publicar mensagens JSON inválidas e verificar se são movidas para a DLQ e erros são logados.
    - Testar cenários de reconexão do RabbitMQ.
- **Acceptance Tests**:
    - Executar o `MatcherWorker` e publicar mensagens na fila para verificar o comportamento de ponta-a-ponta conforme as User Stories definidas na especificação.

## Phase 3: Deployment & Monitoring *(mandatory)*

### Deployment Strategy

- **Environment**: Contêiner Docker.
- **Process**:
    1.  Criar um `Dockerfile` para empacotar a aplicação Node.js e suas dependências (baseado em uma imagem Node.js).
    2.  Construir a imagem Docker.
    3.  Implantar o contêiner em um ambiente de execução (ex: Docker Compose para desenvolvimento/teste, Kubernetes para produção).

### Monitoring & Alerting

- **Metrics**:
    - `messages_consumed_total`: Contador de mensagens consumidas com sucesso.
    - `messages_invalid_total`: Contador de mensagens com JSON inválido enviadas para a DLQ.
    - `processing_time_seconds`: Duração do processamento de uma mensagem (média, p95, p99).
    - `rabbitmq_connection_status`: Status da conexão com o RabbitMQ (up/down).
    - `dlq_message_count`: Número de mensagens na fila de descarte.
- **Alerts**:
    - Conexão com RabbitMQ perdida.
    - Alta taxa de mensagens inválidas na DLQ.
    - Erros de processamento inesperados no `MatcherWorker`.
    - Contêiner do `MatcherWorker` inativo.

## Phase 4: Rollback & Contingency *(mandatory)*

### Rollback Plan

- **Procedure**: Em caso de problemas críticos após a implantação, reverter para a versão anterior da imagem Docker do `MatcherWorker`.
- **Triggers**: Erros persistentes de conexão com a fila, alta taxa de falhas no processamento de mensagens, degradação significativa de performance ou comportamento inesperado.

### Contingency Plan

- **Failure Scenarios**:
    - **RabbitMQ indisponível**: O `MatcherWorker` deve tentar reconectar-se automaticamente e registrar o problema.
    - **`MatcherWorker` travado/inativo**: O orquestrador de contêineres (ex: Kubernetes) deve detectar a inatividade e reiniciar o contêiner.
    - **Volume excessivo de mensagens**: O `MatcherWorker` deve ser capaz de escalar horizontalmente (múltiplas instâncias) para lidar com o aumento da carga.
- **Mitigation**:
    - Configurar `health checks` e `liveness probes` para o contêiner Docker.
    - Implementar um mecanismo de `backoff` exponencial para tentativas de reconexão ao RabbitMQ.
    - Documentar procedimentos para escalabilidade horizontal.
