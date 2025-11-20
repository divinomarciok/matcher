# Data Model: Adequação ao Schema `nome_lower`

Esta feature se alinha a um schema de banco de dados atualizado. As mudanças no modelo de dados são focadas na adição de uma coluna de normalização de texto, `nome_lower`, a várias entidades para otimizar buscas.

## Entidades Modificadas

As seguintes entidades/tabelas foram modificadas para incluir a nova coluna:

### 1. `produtos_oficiais`
-   **Coluna Adicionada**: `nome_lower`
-   **Tipo**: `TEXT`
-   **Descrição**: Armazena o conteúdo da coluna `nome` em letras minúsculas e sem acentuação.
-   **Índice**: `idx_produtos_oficiais_nome_lower` (GIN, pg_trgm)

### 2. `produtos_aliases`
-   **Coluna Adicionada**: `nome_lower`
-   **Tipo**: `TEXT`
-   **Descrição**: Armazena o conteúdo da coluna `nome` em letras minúsculas e sem acentuação.
-   **Índice**: `idx_produtos_aliases_nome_lower` (GIN, pg_trgm)

### 3. `supermercado`
-   **Coluna Adicionada**: `nome_lower`
-   **Tipo**: `TEXT`
-   **Descrição**: Armazena o conteúdo da coluna `nome` em letras minúsculas e sem acentuação.
-   **Índice**: `idx_supermercado_nome_lower` (GIN, pg_trgm)

### 4. `supermercado_aliases`
-   **Coluna Adicionada**: `nome_lower`
-   **Tipo**: `TEXT`
-   **Descrição**: Armazena o conteúdo da coluna `nome` em letras minúsculas e sem acentuação.
-   **Índice**: `idx_supermercado_aliases_nome_lower` (GIN, pg_trgm)

### 5. `categoria`
-   **Coluna Adicionada**: `nome_lower`
-   **Tipo**: `TEXT`
-   **Descrição**: Armazena o conteúdo da coluna `nome` em letras minúsculas e sem acentuação.
-   **Índice**: `idx_categoria_nome_lower` (GIN, pg_trgm)

## Lógica de Preenchimento

A coluna `nome_lower` deve ser preenchida no momento da inserção (`INSERT`) ou atualização (`UPDATE`) de um registro em qualquer uma das tabelas acima. O valor é derivado da coluna `nome` através de um processo de normalização que inclui:
1.  Remoção de acentos.
2.  Conversão para letras minúsculas.
