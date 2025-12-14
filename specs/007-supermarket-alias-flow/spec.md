# Feature Specification: Gerenciamento de Supermercados Oficiais e Aliases

**Feature Branch**: `007-supermarket-alias-flow`  
**Created**: 2025-12-13  
**Status**: Draft  
**Input**: User description: "Objetivo: Adaptar o fluxo de identificação e criação de supermercados para utilizar a nova coluna `supermercado_alias_id` na tabela `precos`, garantindo que os preços sejam registrados corretamente, seja para um supermercado oficial ou para um alias recém-criado. Subtarefas: 1. Modificar a função `findOrCreateSupermercado` em `src/repository.js`: * Renomear: A função `findOrCreateSupermercado` será renomeada para `getOrCreateSupermercadoReferences`. * Parâmetros: A função receberá `nome` (do supermercado/alias), e parâmetros opcionais como `cidade`, `bairro`, `cep`, `redeId`. Para a lógica de busca, apenas o `nome` normalizado será utilizado. Os demais parâmetros serão ignorados, pois a criação de supermercados oficiais e o uso desses detalhes são para um processo manual separado. * Lógica de Busca (Ordem Prioritária - Somente por Nome Normalizado): 1. Buscar em `supermercado` (oficial): * Normalizar o `nome`. * Executar uma consulta na tabela `supermercado` utilizando apenas `nome_lower`. * Se encontrado, registrar seu `id` como `supermercadoId`. 2. Buscar em `supermercado_aliases`: * Normalizar o `nome`. * Executar uma consulta na tabela `supermercado_aliases` utilizando apenas `nome_lower`. * Se encontrado, registrar seu `id` como `supermercadoAliasId` e seu `supermercado_id` associado (se não for `NULL`) como `supermercadoId`. Note que se o alias encontrado já estiver vinculado a um supermercado oficial, `supermercadoId` será preenchido aqui. * Lógica de Criação (Se não encontrado em ambos): * Transação: Encapsular as operações de criação em uma transação de banco de dados para garantir atomicidade. * Criar `supermercado_aliases` APENAS: * Se um supermercado (oficial ou alias vinculado) não for identificado, o fluxo criará um novo registro na tabela `supermercado_aliases` usando o `nome` fornecido (como alias) e com `supermercado_id` definido como `NULL`. * Obter o `id` deste `supermercado_aliases` recém-criado como `supermercadoAliasId`. * Tratamento de Concorrência: Manter a lógica existente de tratamento de condições de corrida (`err.code === '23505'`) para garantir que, se outro processo criar o alias simultaneamente, a função consiga recuperar os IDs existentes. * Retorno da Função: Retornar um objeto `{ supermercadoId: INT | NULL, supermercadoAliasId: INT }`. * `supermercadoId`: O ID do supermercado oficial (`supermercado.id`) se encontrado ou vinculado via alias. Será `NULL` se apenas um alias sem vínculo foi criado/encontrado. * `supermercadoAliasId`: O ID do alias (`supermercado_aliases.id`) encontrado ou criado. Este sempre terá um valor. * Logging: Atualizar as mensagens de log. 2. Atualizar chamadas em `src/product-processor.js`: * Modificar a chamada de `Repository.findOrCreateSupermercado` para `Repository.getOrCreateSupermercadoReferences`. * Tratamento de retorno: A função agora receberá um objeto `{ supermercadoId, supermercadoAliasId }`. * Lógica de `savePrice`: Ao chamar `Repository.savePrice`, passará `supermercadoId` e `supermercadoAliasId` para a função `savePrice`. * Parâmetros da Chamada: A chamada passará `normalizedData.nome_estabelecimento` (e `normalizedData.cidade`, etc. se disponíveis no `normalizedData`) para a função `getOrCreateSupermercadoReferences`. 3. Modificar a função `savePrice` em `src/repository.js`: * Parâmetros: A função `savePrice` receberá `valor`, `supermercadoId`, `supermercadoAliasId`, `dataInicioVigencia`, `dataFimVigencia`, `produtoAliasId`, `produtoOficialId`. * Lógica de Inserção: A query `INSERT` em `precos` será modificada para utilizar o `supermercado_id` (se não for `NULL`) E o `supermercado_alias_id`. * Prioridade: * Se `supermercadoId` (o ID do supermercado oficial) for válido (não `NULL`), use-o para preencher `precos.supermercado_id`. * Se `supermercadoId` for `NULL`, `precos.supermercado_id` também deverá ser `NULL` na inserção. Verificar se a coluna `precos.supermercado_id` pode ser `NULL` no seu schema atual. (Pelo schema fornecido, `supermercado_id INT REFERENCES supermercado(id) ON DELETE CASCADE` implica que `supermercado_id` **não pode ser NULL** por padrão. Isso significa que *esta coluna também precisa ser tornada NULLable* para este plano funcionar, caso `supermercadoId` seja `NULL` em `getOrCreateSupermercadoReferences`). * Sempre use `supermercadoAliasId` para preencher `precos.supermercado_alias_id`. 4. Adicionar Testes Unitários/Integração (Recomendado): * Atualizar ou criar testes para `getOrCreateSupermercadoReferences` e `savePrice` em `tests/repository.test.js` ou `tests/integration/repository.integration.test.js`. * Testar cenários: * Supermercado oficial existe (retorna `supermercadoId`, `supermercadoAliasId` do alias vinculado). * Alias existe, vinculado a oficial (retorna `supermercadoId`, `supermercadoAliasId`). * Alias existe, `supermercado_id` é `NULL` (retorna `NULL` para `supermercadoId`, `supermercadoAliasId` do alias). * Novo alias criado (retorna `NULL` para `supermercadoId`, `supermercadoAliasId` do novo alias). * Condições de corrida para alias. * Testar `savePrice` com diferentes combinações de `supermercadoId` e `supermercadoAliasId`. * Testar comportamento quando `precos.supermercado_id` recebe `NULL` (se for tornado nullable)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Busca e Criação de Referências de Supermercado (Priority: P1)

