# Quickstart: Gerenciamento de Supermercados Oficiais e Aliases

Este guia rápido descreve como iniciar e verificar as mudanças implementadas na feature `007-supermarket-alias-flow`, que adapta o fluxo de identificação e criação de supermercados para utilizar a nova coluna `supermercado_alias_id` na tabela `precos`.

## Pré-requisitos

*   Node.js (versão LTS recomendada)
*   Docker e Docker Compose (para ambiente de desenvolvimento com PostgreSQL e RabbitMQ)
*   Dependências do projeto instaladas (`npm install`)
*   Banco de dados PostgreSQL configurado e rodando com o esquema (`schema.sql` e `seed_v4.sql` se aplicável)
*   RabbitMQ rodando e acessível.

## Configuração do Ambiente

1.  **Variáveis de Ambiente**: Certifique-se de que as variáveis de ambiente necessárias para a conexão com o PostgreSQL e RabbitMQ estão configuradas (e.g., via arquivo `.env`).
    *   `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DATABASE`, `POSTGRES_USER`, `POSTGRES_PASSWORD`
    *   `RABBITMQ_HOST`, `RABBITMQ_PORT`, `RABBITMQ_USER`, `RABBITMQ_PASSWORD`

2.  **Iniciar Serviços de Apoio**: Se estiver usando Docker Compose, inicie o banco de dados e o RabbitMQ:
    ```bash
    docker-compose up -d postgres rabbitmq
    ```

3.  **Aplicar Migrações e Seeds (se necessário)**: Certifique-se de que o esquema do banco de dados está atualizado, incluindo a tabela `precos` com as colunas `supermercado_id` e `supermercado_alias_id`, e que as tabelas `supermercado` e `supermercado_aliases` estão presentes.

## Como Executar o Serviço `matcher`

1.  **Navegue até o diretório raiz do projeto**:
    ```bash
    cd /home/divinopc/testes/projects/matcher_aliases/matcher
    ```

2.  **Inicie o `matcher-worker`**:
    ```bash
    node src/matcher-worker.js
    ```
    O worker começará a escutar mensagens na fila configurada (e.g., `product_queue`).

## Como Testar a Nova Funcionalidade

A nova funcionalidade é ativada quando o `product-processor.js` (chamado pelo `matcher-worker`) processa uma mensagem contendo dados de um produto e o nome de um supermercado.

### Cenários de Teste (baseado em `spec.md`)

Para testar, você precisará enviar mensagens para a fila que o `matcher-worker` consome. O conteúdo da mensagem deve ser um objeto JSON que o `product-processor` espera, incluindo um campo `supermercadoNome` (ou similar) que será usado pela função `getOrCreateSupermercadoReferences`.

1.  **Supermercado Oficial Existente**:
    *   Envie uma mensagem com um `nome` de supermercado que já existe na tabela `supermercado`.
    *   **Verifique**: O preço deve ser salvo em `precos` com `supermercado_id` preenchido e `supermercado_alias_id` `NULL`.

2.  **Alias Existente Vinculado**:
    *   Envie uma mensagem com um `nome` de supermercado que existe na tabela `supermercado_aliases` e está vinculado a um `supermercado.id`.
    *   **Verifique**: O preço deve ser salvo em `precos` com `supermercado_id` e `supermercado_alias_id` preenchidos.

3.  **Alias Existente Não Vinculado**:
    *   Envie uma mensagem com um `nome` de supermercado que existe na tabela `supermercado_aliases` mas com `supermercado_id = NULL`.
    *   **Verifique**: O preço deve ser salvo em `precos` com `supermercado_id` `NULL` e `supermercado_alias_id` preenchido.

4.  **Novo Supermercado (Alias Criado)**:
    *   Envie uma mensagem com um `nome` de supermercado que não existe em `supermercado` nem em `supermercado_aliases`.
    *   **Verifique**: Um novo registro deve ser criado em `supermercado_aliases` (`supermercado_id = NULL`), e o preço salvo em `precos` com `supermercado_id` `NULL` e o novo `supermercado_alias_id`.

## Verificação Pós-Execução

Após enviar mensagens de teste, você pode verificar o estado do banco de dados diretamente:

```sql
SELECT
    p.id,
    p.product_id,
    p.price,
    p.date,
    s.nome AS supermercado_oficial,
    sa.nome AS supermercado_alias,
    p.supermercado_id,
    p.supermercado_alias_id
FROM
    precos p
LEFT JOIN
    supermercado s ON p.supermercado_id = s.id
LEFT JOIN
    supermercado_aliases sa ON p.supermercado_alias_id = sa.id
ORDER BY
    p.id DESC;

SELECT * FROM supermercado_aliases ORDER BY id DESC;
```
Este comando permitirá que você inspecione os registros `precos` e `supermercado_aliases` e confirme se as referências (`supermercado_id`, `supermercado_alias_id`) foram preenchidas conforme esperado.