### **Feature 1: Consumidor da Fila e Orquestração Inicial**

**Objetivo:** Implementar um "esqueleto funcional" (walking skeleton) do serviço. O worker deve ser capaz de se conectar a uma fila, consumir uma mensagem JSON e passá-la para um processador inicial.

**Estrutura:**
*   **`MatcherWorker` (Serviço Principal):**
    *   Responsável por se conectar à fila e consumir mensagens.
*   **`ProductProcessor` (Orquestrador):**
    *   Ponto de entrada para o processamento da mensagem.

**Tarefas:**

1.  **Implementar o consumidor da fila:**
    *   Criar a estrutura do `MatcherWorker` para receber objetos JSON de uma fila (ex: RabbitMQ, SQS, ou um simulador local para começar).

2.  **Criar a função `ProductProcessor.process(jsonData)` como um placeholder:**
    *   Esta função será o ponto de entrada para cada mensagem.
    *   Nesta etapa inicial, a função deve apenas **registrar (log) o conteúdo do JSON** recebido para confirmar que a mensagem foi entregue com sucesso.

3.  **Implementar a lógica básica de tratamento de exceções:**
    *   Se a mensagem recebida não for um JSON válido, ela deve ser logada e enviada para uma "dead-letter-queue" (ou um log de erros, para começar).
