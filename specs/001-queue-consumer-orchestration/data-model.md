# Data Model: Queue Consumer Orchestration

Esta feature lida principalmente com o transporte e a validação inicial de uma mensagem, não com a persistência ou a estrutura profunda dos dados.

## Entidades

### Mensagem da Fila
- **Descrição**: Representa a unidade de trabalho consumida pelo `MatcherWorker`. É um wrapper que contém o `JSON do Produto`.
- **Atributos**:
    - `content`: O corpo da mensagem, que deve ser um buffer contendo o `JSON do Produto`.
    - `properties`: Metadados da mensagem (ex: headers, content_type).

### JSON do Produto
- **Descrição**: Um objeto JSON que descreve um produto extraído. A estrutura interna detalhada será definida e validada em features futuras.
- **Regras de Validação (Nesta Feature)**:
    - O conteúdo da `Mensagem da Fila` deve ser um JSON sintaticamente válido.
- **Transições de Estado**:
    - **Recebido**: A mensagem é consumida da fila.
    - **Válido**: O conteúdo é um JSON válido. A mensagem é passada para o `ProductProcessor`.
    - **Inválido**: O conteúdo não é um JSON válido. A mensagem é rejeitada e enviada para a Dead Letter Queue (DLQ).
