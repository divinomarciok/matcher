---

description: "Task list for feature: Gerenciamento de Supermercados Oficiais e Aliases"
---

# Tasks: Gerenciamento de Supermercados Oficiais e Aliases

**Input**: Design documents from `/specs/007-supermarket-alias-flow/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), data-model.md, contracts/internal-api.md, quickstart.md

**Tests**: A feature specification detalha a necessidade de testes unitários e cenários de teste, portanto, as tarefas de teste serão incluídas.

**Organization**: As tarefas são agrupadas por história do usuário para permitir a implementação e o teste independentes de cada história.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode ser executado em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: A qual história de usuário esta tarefa pertence (e.g., US1, US2, US3)
- Inclui caminhos de arquivo exatos nas descrições

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root
- Paths abaixo assumem projeto único - ajustado com base na estrutura de plan.md

## Phase 1: Setup (Infraestrutura Compartilhada)

**Propósito**: Garantir que o ambiente de banco de dados esteja pronto para as alterações da feature.

- [X] T001 Verificar e/ou atualizar o schema.sql para incluir as colunas `supermercado_id` e `supermercado_alias_id` na tabela `precos` e a coluna `supermercado_id` na tabela `supermercado_aliases` (se ainda não existirem), em `schema.sql`.
- [X] T002 Garantir que todas as dependências do projeto estejam instaladas e atualizadas, executando `npm install`.

## Phase 2: Foundational (Pré-requisitos Bloqueadores)

**Propósito**: Implementar utilitários básicos que são pré-requisitos para a lógica principal da história do usuário.

**⚠️ CRÍTICO**: Nenhum trabalho de história de usuário pode começar antes que esta fase seja concluída.

- [X] T003 [P] Implementar ou refatorar a função de normalização de nomes, se necessário, em `src/utils/nameNormalizer.js` (ou garantir que a função existente em `src/repository.js` seja robusta).

## Phase 3: User Story 1 - Busca e Criação de Referências de Supermercado (Priority: P1) 🎯 MVP

**Objetivo**: Adaptar o fluxo de identificação e criação de supermercados para utilizar a nova coluna `supermercado_alias_id` na tabela `precos`, garantindo que os preços sejam registrados corretamente, seja para um supermercado oficial ou para um alias recém-criado.

**Teste Independente**: Pode ser testado chamando a função `getOrCreateSupermercadoReferences` com diferentes nomes de estabelecimentos (existente oficial, existente alias vinculado, existente alias não vinculado, novo nome) e verificando o objeto de retorno. Testes de integração para o `product-processor` que envolvam o `savePrice` também são cruciais.

### Testes para História de Usuário 1 ⚠️

> **NOTA: Escreva estes testes PRIMEIRO, garanta que eles FALHEM antes da implementação**

- [X] T004 [P] [US1] Escrever testes unitários para a função `getOrCreateSupermercadoReferences` (incluindo busca, criação de alias, tratamento de concorrência e edge cases) em `tests/repository.test.js`.
- [X] T005 [P] [US1] Escrever testes unitários para a função `savePrice` (verificando o preenchimento de `supermercado_id` e `supermercado_alias_id`) em `tests/repository.test.js`.
- [X] T006 [P] [US1] Escrever testes de integração para o fluxo completo do `product-processor` usando `getOrCreateSupermercadoReferences` e `savePrice` em `tests/integration/repository.integration.test.js` ou `tests/product-processor.test.js`.

### Implementação para História de Usuário 1

- [X] T007 [US1] Renomear a função `findOrCreateSupermercado` para `getOrCreateSupermercadoReferences` em `src/repository.js`.
- [X] T008 [US1] Implementar a lógica de busca (oficial > alias) e criação de alias em `getOrCreateSupermercadoReferences` em `src/repository.js`.
- [X] T009 [US1] Adicionar tratamento de condições de corrida (`err.code === '23505'`) na criação de aliases em `getOrCreateSupermercadoReferences` em `src/repository.js`.
- [X] T010 [US1] Modificar a assinatura e a implementação da função `savePrice` para aceitar `supermercadoId` e `supermercadoAliasId` em `src/repository.js`.
- [X] T011 [US1] Atualizar as chamadas para `Repository.getOrCreateSupermercadoReferences` e `Repository.savePrice` em `src/product-processor.js`.
- [X] T012 [US1] Adicionar validação e tratamento de erros para os novos parâmetros e lógica em `src/repository.js` e `src/product-processor.js`.
- [X] T013 [US1] Adicionar logging para as operações de busca/criação de supermercados e aliases.

**Checkpoint**: Neste ponto, a História de Usuário 1 deve estar totalmente funcional e testável de forma independente.

## Phase N: Polish & Cross-Cutting Concerns

**Propósito**: Melhorias que afetam múltiplas histórias de usuário e a qualidade geral do código.

- [X] T014 [P] Atualizar a documentação relevante (e.g., README.md, documentação de código) em `docs/`.
- [X] T015 Revisar e refatorar o código para garantir clareza, simplicidade e aderência aos padrões do projeto.
- [X] T016 Rodar os cenários de validação descritos em `quickstart.md` para garantir o funcionamento da feature.

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências - pode começar imediatamente.
- **Foundational (Phase 2)**: Depende da conclusão da Fase de Setup - BLOQUEIA todas as histórias de usuário.
- **Histórias de Usuário (Fase 3+)**: Todas dependem da conclusão da fase Foundational.
  - As histórias de usuário podem então prosseguir em paralelo (se houver equipe).
  - Ou sequencialmente na ordem de prioridade (P1 → P2 → P3).
- **Polimento (Fase Final)**: Depende de todas as histórias de usuário desejadas estarem completas.

### User Story Dependencies

- **User Story 1 (P1)**: Pode começar após Foundational (Fase 2) - Sem dependências de outras histórias.

### Dentro de Cada História de Usuário

- Os testes (se incluídos) DEVEM ser escritos e FALHAR antes da implementação.
- Core implementation antes da integração.
- A história completa antes de passar para a próxima prioridade.

### Oportunidades Paralelas

- Todas as tarefas da Fase 1 e 2 marcadas com [P] podem ser executadas em paralelo.
- Uma vez que a fase Foundational seja concluída, a User Story 1 pode começar.
- As tarefas de teste para uma história de usuário marcadas com [P] podem ser executadas em paralelo.
- As tarefas de modificação de arquivo diferentes podem ser executadas em paralelo.

## Implementation Strategy

### MVP Primeiro (Apenas História de Usuário 1)

1.  Completar Fase 1: Setup
2.  Completar Fase 2: Foundational (CRÍTICO - bloqueia todas as histórias)
3.  Completar Fase 3: História de Usuário 1
4.  **PARAR e VALIDAR**: Testar a História de Usuário 1 de forma independente.
5.  Implantar/demonstrar se estiver pronto.

### Entrega Incremental

1.  Completar Setup + Foundational → Fundação pronta
2.  Adicionar História de Usuário 1 → Testar de forma independente → Implantar/Demonstrar (MVP!)

## Notas

-   Tarefas [P] = arquivos diferentes, sem dependências.
-   O rótulo [Story] mapeia a tarefa para uma história de usuário específica para rastreabilidade.
-   Cada história de usuário deve ser completável e testável de forma independente.
-   Verifique se os testes falham antes de implementar.
-   Faça commit após cada tarefa ou grupo lógico.
-   Pare em qualquer ponto de verificação para validar a história de forma independente.
-   Evite: tarefas vagas, conflitos no mesmo arquivo, dependências entre histórias que quebrem a independência.
