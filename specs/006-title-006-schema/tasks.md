# Tasks: Adequação ao Schema `nome_lower`

**Input**: Design documents from `/specs/006-title-006-schema/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), data-model.md

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Preparar o ambiente com as dependências e utilitários necessários.

- [x] T001 Instalar o pacote `unaccent` via npm para normalização de strings.
- [x] T002 [P] Criar o arquivo `src/utils.js` e implementar a função `normalizeName(name)` para converter strings para minúsculas e sem acentos.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

*Não há tarefas de base para esta feature, pois as mudanças são aplicadas diretamente nas funções existentes.*

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Normalização de Nomes na Inserção (Priority: P1) 🎯 MVP

**Goal**: Garantir que novos registros de `produtos_oficiais`, `supermercado`, `produtos_aliases` e `categoria` tenham a coluna `nome_lower` preenchida corretamente.

**Independent Test**: Inserir um registro em cada uma das tabelas afetadas e verificar se o campo `nome_lower` contém a versão normalizada do nome.

### Implementation for User Story 1

- [x] T003 [US1] Modificar a função `createProdutoOficial` em `src/repository.js` para incluir o campo `nome_lower` no `INSERT`, populado com o resultado de `normalizeName(produto.nome)`.
- [x] T004 [P] [US1] Modificar a função `createSupermercado` em `src/repository.js` para incluir `nome_lower` no `INSERT`.
- [x] T005 [P] [US1] Modificar a função `createProdutoAlias` em `src/repository.js` para incluir `nome_lower` no `INSERT`.
- [x] T006 [P] [US1] Modificar a função `createCategoria` (se existir) em `src/repository.js` para incluir `nome_lower` no `INSERT`.

### Tests for User Story 1

- [x] T007 [US1] Atualizar os testes para `createProdutoOficial` em `tests/repository.test.js` e `tests/integration/repository.integration.test.js` para validar o campo `nome_lower`.
- [x] T008 [P] [US1] Atualizar os testes para `createSupermercado` em `tests/repository.test.js` e `tests/integration/repository.integration.test.js` para validar o campo `nome_lower`.
- [x] T009 [P] [US1] Atualizar os testes para `createProdutoAlias` em `tests/repository.test.js`.
- [x] T010 [P] [US1] Atualizar os testes para `createCategoria` (se existir) em `tests/repository.test.js`.

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Busca Otimizada por Nome (Priority: P1)

**Goal**: Modificar as funções de busca para utilizarem a coluna `nome_lower` para comparações, melhorando a performance.

**Independent Test**: Buscar um registro por nome (usando uma string não normalizada) e verificar se o registro é encontrado, e se a consulta ao banco de dados utiliza a coluna `nome_lower` e retorna o resultado correto.

### Implementation for User Story 2

- [x] T011 [US2] Modificar a função `findProdutoOficialByNome` em `src/repository.js` para usar `WHERE nome_lower = $1` e passar o nome normalizado como parâmetro.
- [x] T012 [P] [US2] Modificar a função `findSupermercadoByNome` em `src/repository.js` para usar `WHERE nome_lower = $1`.
- [x] T013 [P] [US2] Modificar a função `findCategoriaByNome` (se existir) em `src/repository.js` para usar `WHERE nome_lower = $1`.

### Tests for User Story 2

- [x] T014 [US2] Atualizar os testes para `findProdutoOficialByNome` em `tests/repository.test.js`.
- [x] T015 [P] [US2] Atualizar os testes para `findSupermercadoByNome` em `tests/repository.test.js`.
- [x] T016 [P] [US2] Atualizar os testes para `findCategoriaByNome` (se existir) em `tests/repository.test.js`.

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Matching de Produtos Alias Otimizado (Priority: P2)

**Goal**: Melhorar a precisão do matching de similaridade de produtos.

**Independent Test**: Executar a função de matching entre um alias e um produto oficial e verificar se a comparação de similaridade utiliza as colunas `nome_lower`.

### Implementation for User Story 3

- [x] T017 [US3] Modificar a função `findMatchingProdutoOficial` em `src/repository.js` para usar a coluna `nome_lower` na função `similarity()`.

### Tests for User Story 3

- [x] T018 [US3] Atualizar os testes para `findMatchingProdutoOficial` em `tests/repository.test.js`.

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Melhorias que afetam múltiplas user stories.

- [x] T019 Revisar e refatorar todas as funções modificadas em `src/repository.js` para garantir clareza e consistência.
- [x] T020 Executar a suíte de testes completa (`npm test`) para garantir que nenhuma regressão foi introduzida.

---

## Dependencies & Execution Order

- **Setup (Phase 1)**: Deve ser concluída antes de todas as outras fases.
- **User Stories (Phase 3+)**: Podem ser iniciadas após a Fase 1. As user stories podem ser trabalhadas em paralelo.
  - As tarefas de teste para uma função devem ser executadas após a modificação da função.
