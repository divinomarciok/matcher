# Quickstart Guide: Matcher Worker

Este guia descreve como configurar e executar o `MatcherWorker` em um ambiente de desenvolvimento local.

## Requisitos

- Node.js (versão 18 ou superior)
- npm (geralmente vem com o Node.js)
- Um servidor RabbitMQ em execução e acessível

## 1. Configuração do Ambiente

### a. Clone o Repositório
```bash
# (Se aplicável, assumindo que o código já está no lugar certo)
git clone <url-do-repositorio>
cd matcher
```

### b. Instale as Dependências
Inicialize o projeto (se ainda não foi feito) e instale as bibliotecas necessárias.
```bash
npm init -y
npm install amqplib winston dotenv
```
*Usamos `dotenv` para facilitar o gerenciamento de variáveis de ambiente em desenvolvimento.*

### c. Crie o Arquivo de Ambiente
Crie um arquivo chamado `.env` na raiz do projeto com as seguintes variáveis:
```ini
# Configurações do RabbitMQ
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_QUEUE_NAME=products.processed
RABBITMQ_DLQ_NAME=products.processed.dlq
```
*Ajuste os valores acima conforme a configuração do seu servidor RabbitMQ.*

## 2. Executando o Worker

Com as dependências instaladas e o arquivo `.env` configurado, inicie o worker:
```bash
node matcher-worker.js
```
O worker irá se conectar ao RabbitMQ e começar a escutar por mensagens na fila `products.processed`.

## 3. Testando o Worker

### a. Teste com Mensagem Válida
Use uma ferramenta como `rabbitmqadmin` ou um script Node.js para publicar uma mensagem com um JSON válido na fila `products.processed`.

**Exemplo de mensagem:**
```json
{
  "nome_produto": "Pão de Queijo",
  "preco": 29.90
}
```

**Verificação:**
- O terminal onde o `matcher-worker.js` está rodando deve exibir o log com o conteúdo do JSON.

### b. Teste com Mensagem Inválida
Publique uma mensagem que não seja um JSON válido (ex: uma string simples como `"produto-invalido"`) na mesma fila.

**Verificação:**
- O worker não deve travar.
- Um erro de "JSON inválido" deve ser exibido nos logs.
- A mensagem inválida deve ser movida para a fila `products.processed.dlq`. Você pode verificar isso na interface de gerenciamento do RabbitMQ.
