# Plano para a API de Vinculação de Supermercados

**Objetivo:** Criar endpoints de API no backend de CRUD que permitam vincular, desvincular ou rever vincular manualmente aliases de supermercado a um supermercado oficial existente e atualizar os registros de preços associados.

**1. Vincular Aliases a um Supermercado Oficial Existente**

*   **Método:** `PUT`
*   **Caminho:** `/api/supermercados/{supermercadoOficialId}/vincular-aliases`
*   **Descrição:** Vincula um ou mais aliases de supermercado a um supermercado oficial existente e atualiza os preços correspondentes. O `{supermercadoOficialId}` na URL é o ID do registro na tabela `supermercado`.
*   **Requisição (Exemplo):**
    ```json
    PUT /api/supermercados/123/vincular-aliases
    Content-Type: application/json

    {
      "aliasIds": [456, 789, 101]
    }
    ```
*   **Corpo da Requisição:**
    *   `aliasIds` (array de inteiros, obrigatório): Uma lista de IDs de `supermercado_aliases` a serem vinculados ao `supermercadoOficialId` fornecido na URL.
*   **Lógica de Implementação (Passos no Backend):**
    1.  **Validação da Requisição:**
        *   Verificar se `supermercadoOficialId` (obtido da URL) é um ID numérico válido.
        *   Verificar se o corpo da requisição é um JSON válido e contém um array `aliasIds` não vazio.
        *   Verificar se o `supermercadoOficialId` realmente existe na tabela `supermercado`. Se não existir, retornar `404 Not Found`.
    2.  **Transação de Banco de Dados:** Todas as operações de atualização devem ser executadas dentro de uma única transação para garantir atomicidade.
    3.  **Vincular Aliases:**
        ```sql
        UPDATE supermercado_aliases
        SET supermercado_id = :supermercadoOficialId
        WHERE id IN (:aliasIds);
        ```
    4.  **Atualizar Registros de Preços:**
        ```sql
        UPDATE precos
        SET supermercado_id = :supermercadoOficialId
        WHERE supermercado_alias_id IN (:aliasIds);
        ```
    5.  **Tratamento de Erros:** Capturar quaisquer exceções do banco de dados e reverter a transação, retornando `500 Internal Server Error`.
    6.  **Resposta da API:** Em caso de sucesso, retornar `200 OK` com uma mensagem de sucesso e a contagem de aliases vinculados.

**2. Desvincular Aliases de Supermercados Oficiais**

*   **Método:** `PUT` (para atualizar o estado de um ou mais aliases)
*   **Caminho:** `/api/supermercado-aliases/desvincular`
*   **Descrição:** Desvincula um ou mais aliases de seus supermercados oficiais, definindo `supermercado_id` como `NULL`.
*   **Requisição (Exemplo):**
    ```json
    PUT /api/supermercado-aliases/desvincular
    Content-Type: application/json

    {
      "aliasIds": [456, 789]
    }
    ```
*   **Corpo da Requisição:**
    *   `aliasIds` (array de inteiros, obrigatório): Uma lista de IDs de `supermercado_aliases` a serem desvinculados.
*   **Lógica de Implementação (Passos no Backend):**
    1.  **Validação da Requisição:**
        *   Verificar se o corpo da requisição é um JSON válido e contém um array `aliasIds` não vazio.
    2.  **Transação de Banco de Dados:** Todas as operações de atualização devem ser executadas dentro de uma única transação.
    3.  **Desvincular Aliases:**
        ```sql
        UPDATE supermercado_aliases
        SET supermercado_id = NULL
        WHERE id IN (:aliasIds);
        ```
    4.  **Atualizar Registros de Preços:**
        *   Para cada preço que referencie um alias desvinculado, o `supermercado_id` associado na tabela `precos` também deve ser definido como `NULL`.
        ```sql
        UPDATE precos
        SET supermercado_id = NULL
        WHERE supermercado_alias_id IN (:aliasIds);
        ```
    5.  **Tratamento de Erros:** Capturar quaisquer exceções do banco de dados e reverter a transação, retornando `500 Internal Server Error`.
    6.  **Resposta da API:** Em caso de sucesso, retornar `200 OK` com uma mensagem de sucesso e a contagem de aliases desvinculados.

**3. Criar Novo Supermercado Oficial e Vincular Aliases**

*   **Este cenário pode ser dividido em duas fases:**
    *   **Fase 1: Criar o Novo Supermercado Oficial:**
        *   **Método:** `POST`
        *   **Caminho:** `/api/supermercados`
        *   **Descrição:** Cria um novo registro na tabela `supermercado`.
        *   **Requisição (Exemplo):**
            ```json
            POST /api/supermercados
            Content-Type: application/json

            {
              "nome": "Novo Supermercado Oficial",
              "cidade": "Cidade Exemplo",
              "bairro": "Bairro Exemplo",
              "cep": "12345-678",
              "rede_id": null
            }
            ```
        *   **Resposta:** Retornaria o `id` do novo supermercado oficial.
        *   **Lógica de Implementação:** Implementar a lógica CRUD padrão para criação de um novo registro na tabela `supermercado`, incluindo validação de campos obrigatórios e tratamento de erros (ex: nome duplicado).
    *   **Fase 2: Vincular Aliases ao Supermercado Oficial Recém-Criado:**
        *   Após a criação do novo supermercado oficial (e obtenção de seu `id`), o endpoint `PUT /api/supermercados/{supermercadoOficialId}/vincular-aliases` (descrito no item 1) pode ser usado para vincular os aliases desejados a ele.

**Respostas Comuns (Aplicável a todos os endpoints):**

*   **200 OK:** `{"message": "Operação realizada com sucesso.", "affectedRows": N}`
*   **400 Bad Request:** `{"error": "Corpo da requisição inválido ou parâmetros ausentes."}`
*   **404 Not Found:** `{"error": "Recurso não encontrado com o ID fornecido."}`
*   **500 Internal Server Error:** `{"error": "Erro interno do servidor durante a operação."}`

**Considerações Adicionais:**

*   **Autenticação/Autorização:** É fundamental implementar algum mecanismo de segurança (ex: API Keys, OAuth, ou mecanismos de sessão simples, dependendo do contexto do seu CRUD backend) para proteger estes endpoints de atualização críticos.
*   **Logs:** Adicionar logs detalhados para cada requisição recebida, incluindo IDs envolvidos e o resultado da operação (sucesso/falha) para rastreabilidade e depuração.
*   **Performance:** Para um grande volume de `aliasIds`, o uso de `IN (:aliasIds)` é geralmente eficiente no PostgreSQL. No entanto, testar o desempenho é crucial. Se a lista for excessivamente grande, alternativas como `UNNEST` ou tables temporárias podem ser consideradas.
*   **Idempotência:** As operações de `PUT` devem ser o mais idempotentes possível. As queries `UPDATE` permitem re-vínculo, o que atende à necessidade de "vincular a outro supermercado".

*   **Endpoint para listar Aliases não vinculados:** Pode ser útil ter um endpoint GET para `/api/supermercado-aliases?status=unlinked` para facilitar a identificação de aliases que precisam de revisão humana.