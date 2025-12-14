# Feature Specification: Adequação ao Schema `nome_lower`

**Feature Branch**: `006-title-006-schema`  
**Created**: 2025-11-19  
**Status**: Draft  
**Input**: User description: "Feature para adequar o código às novas colunas 'nome_lower' no banco de dados. Isso envolve atualizar as consultas de busca para usar essas colunas e garantir que elas sejam preenchidas corretamente durante inserções e atualizações de dados."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Normalização de Nomes na Inserção (Priority: P1)

Como um sistema, ao inserir um novo produto oficial, alias, supermercado ou categoria, quero que o nome normalizado (minúsculas, sem acentos) seja automaticamente salvo na coluna `nome_lower` correspondente, para que futuras buscas otimizadas possam ser realizadas.

**Why this priority**: É a base para a otimização das buscas e garante a integridade dos dados desde o início.

**Independent Test**: Pode ser testado inserindo um registro e verificando se a coluna `nome_lower` foi preenchida corretamente.

**Acceptance Scenarios**:

1.  **Given** um novo `produto_oficial` com `nome = 'Café Arábica'`, **When** o produto é salvo, **Then** `nome_lower` deve ser `'cafe arabica'`.
2.  **Given** um novo `supermercado` com `nome = 'Supermercado Oásis'`, **When** o supermercado é salvo, **Then** `nome_lower` deve ser `'supermercado oasis'`.

---

### User Story 2 - Busca Otimizada por Nome (Priority: P1)

Como um sistema, ao buscar um produto oficial, alias, supermercado ou categoria pelo nome, quero que a busca utilize a coluna `nome_lower` para comparações, garantindo performance e precisão na correspondência (case-insensitive e accent-insensitive).

**Why this priority**: É o principal objetivo da mudança de schema, otimizar as buscas que já eram realizadas.

**Independent Test**: Pode ser testado buscando um registro existente e verificando se o registro é encontrado, e se a consulta ao banco de dados usou `nome_lower`.

**Acceptance Scenarios**:

1.  **Given** existe um `produto_oficial` com `nome = 'Café Arábica'` (e `nome_lower = 'cafe arabica'`), **When** busco por `cafe arabica`, **Then** o `produto_oficial` é retornado.
2.  **Given** existe um `supermercado` com `nome = 'Supermercado Oásis'` (e `nome_lower = 'supermercado oasis'`), **When** busco por `supermercado oasis`, **Then** o `supermercado` é retornado.

---

### User Story 3 - Matching de Produtos Alias Otimizado (Priority: P2)

Como um sistema, ao realizar o matching de um `produto_alias` com um `produto_oficial` usando similaridade de texto, quero que a comparação utilize as colunas `nome_lower` de ambos os produtos, para melhorar a precisão do matching.

**Why this priority**: Complementa a otimização de busca, focando na similaridade.

**Independent Test**: Pode ser testado criando um alias e um produto oficial, e verificando se o matching por similaridade usa `nome_lower` e retorna um resultado preciso.

**Acceptance Scenarios**:

1.  **Given** um `produto_alias` com `nome = 'Café Arábica Extra Forte'` e um `produto_oficial` com `nome = 'Café Arábica Extra'`, **When** o matching de similaridade é executado, **Then** a similaridade é calculada usando `'cafe arabica extra forte'` e `'cafe arabica extra'`.

---

### Edge Cases

- O que acontece se o campo `nome` estiver vazio ou nulo? (`nome_lower` deve ser nulo ou vazio também).
- Como o sistema lida com strings que já são minúsculas e sem acentos? (deve normalizar corretamente).
- O que acontece se duas requisições tentarem criar o mesmo supermercado simultaneamente? (Apenas um deve ser criado, e ambas as requisições devem obter o mesmo ID).

## Requirements *(mandatory)*

### Functional Requirements

-   **FR-001**: O sistema DEVE garantir que a coluna `nome_lower` seja preenchida com a versão em minúsculas e sem acentos do campo `nome` para `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` em todas as operações de inserção. O campo `nome_lower` não se aplica a `estado_conservacao`.
-   **FR-002**: O sistema DEVE garantir que as operações de busca por nome para `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` utilizem a coluna `nome_lower` para comparação. Para `estado_conservacao`, a busca continua utilizando o campo `nome` original.
-   **FR-003**: O sistema DEVE utilizar a coluna `nome_lower` para comparações de similaridade (`pg_trgm`) ao realizar o matching de `produtos_aliases` com `produtos_oficiais`.
-   **FR-004**: O sistema DEVE incluir uma função utilitária para normalizar strings (converter para minúsculas e remover acentos).
-   **FR-005**: O sistema DEVE ser resiliente a condições de corrida ao criar supermercados. Se duas chamadas simultâneas tentarem criar um supermercado com o mesmo nome, apenas um registro deve ser criado, e ambas as chamadas devem retornar o ID do mesmo registro único.

### Key Entities *(include if feature involves data)*

-   **produtos_oficiais**: Campo `nome_lower` para nome normalizado.
-   **produtos_aliases**: Campo `nome_lower` para nome normalizado.
-   **supermercado**: Campo `nome_lower` para nome normalizado.
-   **categoria**: Campo `nome_lower` para nome normalizado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

-   **SC-001**: Todas as novas inserções em `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` preenchem corretamente a coluna `nome_lower` com o valor normalizado.
-   **SC-002**: As consultas de busca por nome nos objetos mencionados anteriormente utilizam a coluna `nome_lower` para comparação.
-   **SC-003**: A função de matching de `produtos_aliases` com `produtos_oficiais` utiliza as colunas `nome_lower` para cálculo de similaridade.
-   **SC-004**: Redução de X% no tempo de execução de consultas de busca por nome (se possível medir).
