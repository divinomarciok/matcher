# Feature Specification: Resolução de IDs no Banco de Dados

**Feature Branch**: `003-id-resolution`
**Created**: 2025-11-13
**Status**: Draft
**Input**: User description: "Implementar a camada de acesso a dados (Repository) para buscar ou criar os registros necessários e obter seus IDs (chaves estrangeiras)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Resolver `supermercado_id` (Priority: P1)

Como desenvolvedor, eu quero que o `Repository` seja capaz de buscar um `supermercado_id` existente, **primeiro por nome e, se não encontrado, por nome e cidade**, ou criar um novo se ainda não encontrado, para que o `ProductProcessor` possa vincular produtos a supermercados corretamente.

**Why this priority**: O `supermercado_id` é um campo crítico para a persistência de preços e é a primeira interação com o banco de dados para resolver uma chave estrangeira. A priorização da busca apenas por nome simplifica o processo inicial de vinculação.

**Independent Test**: Pode ser testado chamando a função `findOrCreateSupermercado` com nomes de supermercado existentes (apenas nome, ou nome e cidade) e novos, verificando se o ID correto é retornado e se novos registros são criados.

**Acceptance Scenarios**:

1.  **Given** um `nome_estabelecimento` que já existe no banco de dados (sem `cidade` ou com `cidade` nula),
    **When** a função `findOrCreateSupermercado` é chamada,
    **Then** o `id` do supermercado existente deve ser retornado.
2.  **Given** um `nome_estabelecimento` que não existe sozinho, mas existe com uma `cidade` específica no banco de dados,
    **When** a função `findOrCreateSupermercado` é chamada,
    **Then** o `id` do supermercado existente com `nome_estabelecimento` e `cidade` deve ser retornado.
3.  **Given** um `nome_estabelecimento` e `cidade` que não existem no banco de dados,
    **When** a função `findOrCreateSupermercado` é chamada,
    **Then** um novo registro de supermercado deve ser criado e seu `id` deve ser retornado.
4.  **Given** um `nome_estabelecimento` existente e `cidade` nula,
    **When** a função `findOrCreateSupermercado` é chamada,
    **Then** o `id` do supermercado existente com cidade nula deve ser retornado.
5.  **Given** um `nome_estabelecimento` existente e `cidade` não nula, mas sem correspondência exata (nem por nome, nem por nome+cidade),
    **When** a função `findOrCreateSupermercado` é chamada,
    **Then** um novo registro de supermercado deve ser criado e seu `id` deve ser retornado.

---

### User Story 2 - Resolver `categoria_id` e `estado_conservacao_id` (Priority: P2)

Como desenvolvedor, eu quero que o `Repository` seja capaz de buscar `categoria_id` e `estado_conservacao_id` com base em seus nomes, para que o `ProductProcessor` possa vincular produtos a categorias e estados de conservação existentes.

**Why this priority**: Estes IDs são importantes para a categorização e filtragem de produtos, e são necessários para a persistência completa dos dados.

**Independent Test**: Pode ser testado chamando as funções `findCategoriaId` e `findEstadoConservacaoId` com nomes existentes e não existentes, verificando se o ID correto é retornado ou `null` se não encontrado.

**Acceptance Scenarios**:

1.  **Given** um `nome_categoria` que existe no banco de dados,
    **When** a função `findCategoriaId` é chamada,
    **Then** o `id` da categoria existente deve ser retornado.
2.  **Given** um `nome_categoria` que não existe no banco de dados,
    **When** a função `findCategoriaId` é chamada,
    **Then** `null` deve ser retornado.
3.  **Given** um `nome_estado` que existe no banco de dados,
    **When** a função `findEstadoConservacaoId` é chamada,
    **Then** o `id` do estado de conservação existente deve ser retornado.
4.  **Given** um `nome_estado` que não existe no banco de dados,
    **When** a função `findEstadoConservacaoId` é chamada,
    **Then** `null` deve ser retornado.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE ter um módulo `Repository` para abstrair o acesso ao banco de dados.
- **FR-002**: O `Repository` DEVE ter uma função `findOrCreateSupermercado(nome, cidade)` que:
    1.  Primeiro, tenta buscar um supermercado por `nome` (case-insensitive e `f_unaccent`).
    2.  Se não encontrado, tenta buscar por `nome` e `cidade` (case-insensitive e `f_unaccent`).
    3.  Se ainda não encontrado, insere um novo registro com `nome` e `cidade` fornecidos.
- **FR-003**: Se o supermercado não for encontrado após as duas tentativas de busca, a função `findOrCreateSupermercado` DEVE inserir um novo registro e retornar o ID gerado.
- **FR-004**: A busca por supermercado DEVE ser case-insensitive e usar `f_unaccent` para normalização de caracteres.
- **FR-005**: O `Repository` DEVE ter uma função `findCategoriaId(nomeCategoria)` que busca o ID de uma categoria por nome.
- **FR-006**: A busca por categoria DEVE ser case-insensitive e usar `f_unaccent`.
- **FR-007**: O `Repository` DEVE ter uma função `findEstadoConservacaoId(nomeEstado)` que busca o ID de um estado de conservação por nome.
- **FR-008**: O `ProductProcessor` DEVE chamar as funções do `Repository` para resolver os IDs necessários.

### Key Entities *(include if feature involves data)*

- **Supermercado**: Entidade que representa um estabelecimento comercial.
- **Categoria**: Entidade que representa a categoria de um produto.
- **EstadoConservacao**: Entidade que representa o estado de conservação de um produto.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das chamadas a `findOrCreateSupermercado` retornam um ID válido (existente ou recém-criado).
- **SC-002**: A criação de um novo supermercado via `findOrCreateSupermercado` deve ocorrer em menos de 50ms.
- **SC-003**: 100% das chamadas a `findCategoriaId` e `findEstadoConservacaoId` retornam o ID correto ou `null` conforme a existência no banco.
- **SC-004**: A busca por IDs (`findCategoriaId`, `findEstadoConservacaoId`) deve ocorrer em menos de 20ms.