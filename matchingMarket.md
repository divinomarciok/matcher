# Plano de Melhoria: Gerenciamento de Supermercados Oficiais e Aliases (Final)

**Objetivo:** Adaptar o fluxo de identificação e criação de supermercados para utilizar a nova coluna `supermercado_alias_id` na tabela `precos`, garantindo que os preços sejam registrados corretamente, seja para um supermercado oficial ou para um alias recém-criado.

**Subtarefas:**

1.  **Modificar a função `findOrCreateSupermercado` em `src/repository.js`:**
    *   **Renomear:** A função `findOrCreateSupermercado` será renomeada para `getOrCreateSupermercadoReferences`.
    *   **Parâmetros:** A função receberá `nome` (do supermercado/alias), e parâmetros opcionais como `cidade`, `bairro`, `cep`, `redeId`. Para a lógica de busca, apenas o `nome` normalizado será utilizado. Os demais parâmetros serão ignorados, pois a criação de supermercados oficiais e o uso desses detalhes são para um processo manual separado.
    *   **Lógica de Busca (Ordem Prioritária - Somente por Nome Normalizado):**
        1.  **Buscar em `supermercado` (oficial):**
            *   Normalizar o `nome`.
            *   Executar uma consulta na tabela `supermercado` utilizando apenas `nome_lower`.
            *   Se encontrado, registrar seu `id` como `supermercadoId`.
        2.  **Buscar em `supermercado_aliases`:**
            *   Normalizar o `nome`.
            *   Executar uma consulta na tabela `supermercado_aliases` utilizando apenas `nome_lower`.
            *   Se encontrado, registrar seu `id` como `supermercadoAliasId` e seu `supermercado_id` associado (se não for `NULL`) como `supermercadoId`. Note que se o alias encontrado já estiver vinculado a um supermercado oficial, `supermercadoId` será preenchido aqui.
    *   **Lógica de Criação (Se não encontrado em ambos):**
        *   **Transação:** Encapsular as operações de criação em uma transação de banco de dados para garantir atomicidade.
        *   **Criar `supermercado_aliases` APENAS:**
            *   Se um supermercado (oficial ou alias vinculado) não for identificado, o fluxo criará um novo registro na tabela `supermercado_aliases` usando o `nome` fornecido (como alias) e com `supermercado_id` definido como `NULL`.
            *   Obter o `id` deste `supermercado_aliases` recém-criado como `supermercadoAliasId`.
        *   **Tratamento de Concorrência:** Manter a lógica existente de tratamento de condições de corrida (`err.code === '23505'`) para garantir que, se outro processo criar o alias simultaneamente, a função consiga recuperar os IDs existentes.
    *   **Retorno da Função:** Retornar um objeto `{ supermercadoId: INT | NULL, supermercadoAliasId: INT }`.
        *   `supermercadoId`: O ID do supermercado oficial (`supermercado.id`) se encontrado ou vinculado via alias. Será `NULL` se apenas um alias sem vínculo foi criado/encontrado.
        *   `supermercadoAliasId`: O ID do alias (`supermercado_aliases.id`) encontrado ou criado. Este sempre terá um valor.
    *   **Logging:** Atualizar as mensagens de log.

2.  **Atualizar chamadas em `src/product-processor.js`:**
    *   Modificar a chamada de `Repository.findOrCreateSupermercado` para `Repository.getOrCreateSupermercadoReferences`.
    *   **Tratamento de retorno:** A função agora receberá um objeto `{ supermercadoId, supermercadoAliasId }`.
    *   **Lógica de `savePrice`:** Ao chamar `Repository.savePrice`, passará `supermercadoId` e `supermercadoAliasId` para a função `savePrice`.
    *   **Parâmetros da Chamada:** A chamada passará `normalizedData.nome_estabelecimento` (e `normalizedData.cidade`, etc. se disponíveis no `normalizedData`) para a função `getOrCreateSupermercadoReferences`.

3.  **Modificar a função `savePrice` em `src/repository.js`:**
    *   **Parâmetros:** A função `savePrice` receberá `valor`, `supermercadoId`, `supermercadoAliasId`, `dataInicioVigencia`, `dataFimVigencia`, `produtoAliasId`, `produtoOficialId`.
    *   **Lógica de Inserção:** A query `INSERT` em `precos` será modificada para utilizar o `supermercado_id` (se não for `NULL`) E o `supermercado_alias_id`.
    *   **Prioridade:**
        *   Se `supermercadoId` (o ID do supermercado oficial) for válido (não `NULL`), use-o para preencher `precos.supermercado_id`.
        *   Se `supermercadoId` for `NULL`, `precos.supermercado_id` também deverá ser `NULL` na inserção. **Verificar se a coluna `precos.supermercado_id` pode ser `NULL` no seu schema atual.** (Pelo schema fornecido, `supermercado_id INT REFERENCES supermercado(id) ON DELETE CASCADE` implica que `supermercado_id` **não pode ser NULL** por padrão. Isso significa que *esta coluna também precisa ser tornada NULLable* para este plano funcionar, caso `supermercadoId` seja `NULL` em `getOrCreateSupermercadoReferences`).
        *   **Sempre** use `supermercadoAliasId` para preencher `precos.supermercado_alias_id`.

4.  **Adicionar Testes Unitários/Integração (Recomendado):**
    *   Atualizar ou criar testes para `getOrCreateSupermercadoReferences` e `savePrice` em `tests/repository.test.js` ou `tests/integration/repository.integration.test.js`.
    *   Testar cenários:
        *   Supermercado oficial existe (retorna `supermercadoId`, `supermercadoAliasId` do alias vinculado).
        *   Alias existe, vinculado a oficial (retorna `supermercadoId`, `supermercadoAliasId`).
        *   Alias existe, `supermercado_id` é `NULL` (retorna `NULL` para `supermercadoId`, `supermercadoAliasId` do alias).
        *   Novo alias criado (retorna `NULL` para `supermercadoId`, `supermercadoAliasId` do novo alias).
        *   Condições de corrida para alias.
        *   Testar `savePrice` com diferentes combinações de `supermercadoId` e `supermercadoAliasId`.
        *   Testar comportamento quando `precos.supermercado_id` recebe `NULL` (se for tornado nullable).
