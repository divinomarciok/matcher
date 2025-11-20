# Tasks for 004-Product-Alias-Match

**Feature**: 004-Product-Alias-Match | **Branch**: `004-product-alias-match` | **Date**: 2025-11-13
**Spec**: /home/divinopc/testes/projects/matcher_aliases/matcher/specs/004-product-alias-match/spec.md
**Plan**: /home/divinopc/testes/projects/matcher_aliases/matcher/specs/004-product-alias-match/plan.md

## Summary

Este documento detalha as tarefas necessárias para implementar a fase de "Match, Vinculação e Persistência do Produto" do MVP do Matcher. O foco principal é priorizar a identificação e vinculação com um `produto_oficial` existente o mais cedo possível no fluxo, para facilitar a agregação e comparação de preços. Caso um `produto_oficial` não seja diretamente identificado, o sistema buscará ou criará um `produto_alias`. O registro de preço será vinculado ao ID mais específico disponível (oficial ou alias).

## Dependencies

The implementation of this feature depends on the successful completion and verification of the following prior features:
*   `001-queue-consumer-orchestration`: For consuming messages from the queue.
*   `002-preprocessing-validation`: For validating, normalizing, and deriving data from the input JSON.
*   `003-id-resolution`: For resolving foreign key IDs (supermercado, categoria, estado_conservacao).

## Task Breakdown

### Phase 1: Setup & Environment

*   - [x] T001 Confirm `pg_trgm` extension is enabled in the PostgreSQL database. (Already confirmed in research.md)

### Phase 2: Foundational Repository Functions

This phase focuses on implementing the core database interaction functions required for product matching and persistence.

*   - [x] T002 [P] Implement `findOfficialProduct` function in `src/repository.js` to search `produtos_oficiais` by name (exact and high similarity) and size.
*   - [x] T003 [P] Create unit tests for `findOfficialProduct` in `tests/repository.test.js` covering exact match, similarity match, and no match scenarios.
*   - [x] T004 [P] Implement `findProductAlias` function in `src/repository.js` to search `produtos_aliases` by name, size, and description.
*   - [x] T005 [P] Create unit tests for `findProductAlias` in `tests/repository.test.js` covering match (with/without official link) and no match scenarios.
*   - [x] T006 [P] Implement `createProductAlias` function in `src/repository.js` to insert new `produtos_aliases` records.
*   - [x] T007 [P] Create unit tests for `createProductAlias` in `tests/repository.test.js` covering successful insertion.
*   - [x] T008 [P] Implement `savePrice` function in `src/repository.js` to insert records into the `precos` table.
*   - [x] T009 [P] Create unit tests for `savePrice` in `tests/repository.test.js` covering successful insertion with various ID combinations (official only, alias only, both).

### Phase 3: US1 - Busca Prioritária por `produtos_oficiais` (P1)

**Goal**: Integrate the primary official product lookup into the processing flow.
**Independent Test Criteria**: When a message with a product matching an official product (by name/size) is processed, the `produto_oficial_id_para_preco` variable should be correctly set.

*   - [x] T010 [US1] Integrate `repository.findOfficialProduct` into `ProductProcessor.process` in `src/product-processor.js` to perform the initial search.
*   - [x] T011 [US1] Update `tests/product-processor.test.js` to include a test case where `produto_oficial` is found directly, and `produto_oficial_id_para_preco` is correctly set.

### Phase 4: US2 - Processamento Condicional de `produtos_aliases` (P1)

**Goal**: Handle cases where no official product is found directly by searching for or creating a product alias.
**Independent Test Criteria**: When no official product is found directly, the system should correctly identify an existing `produto_alias` or create a new one, setting `produto_alias_id_para_preco` and potentially `produto_oficial_id_para_preco`.

*   - [x] T012 [US2] Integrate `repository.findProductAlias` and `repository.createProductAlias` into `ProductProcessor.process` in `src/product-processor.js` for conditional alias processing.
*   - [x] T013 [US2] Update `tests/product-processor.test.js` to include test cases for:
    *   No `produto_oficial` found, existing `produto_alias` found (with/without `produto_id_oficial`).
    *   No `produto_oficial` found, no `produto_alias` found (new alias created).

### Phase 5: US3 - Salvar Preço (Condicional) (P1)

**Goal**: Persist the price information using the resolved product IDs.
**Independent Test Criteria**: When a valid product JSON with a price is processed, a record should be inserted into the `precos` table with the correct `produto_alias_id` and/or `produto_oficial_id`.

