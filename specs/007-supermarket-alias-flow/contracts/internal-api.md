# Contratos Internos: Funções do Repositório

Este documento descreve os contratos (assinaturas e comportamentos esperados) das funções internas modificadas ou criadas no módulo `src/repository.js` e a sua interação com `src/product-processor.js` no contexto da feature `007-supermarket-alias-flow`.

## Módulo: `src/repository.js`

### 1. Função: `getOrCreateSupermercadoReferences`

*   **Antigo Nome**: `findOrCreateSupermercado`
*   **Propósito**: Identificar ou criar referências para supermercados (oficial e/ou alias) com base no nome fornecido.
*   **Assinatura**:
    ```javascript
    async function getOrCreateSupermercadoReferences({ nome, cidade, bairro, cep, redeId })
    ```
*   **Parâmetros**:
    *   `nome` (String, obrigatório): O nome do supermercado ou alias a ser buscado/criado.
    *   `cidade` (String, opcional): Ignorado para a lógica de busca/criação, mas aceito para compatibilidade de interface futura.
    *   `bairro` (String, opcional): Ignorado.
    *   `cep` (String, opcional): Ignorado.
    *   `redeId` (Number, opcional): Ignorado.
*   **Comportamento**:
    1.  Normaliza o `nome` de entrada.
    2.  Primeiro, busca na tabela `supermercado` por `nome_lower`.
    3.  Se encontrado em `supermercado`, retorna o `id` como `supermercadoId`.
    4.  Se não encontrado em `supermercado`, busca na tabela `supermercado_aliases` por `nome_lower`.
    5.  Se encontrado em `supermercado_aliases`, retorna o `id` como `supermercadoAliasId` e o `supermercado_id` associado (se houver) como `supermercadoId`.
    6.  Se não encontrado em ambos, cria um novo registro **apenas** na tabela `supermercado_aliases` com o `nome` normalizado e `supermercado_id` como `NULL`.
    7.  Gerencia condições de corrida (`err.code === '23505'`) durante a criação do alias, efetuando um `ROLLBACK` da transação atual e retentando a operação (busca/criação) em uma nova tentativa (retry), assegurando que o alias já criado por outra transação seja identificado.
*   **Retorno**:
    ```javascript
    {
        supermercadoId: Number | null,  // ID do supermercado oficial, ou NULL
        supermercadoAliasId: Number     // ID do alias de supermercado
    }
    ```
    *   `supermercadoId` será `NULL` se nenhum supermercado oficial for encontrado ou se o alias encontrado/criado não estiver vinculado a um supermercado oficial.
    *   `supermercadoAliasId` sempre terá um valor válido (ID de um alias existente ou recém-criado).

### 2. Função: `savePrice`

*   **Propósito**: Salvar um preço associado às referências de supermercado e alias.
*   **Assinatura**:
    ```javascript
    async function savePrice({ productId, price, date, supermercadoId, supermercadoAliasId })
    ```
*   **Parâmetros**:
    *   `productId` (Number, obrigatório): ID do produto.
    *   `price` (Number, obrigatório): Valor do preço.
    *   `date` (Date, obrigatório): Data do preço.
    *   `supermercadoId` (Number | null, obrigatório): ID do supermercado oficial (pode ser `NULL`).
    *   `supermercadoAliasId` (Number, obrigatório): ID do alias de supermercado.
*   **Comportamento**: Insere um novo registro na tabela `precos` utilizando os IDs fornecidos.
*   **Retorno**: `void` (ou o registro inserido, dependendo da implementação original, mas o foco é na aceitação dos novos parâmetros).

## Módulo: `src/product-processor.js`

### Interação com `getOrCreateSupermercadoReferences`

*   O `product-processor.js` será atualizado para chamar `Repository.getOrCreateSupermercadoReferences` no início do seu fluxo de processamento de um produto para obter as referências de supermercado (`supermercadoId` e `supermercadoAliasId`).
*   O objeto retornado por `getOrCreateSupermercadoReferences` será utilizado para popular os dados passados para `Repository.savePrice`.
