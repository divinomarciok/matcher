# Matcher - Guia de Contexto Técnico

Este documento serve como a "fonte da verdade" para o funcionamento interno do microsserviço Matcher. Ele detalha a arquitetura, o fluxo de dados e as convenções técnicas para orientar o desenvolvimento e a manutenção.

## 🎯 Objetivo do Projeto
O Matcher é um microsserviço responsável por consumir dados de extração de produtos via RabbitMQ, validar e normalizar esses dados, realizar o matching (reconciliação) entre produtos/supermercados extraídos e registros oficiais, e persistir os preços no banco de dados PostgreSQL.

## 🛠️ Stack Tecnológica
- **Runtime:** Node.js 18+
- **Mensageria:** RabbitMQ (`amqplib`)
- **Banco de Dados:** PostgreSQL 15+
- **Extensões DB:** `pg_trgm` (similaridade) e `unaccent` (normalização)
- **Logging:** Winston (Logs estruturados em JSON indentado)

## 🏗️ Arquitetura e Fluxo de Processamento

### 1. MatcherWorker (`matcher-worker.js`)
- **Responsabilidade:** Orquestração da fila e resiliência de conexão.
- **Fluxo:** Consome mensagens da fila `products.processed`. Se o JSON for inválido, envia para a DLQ (`products.processed.dlq`) via `nack` com `requeue=false`. Se válido, encaminha para o `ProductProcessor`.
- **Resiliência:** Implementa *exponential backoff* para reconexão com o RabbitMQ.

### 2. Preprocessor (`preprocessor.js`)
- **Validação:** Verifica obrigatoriedade de `nome_produto` e `nome_estabelecimento`.
- **Derivação:** Cria `tamanho_derivado` priorizando o campo `tamanho` ou concatenando `quantidade` + `unidade`.
- **Normalização:** Converte descrições nulas para `''` e realiza o parsing de datas (`data_inicio`, `data_fim`) para objetos `Date`.

### 3. ProductProcessor (`product-processor.js`)
O orquestrador da lógica de negócio segue esta ordem:
1.  **Resolução de Supermercado:** Chama `Repository.getOrCreateSupermercadoReferences`.
2.  **Resolução de IDs Auxiliares:** Busca IDs de Categoria e Estado de Conservação.
3.  **Matching de Produto:** 
    - Tenta encontrar um `produto_oficial` (Busca Exata -> Similaridade > 0.8).
    - Se não encontrar, busca ou cria um `produto_alias` (que pode já estar vinculado a um oficial).
4.  **Persistência:** Salva o registro em `precos` utilizando os IDs mais específicos encontrados (Oficial e/ou Alias).

### 4. Repository (`repository.js`)
- **Normalização:** Utiliza `utils.normalizeName` (minúsculas + sem acentos) para todas as buscas em colunas `nome_lower`.
- **Resiliência de Concorrência:** Implementa retries automáticos em transações (erro `23505`) ao criar aliases de supermercados ou produtos para evitar falhas em processamentos paralelos do mesmo item.
- **Regras de Supermercado:** A função `getOrCreateSupermercadoReferences` prioriza `supermercado` (oficial) -> `supermercado_aliases` (apelidos) -> Criação de novo alias.

## 🗄️ Modelo de Dados e Convenções SQL
- **Buscas Otimizadas:** Sempre utilize a coluna `nome_lower` para filtros e buscas por similaridade.
- **Normalização:** Use o helper `normalizeName` antes de qualquer query de leitura/escrita em campos de texto.
- **Persistência de Preço:** A tabela `precos` deve receber `supermercado_id` (oficial) e `supermercado_alias_id` (origem). O `supermercado_id` pode ser `NULL` se o alias ainda não estiver vinculado.

## 📋 Padrões de Código
- **Idioma:** Documentação, comentários e logs em **Português (Brasil)**.
- **Logs:** Use `logger.info` ou `logger.error` passando um objeto com o campo `action` para facilitar a filtragem no monitoramento.
- **Features:** Seguir a numeração sequencial global (ex: `001`, `002`, `007`).

## 🚀 Comandos Úteis
- `npm test`: Executa a suíte de testes unitários e de integração.
- `node src/matcher-worker.js`: Inicia o worker principal.