*   - [x] T014 [US3] Integrate `repository.savePrice` into `ProductProcessor.process` in `src/product-processor.js`.
*   - [x] T015 [US3] Implement validation in `ProductProcessor.process` to ensure at least one of `produto_alias_id_para_preco` or `produto_oficial_id_para_preco` is not `NULL` before saving the price.
*   - [x] T016 [US3] Update `tests/product-processor.test.js` to include test cases for:
    *   Price saved successfully (official only, alias only, both).
    *   Price not saved if `preco` is `NULL`.
    *   Error logged if both `produto_alias_id_para_preco` and `produto_oficial_id_para_preco` are `NULL` when attempting to save price.

### Phase 6: US4 - Geração e Persistência de Sugestões de Vinculação (Condicional) (P2)

**Goal**: Generate suggestions for linking aliases to official products when an automatic link is not established, and persist these suggestions.
**Independent Test Criteria**: When a `produto_alias` is processed without a direct link to a `produto_oficial`, and `produto_alias_id_para_preco` is not `NULL`, suggestions should be generated and *persisted* in `sugestoes_vinculo_produto`.

*   - [x] T017 [US4] Implement `generateLinkingSuggestions` function in `src/repository.js` to find candidate `produtos_oficiais` based on category and name similarity.
*   - [x] T018 [US4] Create unit tests for `generateLinkingSuggestions` in `tests/repository.test.js` covering scenarios with candidates and no candidates.
*   - [x] T019 [US4] Integrate `repository.generateLinkingSuggestions` into `ProductProcessor.process` in `src/product-processor.js` to be called conditionally.
*   - [x] T020 [US4] Update `tests/product-processor.test.js` to include test cases for suggestion generation when `produto_oficial_id_para_preco` is `NULL` and `produto_alias_id_para_preco` is not `NULL`.
*   - [x] T021 [US4] Implement `saveLinkingSuggestion` function in `src/repository.js` to persist generated linking suggestions.
*   - [x] T022 [US4] Create unit tests for `saveLinkingSuggestion` in `tests/repository.test.js`.
*   - [x] T023 [US4] Integrate `repository.saveLinkingSuggestion` into `ProductProcessor.process` in `src/product-processor.js` to persist the generated suggestions.
*   - [x] T024 [US4] Update `tests/product-processor.test.js` to include test cases for `saveLinkingSuggestion` being called when suggestions are generated.

### Phase 7: Polish & Cross-Cutting Concerns

*   - [x] T025 Review and refine error handling and logging across `ProductProcessor` and `Repository`.
*   - [x] T026 Conduct performance testing to ensure the feature meets the defined latency (50-150ms/msg) and memory (<500MB) goals under the expected load (400 msg/min).
*   - [x] T027 Update `quickstart.md` with any new setup or testing instructions.

## Implementation Strategy

The implementation will follow an incremental approach, starting with foundational repository functions and then integrating them into the `ProductProcessor` for each user story. Unit and integration tests will be developed alongside the implementation to ensure correctness and maintainability. The MVP scope will focus on successfully processing messages through Phase 5 (Salvar Preço), with Phase 6 (Geração de Sugestões) being a subsequent priority.

## Parallel Execution Opportunities

*   **Phase 2 (Foundational Repository Functions):** Tasks T002-T009 can be implemented and tested in parallel as they are independent functions within the `Repository`.
*   **Phase 3, 4, 5, 6:** While the integration into `ProductProcessor` is sequential, the underlying repository functions (T002-T009, T017-T018) can be developed in parallel.

## Independent Test Criteria per User Story

*   **US1 (Busca Prioritária por `produtos_oficiais`):** When a message with a product matching an official product (by name/size) is processed, the `produto_oficial_id_para_preco` variable in `ProductProcessor` should be correctly set.
*   **US2 (Processamento Condicional de `produtos_aliases`):** When no official product is found directly, the system should correctly identify an existing `produto_alias` or create a new one, setting `produto_alias_id_para_preco` and potentially `produto_oficial_id_para_preco`.
*   **US3 (Salvar Preço (Condicional)):** When a valid product JSON with a price is processed, a record should be inserted into the `precos` table with the correct `produto_alias_id` and/or `produto_oficial_id`.
*   **US4 (Geração de Sugestões de Vinculação (Condicional)):** When a `produto_alias` is processed without a direct link to a `produto_oficial`, and `produto_alias_id_para_preco` is not `NULL`, suggestions should be generated and stored in `sugestoes_vinculo_produto`.