Como o sistema de processamento de produtos, ao receber um nome de estabelecimento, quero que ele primeiro procure por um supermercado oficial correspondente, depois por um alias de supermercado existente, e se nenhum for encontrado, crie um novo alias de supermercado. O objetivo é sempre obter referências válidas (ID do supermercado oficial e/ou ID do alias) para associar a um preço.

**Why this priority**: É a base do novo fluxo de identificação e vinculação de supermercados, garantindo que todos os preços sejam registrados com a referência correta, seja oficial ou alias.

**Independent Test**: Pode ser testado chamando a função `getOrCreateSupermercadoReferences` com diferentes nomes de estabelecimentos (existente oficial, existente alias vinculado, existente alias não vinculado, novo nome) e verificando o objeto de retorno.

**Acceptance Scenarios**:

1.  **Given** um nome de estabelecimento que corresponde a um supermercado oficial existente, **When** `getOrCreateSupermercadoReferences` é chamado, **Then** ele retorna `{ supermercadoId: <ID_OFICIAL>, supermercadoAliasId: NULL }`.
2.  **Given** um nome de estabelecimento que corresponde a um alias existente vinculado a um supermercado oficial, **When** `getOrCreateSupermercadoReferences` é chamado, **Then** ele retorna `{ supermercadoId: <ID_OFICIAL_DO_ALIAS>, supermercadoAliasId: <ID_ALIAS> }`.
3.  **Given** um nome de estabelecimento que corresponde a um alias existente não vinculado a um supermercado oficial, **When** `getOrCreateSupermercadoReferences` é chamado, **Then** ele retorna `{ supermercadoId: NULL, supermercadoAliasId: <ID_ALIAS> }`.
4.  **Given** um nome de estabelecimento novo que não corresponde a nenhum supermercado oficial ou alias, **When** `getOrCreateSupermercadoReferences` é chamado, **Then** um novo alias é criado na tabela `supermercado_aliases` com `supermercado_id = NULL`, e a função retorna `{ supermercadoId: NULL, supermercadoAliasId: <NOVO_ID_ALIAS> }`.
5.  **Given** duas chamadas simultâneas (concorrentes) para um nome de estabelecimento novo, **When** `getOrCreateSupermercadoReferences` é chamado, **Then** apenas um novo alias é criado, e ambas as chamadas eventualmente retornam o mesmo `{ supermercadoId: NULL, supermercadoAliasId: <ID_UNICO_ALIAS> }` após a resolução do conflito.

