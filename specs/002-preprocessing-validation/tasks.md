# Tasks for Feature: Pré-processamento e Validação

**Feature Branch**: `002-preprocessing-validation`
**Plan**: `plan.md`
**Spec**: `spec.md`

## Implementation Strategy
A implementação seguirá uma abordagem incremental, focada em entregar valor por User Story.
1.  **MVP (User Story 1)**: Foco na validação de campos críticos.
2.  **Funcionalidade Adicional (User Story 2)**: Normalização e derivação de dados.

## Phase 1: Project Setup
*Nenhuma tarefa de setup adicional é necessária para esta feature, pois o projeto já foi configurado na feature anterior.*

## Phase 2: User Story 1 - Validar Campos Críticos
*Objetivo: Implementar a validação de campos essenciais e integrar ao ProductProcessor.*

- [X] T001 [US1] Criar o módulo `src/preprocessor.js`.
- [X] T002 [US1] Implementar a função `validateInput(jsonData)` em `src/preprocessor.js`.
    - Deve verificar a presença de `nome_produto` e `nome_estabelecimento`.
    - Deve retornar um objeto `{ shouldProcess: boolean, shouldSavePrice: boolean }`.
- [X] T003 [US1] Modificar `src/product-processor.js` para importar o `Preprocessor`.
- [X] T004 [US1] No `ProductProcessor.process`, chamar `Preprocessor.validateInput`.
- [X] T005 [US1] Se `validateInput` retornar `shouldProcess: false`, o `ProductProcessor` deve logar o descarte da mensagem e retornar, sem chamar `channel.ack` ou `channel.nack`.
- [X] T006 [US1] Criar `tests/preprocessor.test.js`.
- [X] T007 [US1] Adicionar testes unitários para `validateInput` em `tests/preprocessor.test.js` cobrindo cenários de campos presentes, ausentes e nulos.

## Phase 3: User Story 2 - Normalizar e Derivar Dados
*Objetivo: Implementar a lógica de normalização e derivação de dados.*

- [X] T008 [US2] Implementar a função `normalizeAndDerive(jsonData)` em `src/preprocessor.js`.
    - Deve derivar `tamanho_derivado` a partir de `quantidade` e `unidade`.
    - Deve converter `descricao` nula para `''`.
- [X] T009 [US2] No `ProductProcessor.process`, após a validação, chamar `Preprocessor.normalizeAndDerive` para obter os dados limpos.
- [X] T010 [US2] Implementar a função `parseDates(jsonData)` em `src/preprocessor.js` para converter `data_inicio` e `data_fim` para objetos `Date` ou `null`.
- [X] T011 [US2] No `ProductProcessor.process`, após a normalização, chamar `Preprocessor.parseDates` para obter as datas.
- [X] T012 [US2] Adicionar testes unitários para `normalizeAndDerive` em `tests/preprocessor.test.js` cobrindo diferentes combinações de `quantidade`, `unidade` e `descricao`.
- [X] T013 [US2] Adicionar testes unitários para `parseDates` em `tests/preprocessor.test.js` cobrindo datas válidas, nulas, ausentes e mal formatadas.

## Phase 4: Polish & Cross-Cutting Concerns
*Tarefas para garantir a qualidade e a manutenibilidade do código.*

- [X] T014 Adicionar comentários JSDoc às novas funções e métodos no `Preprocessor`.
- [ ] T015 Atualizar o `README.md` com informações sobre a nova funcionalidade de pré-processamento.

## Dependencies
- A **Phase 3 (US2)** depende da conclusão da **Phase 2 (US1)**.

## Parallel Execution
- Dentro da **Phase 2**, as tarefas T001 e T006 podem ser feitas em paralelo.
- Dentro da **Phase 3**, as tarefas T008 e T010 podem ser feitas em paralelo.
