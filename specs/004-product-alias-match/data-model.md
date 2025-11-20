# Data Model for 004-Product-Alias-Match

This document describes the data entities and their relationships relevant to the "Match, Vinculação e Persistência do Produto" feature. It focuses on how these entities are used and modified within this specific process.

## 1. Entities

### 1.1. Produto Oficial (`produtos_oficiais` table)

Represents a standardized, official product in the system. Prices are ideally linked to these.

*   **Fields involved in this feature:**
    *   `id` (PK): Unique identifier for the official product.
    *   `nome`: Name of the official product. Used for matching.
    *   `tamanho`: Standardized size/quantity of the official product. Used for matching.
    *   `categoria_id` (FK to `categoria`): Category of the official product. (Used in suggestion generation, not direct matching in this feature).
*   **Relationships:**
    *   One-to-many with `produtos_aliases` (a `produto_oficial` can have multiple `produtos_aliases`).
    *   One-to-many with `precos` (a `produto_oficial` can have multiple `precos`).
*   **Validation Rules (relevant to this feature):**
    *   `nome` and `tamanho` are critical for matching.

### 1.2. Produto Alias (`produtos_aliases` table)

Represents a variation of a product as it appears in different extractions. It acts as an intermediary between raw extracted data and official products.

*   **Fields involved in this feature:**
    *   `id` (PK): Unique identifier for the product alias.
    *   `nome`: Name of the product alias (as extracted). Used for matching.
    *   `descricao`: Description of the product alias (as extracted). Used for matching. Normalized to `''` if `NULL`.
    *   `unidade`: Unit of the product alias (as extracted).
    *   `tamanho`: Standardized size/quantity of the product alias (derived `tamanho_derivado`). Used for matching.
    *   `categoria`: Category string of the product alias (as extracted).
    *   `produto_id_oficial` (FK to `produtos_oficiais`): Link to the official product. Can be `NULL`.
*   **Relationships:**
    *   Many-to-one with `produtos_oficiais` (a `produto_alias` can be linked to one `produto_oficial`).
    *   One-to-many with `precos` (a `produto_alias` can have multiple `precos`).
*   **Validation Rules (relevant to this feature):**
    *   `nome`, `tamanho`, `descricao` are critical for matching and creation.
    *   `descricao` is normalized to `''` if `NULL` before storage/comparison.

### 1.3. Preço (`precos` table)

Represents a price record for a product at a specific supermarket during a validity period.

*   **Fields involved in this feature:**
    *   `valor`: The price value.
    *   `supermercado_id` (FK to `supermercado`): The supermarket where the price was observed.
    *   `produto_alias_id` (FK to `produtos_aliases`): Link to the product alias. Can be `NULL`.
    *   `produto_id_oficial` (FK to `produtos_oficiais`): Link to the official product. Can be `NULL`.
    *   `data_inicio_vigencia`: Start date of price validity.
    *   `data_fim_vigencia`: End date of price validity.
*   **Relationships:**
    *   Many-to-one with `supermercado`.
    *   Many-to-one with `produtos_aliases` (optional).
    *   Many-to-one with `produtos_oficiais` (optional).
*   **Validation Rules (relevant to this feature):**
    *   `valor` must not be `NULL` for price saving.
    *   At least one of `produto_alias_id` or `produto_id_oficial` must be non-`NULL` for a valid price record.

### 1.4. Supermercado (`supermercado` table)

Represents a supermarket entity.

*   **Fields involved in this feature:**
    *   `id` (PK): Unique identifier.
*   **Relationships:**
    *   One-to-many with `precos`.
*   **Validation Rules:** (Handled by `003-id-resolution` feature).

### 1.5. Categoria (`categoria` table)

Represents a product category.

*   **Fields involved in this feature:**
    *   `id` (PK): Unique identifier.
*   **Relationships:**
    *   One-to-many with `produtos_oficiais`.
*   **Validation Rules:** (Handled by `003-id-resolution` feature).

### 1.6. Estado Conservação (`estado_conservacao` table)

Represents the conservation state of a product.

*   **Fields involved in this feature:**
    *   `id` (PK): Unique identifier.
*   **Relationships:** (Not directly used in matching/price persistence in this feature).
*   **Validation Rules:** (Handled by `003-id-resolution` feature).

## 2. Data Flow and State Transitions (within this feature)

1.  **Input JSON:** Contains raw product data, pre-processed attributes (`tamanho_derivado`, normalized `descricao`), and resolved FKs (`supermercado_id`, `categoria_id`, `estado_conservacao_id`).
2.  **`produto_oficial_id_para_preco` (Initial State: `NULL`):**
    *   Attempt to find `produtos_oficiais` (Passo 4.2).
    *   If found, `produto_oficial_id_para_preco` is set to the `id` of the found official product.
3.  **`produto_alias_id_para_preco` (Initial State: `NULL`):**
    *   If `produto_oficial_id_para_preco` is still `NULL` (after Passo 4.2):
        *   Attempt to find `produtos_aliases` (Passo 4.3).
        *   If found, `produto_alias_id_para_preco` is set to the `id` of the found alias. `produto_oficial_id_para_preco` is then set to the `produto_id_oficial` of this alias (if any).
        *   If not found, a new `produtos_aliases` is created, `produto_alias_id_para_preco` is set to its new `id`, and `produto_oficial_id_para_preco` remains `NULL`.
4.  **Price Persistence (Passo 4.4):**
    *   A new record is inserted into `precos` using the final values of `produto_alias_id_para_preco` and `produto_oficial_id_para_preco`.
5.  **Suggestion Generation (Passo 4.5):**
    *   If `produto_oficial_id_para_preco` is `NULL` and `produto_alias_id_para_preco` is not `NULL` after price persistence, suggestions for linking the `produto_alias` to a `produto_oficial` are generated.
