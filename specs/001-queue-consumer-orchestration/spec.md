# Feature Specification: Queue Consumer Orchestration

**Feature Branch**: `001-queue-consumer-orchestration`
**Created**: 2025-11-13
**Status**: Draft
**Input**: User description: "Implementar um esqueleto funcional (walking skeleton) do serviço. O worker deve ser capaz de se conectar a uma fila, consumir uma mensagem JSON e passá-la para um processador inicial."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consumir mensagem válida da fila (Priority: P1)

Como um desenvolvedor, eu quero que o `MatcherWorker` consuma uma mensagem com JSON válido da fila e a encaminhe para o `ProductProcessor`, para que o fluxo de processamento de ponta-a-ponta seja estabelecido.

**Why this priority**: Esta é a funcionalidade principal do serviço. Sem ela, nenhum processamento pode ocorrer. É o primeiro passo para um sistema funcional.

**Independent Test**: Pode ser testado publicando uma mensagem JSON válida em uma fila de teste e verificando se os logs da aplicação mostram que a mensagem foi recebida e registrada pelo `ProductProcessor`.

**Acceptance Scenarios**:

1.  **Given** uma mensagem com um JSON de produto válido está na fila,
    **When** o `MatcherWorker` processa a mensagem,
    **Then** o conteúdo do JSON deve ser registrado (logged) pela aplicação.
2.  **Given** a fila está vazia,
    **When** o `MatcherWorker` está ativo,
    **Then** o serviço deve continuar escutando por novas mensagens sem erros.

---

### User Story 2 - Tratar mensagem com JSON inválido (Priority: P2)

Como um desenvolvedor, eu quero que o `MatcherWorker` identifique mensagens que não contêm um JSON válido, as mova para uma "dead-letter queue" (DLQ) e registre um erro, para que mensagens malformadas não quebrem o processamento e possam ser analisadas posteriormente.

**Why this priority**: Garante a robustez do serviço, prevenindo falhas e perda de dados devido a mensagens malformadas.

**Independent Test**: Pode ser testado publicando uma string que não é um JSON válido na fila de teste. A verificação consiste em confirmar que a mensagem apareceu na DLQ e que um erro foi registrado nos logs.

**Acceptance Scenarios**:

1.  **Given** uma mensagem contendo uma string que não é um JSON válido está na fila,
    **When** o `MatcherWorker` tenta processar a mensagem,
    **Then** a mensagem original deve ser enviada para a dead-letter queue.
2.  **Given** uma mensagem contendo uma string que não é um JSON válido está na fila,
    **When** o `MatcherWorker` tenta processar a mensagem,
    **Then** um erro indicando "JSON inválido" deve ser registrado nos logs da aplicação.

---

### Edge Cases

- O que acontece se a conexão com a fila cair? O worker deve tentar se reconectar?
- Como o sistema lida com um volume muito alto de mensagens chegando de uma só vez?
- O que acontece se a mensagem for um JSON válido, mas a estrutura não for a esperada (campos faltando)? (Será tratado em features futuras, mas vale a pena notar).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE se conectar a um serviço de fila (ex: RabbitMQ, SQS).
- **FR-002**: O sistema DEVE consumir mensagens de uma fila especificada.
- **FR-003**: O sistema DEVE ser capaz de validar se o conteúdo de uma mensagem é um JSON válido.
- **FR-004**: O sistema DEVE passar o objeto JSON deserializado para um módulo de processamento (`ProductProcessor`).
- **FR-005**: O sistema DEVE registrar (log) o conteúdo do JSON recebido no `ProductProcessor` (nesta fase inicial).
- **FR-006**: O sistema DEVE mover mensagens com JSON inválido para uma fila de descarte (dead-letter queue).
- **FR-007**: O sistema DEVE registrar um erro claro quando uma mensagem com JSON inválido for encontrada.

### Key Entities *(include if feature involves data)*

- **Mensagem da Fila**: Um objeto que contém os dados do produto em formato JSON.
- **JSON do Produto**: A representação estruturada dos dados de um produto extraído.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das mensagens com JSON válido são consumidas e seu conteúdo é registrado nos logs.
- **SC-002**: 100% das mensagens com JSON inválido são movidas para a dead-letter queue dentro de 5 segundos após o consumo.
- **SC-003**: O worker permanece conectado e escutando a fila, com um uptime de 99.9%, mesmo quando não há mensagens.
- **SC-004**: Um desenvolvedor pode diagnosticar um problema de mensagem malformada em menos de 5 minutos analisando os logs e a dead-letter queue.