### Edge Cases

-   O que acontece quando o `nome` do estabelecimento está vazio ou é `NULL`?
-   Como lidar com nomes de estabelecimentos que são muito curtos ou genéricos? (Assumindo que `normalizeName` já trata isso, e a busca é por nome completo).
-   O que acontece se um alias for criado, mas o `supermercado_id` associado (na tabela `supermercado_aliases`) ainda for `NULL`?

## Requirements *(mandatory)*

### Functional Requirements

-   **FR-001**: O sistema DEVE renomear a função `findOrCreateSupermercado` em `src/repository.js` para `getOrCreateSupermercadoReferences`.
-   **FR-002**: A função `getOrCreateSupermercadoReferences` DEVE buscar referências de supermercado (oficial ou alias) utilizando `nome_lower` como critério principal.
-   **FR-003**: A função `getOrCreateSupermercadoReferences` DEVE priorizar a busca por supermercados oficiais antes de buscar por aliases.
-   **FR-004**: Se nenhuma referência for encontrada, a função `getOrCreateSupermercadoReferences` DEVE criar um novo registro APENAS na tabela `supermercado_aliases` com `supermercado_id` como `NULL`.
-   **FR-005**: A função `getOrCreateSupermercadoReferences` DEVE retornar um objeto contendo `{ supermercadoId: INT | NULL, supermercadoAliasId: INT }`.
-   **FR-006**: A lógica de tratamento de condições de corrida (`err.code === '23505'`) DEVE ser refatorada para que, em caso de violação de chave única durante a criação de um alias, a transação atual seja revertida (`ROLLBACK`) e a função `getOrCreateSupermercadoReferences` retente a busca/criação do alias em uma nova tentativa, garantindo que o alias concorrentemente criado seja encontrado.
-   **FR-007**: O `src/product-processor.js` DEVE ser atualizado para chamar `Repository.getOrCreateSupermercadoReferences` e tratar o objeto de retorno.
-   **FR-008**: A função `Repository.savePrice` DEVE ser modificada para aceitar e utilizar `supermercadoId` e `supermercadoAliasId` para preencher as respectivas colunas na tabela `precos`.
-   **FR-009**: A coluna `precos.supermercado_id` DEVE ser `NULL`able para permitir o registro de preços para aliases ainda não vinculados. (Este requisito já está atendido no schema atual).
-   **FR-010**: A função `savePrice` DEVE preencher `precos.supermercado_id` com o valor de `supermercadoId` (se não for `NULL`) e `precos.supermercado_alias_id` com `supermercadoAliasId`.

### Key Entities *(include if feature involves data)*

-   **supermercado**: Entidade principal para supermercados oficiais.
-   **supermercado_aliases**: Entidade para apelidos de supermercados, que podem ou não estar vinculados a um oficial.
-   **precos**: Entidade onde o preço é registrado, agora com referências para `supermercado_id` e `supermercado_alias_id`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

-   **SC-001**: 100% dos preços processados pelo `matcher-worker` são registrados com um `supermercado_id` válido (se um oficial existir/for encontrado/vinculado) OU um `supermercado_alias_id` válido.
-   **SC-002**: A taxa de sucesso na identificação de supermercados (seja oficial ou alias) é de 99% para nomes de estabelecimentos já conhecidos.
-   **SC-003**: A latência total do processo de `productProcessor.process` não aumenta em mais de 5% devido às novas lógicas de busca e criação.
-   **SC-004**: Nenhuma regressão é introduzida nas funcionalidades existentes de processamento de produtos e preços.
