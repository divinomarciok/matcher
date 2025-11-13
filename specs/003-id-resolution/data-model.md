# Data Model: Resolução de IDs no Banco de Dados

Esta feature lida com a interação com as tabelas `supermercado`, `categoria` e `estado_conservacao` para resolver IDs.

## Entidades

### Supermercado
- **Descrição**: Representa um estabelecimento comercial onde os produtos são vendidos.
- **Tabela**: `supermercado`
- **Atributos**:
    - `id` (SERIAL PRIMARY KEY): Identificador único do supermercado.
    - `nome` (VARCHAR(255) NOT NULL): Nome do supermercado.
    - `cidade` (VARCHAR(255)): Cidade onde o supermercado está localizado (pode ser NULL).

### Categoria
- **Descrição**: Representa a categoria de um produto (ex: "Carnes", "Padaria").
- **Tabela**: `categoria`
- **Atributos**:
    - `id` (SERIAL PRIMARY KEY): Identificador único da categoria.
    - `nome` (VARCHAR(255) NOT NULL UNIQUE): Nome da categoria.

### EstadoConservacao
- **Descrição**: Representa o estado de conservação de um produto (ex: "Congelado", "Resfriado").
- **Tabela**: `estado_conservacao`
- **Atributos**:
    - `id` (SERIAL PRIMARY KEY): Identificador único do estado de conservação.
    - `nome` (VARCHAR(255) NOT NULL UNIQUE): Nome do estado de conservação.

## Funções de Resolução de IDs

### `findOrCreateSupermercado(nome: string, cidade: string | null): Promise<number>`
- **Entrada**: `nome` do supermercado, `cidade` (opcional).
- **Saída**: `id` do supermercado (existente ou recém-criado).
- **Lógica**:
    1.  Busca por `nome` e `cidade` (se `cidade` não for nula).
    2.  Se não encontrar e `cidade` for nula, busca apenas por `nome`.
    3.  Se encontrar, retorna o `id`.
    4.  Se não encontrar, insere um novo registro e retorna o `id` gerado.
    5.  A busca e inserção devem ser transacionais.

### `findCategoriaId(nomeCategoria: string): Promise<number | null>`
- **Entrada**: `nomeCategoria` da categoria.
- **Saída**: `id` da categoria ou `null` se não encontrada.
- **Lógica**: Busca na tabela `categoria` por `nomeCategoria`.

### `findEstadoConservacaoId(nomeEstado: string): Promise<number | null>`
- **Entrada**: `nomeEstado` do estado de conservação.
- **Saída**: `id` do estado de conservação ou `null` se não encontrado.
- **Lógica**: Busca na tabela `estado_conservacao` por `nomeEstado`.
