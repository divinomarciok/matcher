# Matcher - Microsserviço de Processamento e Reconciliação

O **Matcher** é um microsserviço Node.js de alta performance projetado para processar dados de extração de produtos. Ele atua como um motor de reconciliação, transformando dados brutos recebidos via RabbitMQ em registros normalizados e vinculados a entidades oficiais no banco de dados PostgreSQL.

## 🚀 Principais Funcionalidades

- **Consumo Resiliente:** Worker que consome mensagens do RabbitMQ com suporte a Dead Letter Queue (DLQ) e reconexão automática.
- **Validação e Normalização:** Limpeza de dados, derivação de tamanhos de produtos e padronização de datas de vigência.
- **Reconciliação de Identidades (Matching):**
    - **Supermercados:** Fluxo avançado que diferencia estabelecimentos oficiais de aliases (apelidos), garantindo rastreabilidade total da origem do preço.
    - **Produtos:** Busca por similaridade trigram (`pg_trgm`) para vincular extrações a produtos oficiais.
- **Logging Estruturado:** Geração de logs em JSON indentado para facilitar o monitoramento e a depuração.

## 🛠️ Pré-requisitos

- **Node.js:** Versão 18 ou superior.
- **RabbitMQ:** Servidor ativo para mensageria.
- **PostgreSQL:** Versão 15+ com as extensões `pg_trgm` e `unaccent` instaladas.

## ⚙️ Configuração

Para configurar o ambiente, siga os passos abaixo:

1. **Instale as dependências:**
   ```bash
   npm install
   ```

2. **Configure as variáveis de ambiente:**
   O projeto utiliza um arquivo `.env` para gerenciar configurações sensíveis.
   - Copie o arquivo de exemplo: `cp .env.example .env`
   - Abra o arquivo `.env` e preencha as variáveis de acordo com seu ambiente local (PostgreSQL e RabbitMQ).

## 🏃 Como Rodar

Após configurar o banco de dados e as variáveis de ambiente, inicie o worker principal:

```bash
node src/matcher-worker.js
```

O worker começará a escutar mensagens na fila definida (padrão: `products.processed`) e processará cada item seguindo o fluxo de validação -> matching -> persistência.

## 🧪 Testes

O projeto conta com uma suíte de testes unitários e de integração (Jest).

```bash
npm test
```

*Nota: Certifique-se de que os serviços (DB e RabbitMQ) de teste estejam acessíveis para os testes de integração.*

## 📂 Estrutura do Projeto

- `src/matcher-worker.js`: Ponto de entrada e gerenciamento da fila.
- `src/product-processor.js`: Orquestrador da lógica de negócio.
- `src/preprocessor.js`: Lógica de validação e limpeza de dados.
- `src/repository.js`: Camada de acesso ao banco de dados e regras de matching.
- `src/db.js`: Configuração do pool de conexões PostgreSQL.
- `GEMINI.md`: Guia de contexto técnico detalhado para desenvolvedores.

---
**Versão:** 1.0.0
**Idioma Padrão:** Português (Brasil)
