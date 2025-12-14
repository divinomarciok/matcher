# Data Model: Gerenciamento de Supermercados Oficiais e Aliases

## Entidades Chave

### 1. `supermercado`

Entidade principal para supermercados oficiais.

*   **Campos Relevantes para esta Feature**:
    *   `id` (INT, PK): Identificador único do supermercado oficial.
    *   `nome_lower` (TEXT): Nome do supermercado em minúsculas para busca normalizada.

### 2. `supermercado_aliases`

Entidade para apelidos de supermercados. Um alias pode ou não estar vinculado a um supermercado oficial.

*   **Campos Relevantes para esta Feature**:
    *   `id` (INT, PK): Identificador único do alias.
    *   `nome_lower` (TEXT): Nome do alias em minúsculas para busca normalizada.
    *   `supermercado_id` (INT, FK para `supermercado.id`, NULLable): Referência ao supermercado oficial ao qual este alias está vinculado. Pode ser `NULL` se o alias ainda não tiver um supermercado oficial associado.

*   **Relacionamentos**:
    *   `supermercado_aliases.supermercado_id` (N) -> `supermercado.id` (1): Um alias pode pertencer a um supermercado oficial, mas um supermercado oficial pode ter múltiplos aliases.

### 3. `precos`

Entidade onde o preço é registrado. Agora, com referências para o supermercado oficial e/ou o alias.

*   **Campos Relevantes para esta Feature**:
    *   `supermercado_id` (INT, FK para `supermercado.id`, NULLable): Referência ao supermercado oficial onde o preço foi registrado. Pode ser `NULL` se o preço for registrado para um alias que ainda não tem um supermercado oficial associado.
    *   `supermercado_alias_id` (INT, FK para `supermercado_aliases.id`, NOT NULL): Referência ao alias de supermercado onde o preço foi originalmente coletado/registrado.

*   **Relacionamentos**:
    *   `precos.supermercado_id` (N) -> `supermercado.id` (1): Um preço pode estar vinculado a um supermercado oficial.
    *   `precos.supermercado_alias_id` (N) -> `supermercado_aliases.id` (1): Um preço está sempre vinculado a um alias de supermercado.

## Regras de Validação e Transição de Estado

*   A criação de novos registros na tabela `supermercado_aliases` deve ocorrer em uma transação para garantir atomicidade.
*   A coluna `supermercado_aliases.supermercado_id` pode ser `NULL` no momento da criação, indicando um alias não vinculado.
*   A coluna `precos.supermercado_id` pode ser `NULL` para preços associados a aliases não vinculados.
*   A coluna `precos.supermercado_alias_id` NUNCA deve ser `NULL`, garantindo que todo preço tenha uma origem de alias.
