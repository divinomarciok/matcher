# Quickstart Guide: 004-Product-Alias-Match

This guide provides a quick overview of how to set up and test the "Match, Vinculação e Persistência do Produto" feature.

## 1. Overview

This feature is a core part of the Matcher service. It receives pre-processed product data (from previous steps like queue consumption, validation, and ID resolution) and performs the following:
1.  Attempts to find a matching `produto_oficial` (official product) based on name and size (exact or high similarity).
2.  If an official product is found, the price is saved directly linked to it.
3.  If no official product is found, it then searches for an existing `produto_alias` (product alias) or creates a new one.
4.  The price is then saved linked to the `produto_alias` (and its associated `produto_oficial` if any).
5.  If no `produto_oficial` was linked, suggestions for linking the `produto_alias` to an official product are generated.

## 2. Prerequisites

Before running or testing this feature, ensure the following are in place:

*   **Project Setup:** The Matcher project must be set up and its dependencies installed.
*   **Database:** A PostgreSQL database must be running and accessible.
    *   The database schema (including `produtos_oficiais`, `produtos_aliases`, `precos`, `supermercado`, `categoria`, `estado_conservacao` tables) must be applied.
    *   The `pg_trgm` extension must be enabled in the database (confirmed in `research.md`). **Ensure this extension is active for similarity searches to function correctly.**
*   **Queue Consumer:** The `001-queue-consumer-orchestration` feature must be operational, consuming messages from the configured queue.
*   **Preprocessing & ID Resolution:** The `002-preprocessing-validation` and `003-id-resolution` features must be integrated and functioning correctly, as they provide the input for this feature.

## 3. How to Test/Run

This feature is part of the internal processing flow of the Matcher service. To test it, you typically simulate an incoming message to the queue that the Matcher service consumes.

### 3.1. Example Input JSON

The input to this feature is a JSON object that has already passed through preprocessing and ID resolution. An example of such an object would look like this (after `Passo 0` and `Passo 1`):

```json
{
  "id_extracao": 2,
  "nome_estabelecimento": "Campeão Supermercado",
  "cidade": "Lojas Rio Verde",
  "data_inicio":"12/10/2025",
  "data_fim":"14/10/2025",
  "nome_produto": "Pão de Queijo Campeão",
  "preco": 29.9,
  "unidade": "KG",
  "quantidade": 1.0,
  "categoria": "Padaria/Congelados",
  "estado_conservacao": null,
  "descricao": "", // Normalized from null
  "observacao": "Limite 5 KG por cliente.",
  "confianca": 0.98,
  "tamanho_derivado": "1.0 KG", // Derived
  "supermercado_id": 1, // Resolved FK
  "categoria_id": 5,    // Resolved FK
  "estado_conservacao_id": null // Resolved FK
}
```

### 3.2. Simulating an Incoming Message

1.  **Ensure Matcher is Running:** Start the Matcher service (e.g., `node src/matcher-worker.js` or via your project's run command).
2.  **Publish to Queue:** Use a tool (e.g., RabbitMQ management UI, a custom script, or a test utility) to publish the example JSON (or a modified version) to the queue that the Matcher service is configured to listen to.

### 3.3. Observing Results

1.  **Check Logs:** Monitor the Matcher service logs for messages indicating successful processing, errors, or the generation of suggestions.
2.  **Query Database:**
    *   **`precos` table:** Verify that a new price record has been inserted with the correct `valor`, `supermercado_id`, and the appropriate `produto_alias_id` and/or `produto_id_oficial`.
    *   **`produtos_oficiais` table:** If you expect a direct match, verify no new official product was created (unless that's part of a separate flow).
    *   **`produtos_aliases` table:** Verify that an existing alias was used, or a new one was created, and that its `produto_id_oficial` is correctly set (or `NULL`).
    *   **`sugestoes_vinculo_produto` table:** If `produto_oficial_id_para_preco` was `NULL` after price saving, check for new suggestion entries.

This will allow you to observe the behavior of the "Match, Vinculação e Persistência do Produto" feature.
