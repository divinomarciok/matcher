# Tasks for Feature: Resolução de IDs no Banco de Dados

**Feature Branch**: `003-id-resolution`
**Plan**: `plan.md`
**Spec**: `spec.md`

## Implementation Strategy
A implementação seguirá uma abordagem incremental, focada em entregar valor por User Story.
1.  **MVP (User Story 1)**: Foco na resolução do `supermercado_id`.
2.  **Funcionalidade Adicional (User Story 2)**: Resolução de `categoria_id` e `estado_conservacao_id`.

## Phase 1: Project Setup
*Nenhuma tarefa de setup adicional é necessária para esta feature, além da instalação da biblioteca `pg`.*

- [X] T001 Instalar a dependência `pg`: `npm install pg`.

## Phase 2: User Story 1 - Resolver `supermercado_id`
*Objetivo: Implementar a lógica para buscar ou criar supermercados no banco de dados.*

- [X] T002 [US1] Criar o módulo `src/db.js` para gerenciar a conexão com o PostgreSQL (pool de conexões).
    - Deve exportar um pool de conexões.
    - Deve ter uma função para fechar o pool.
- [X] T003 [US1] Criar o módulo `src/repository.js`.
- [X] T004 [US1] Implementar a função `findOrCreateSupermercado(nome, cidade)` em `src/repository.js`.
    - Deve buscar por nome e cidade (com `f_unaccent` e `LOWER`).
    - Se não encontrar, deve inserir e retornar o ID.
    - Deve ser transacional.
- [X] T005 [US1] Modificar `src/product-processor.js` para importar o `Repository`.
- [X] T006 [US1] No `ProductProcessor.process`, chamar `Repository.findOrCreateSupermercado` para obter o `supermercado_id`.
- [X] T007 [US1] Criar `tests/repository.test.js`.
- [X] T008 [US1] Adicionar testes unitários para `findOrCreateSupermercado` em `tests/repository.test.js`, mockando a conexão com o DB.
- [X] T009 [US1] Adicionar testes de integração para `findOrCreateSupermercado` em `tests/repository.test.js` (usando um DB de teste real).

## Phase 3: User Story 2 - Resolver `categoria_id` e `estado_conservacao_id`
*Objetivo: Implementar a lógica para buscar IDs de categoria e estado de conservação.*

- [X] T010 [US2] Implementar a função `findCategoriaId(nomeCategoria)` em `src/repository.js`.
    - Deve buscar por nome (com `f_unaccent` e `LOWER`).
    - Retornar ID ou `null`.
- [X] T011 [US2] Implementar a função `findEstadoConservacaoId(nomeEstado)` em `src/repository.js`.
    - Deve buscar por nome.
    - Retornar ID ou `null`.
- [X] T012 [US2] No `ProductProcessor.process`, chamar `Repository.findCategoriaId` e `Repository.findEstadoConservacaoId` para obter os IDs.
- [X] T013 [US2] Adicionar testes unitários para `findCategoriaId` e `findEstadoConservacaoId` em `tests/repository.test.js`, mockando a conexão com o DB.
- [X] T014 [US2] Adicionar testes de integração para `findCategoriaId` e `findEstadoConservacaoId` em `tests/repository.test.js` (usando um DB de teste real).

## Phase 4: Polish & Cross-Cutting Concerns
*Tarefas para garantir a qualidade e a manutenibilidade do código.*

- [X] T015 Adicionar comentários JSDoc às novas funções e métodos no `Repository` e `db.js`.
- [X] T016 Atualizar o `README.md` com informações sobre a nova funcionalidade de resolução de IDs e configuração do PostgreSQL.

## Dependencies
- A **Phase 3 (US2)** depende da conclusão da **Phase 2 (US1)**.

## Parallel Execution
- Dentro da **Phase 2**, as tarefas T002 e T003 podem ser feitas em paralelo.
- Dentro da **Phase 3**, as tarefas T010 e T011 podem ser feitas em paralelo.
