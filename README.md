# Matcher Worker

Este serviço é um worker Node.js responsável por consumir mensagens de produtos de uma fila RabbitMQ, pré-processá-las, validá-las e, crucialmente, fazer a **resolução de IDs de supermercados (oficiais e aliases)** para então processar e persistir os preços.

Esta é a implementação inicial (walking skeleton) que estabelece a conexão com a fila e o processamento básico de mensagens. As features subsequentes adicionaram a lógica de pré-processamento e validação, e agora a resolução de IDs de supermercado usando tabelas oficiais e de aliases.

## Requisitos

- Node.js (versão 18 ou superior)
- npm (geralmente vem com o Node.js)
- Um servidor RabbitMQ em execução e acessível
- Um servidor PostgreSQL em execução e acessível, com as tabelas `supermercado`, `supermercado_aliases`, `categoria` e `estado_conservacao` criadas e atualizadas (verifique `schema.sql`).

## Configuração

1.  **Instale as Dependências**:
    ```bash
    npm install
    ```

2.  **Configure as Variáveis de Ambiente**:
    Crie um arquivo chamado `.env` na raiz do projeto e adicione as seguintes variáveis, ajustando os valores conforme necessário:
    ```ini
    # Configurações do RabbitMQ
    RABBITMQ_HOST=localhost
    RABBITMQ_PORT=5672
    RABBITMQ_USER=guest
    RABBITMQ_PASSWORD=guest
    RABBITMQ_QUEUE_NAME=products.processed
    RABBITMQ_DLQ_NAME=products.processed.dlq

    # Configurações do PostgreSQL
    PGHOST=localhost
    PGPORT=5432
    PGDATABASE=your_database_name
    PGUSER=your_username
    PGPASSWORD=your_password
    ```

## Execução

Para iniciar o worker, execute:
```bash
node src/matcher-worker.js
```
O worker se conectará ao RabbitMQ e ao PostgreSQL, e começará a escutar por mensagens na fila `products.processed`.

## Testes

Para executar os testes, use o comando:
```bash
npm test
```
**Nota**: Os testes de integração requerem uma instância do RabbitMQ e do PostgreSQL em execução.
