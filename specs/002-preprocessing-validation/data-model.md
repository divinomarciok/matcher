# Data Model: Pré-processamento e Validação

Esta feature foca na transformação e validação inicial do objeto de produto.

## Entidades

### Objeto de Produto de Entrada (JSON)
- **Descrição**: O objeto JSON original recebido da fila.
- **Exemplo**:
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
    "descricao": null,
    "observacao": "Limite 5 KG por cliente.",
    "confianca": 0.98
  }
  ```

### Objeto de Status de Validação
- **Descrição**: Objeto retornado pela função `validateInput` do `Preprocessor`, indicando o resultado da validação inicial.
- **Atributos**:
    - `shouldProcess` (boolean): `true` se o processamento deve continuar, `false` caso contrário.
    - `shouldSavePrice` (boolean): `true` se o preço deve ser salvo (i.e., `preco` não é nulo), `false` caso contrário.

### Objeto de Produto Normalizado
- **Descrição**: O objeto de produto após a aplicação das regras de normalização e derivação pelo `Preprocessor`. Este objeto será passado para as próximas etapas do `ProductProcessor`.
- **Atributos (exemplos de transformação)**:
    - `nome_produto` (string): Mantido como está.
    - `nome_estabelecimento` (string): Mantido como está.
    - `preco` (number): Mantido como está.
    - `unidade` (string, opcional): Mantido como está.
    - `quantidade` (number, opcional): Mantido como está.
    - `tamanho_derivado` (string, opcional): **Derivado** da concatenação de `quantidade` e `unidade` (ex: "1.0 KG"). Será `null` se `quantidade` ou `unidade` forem `null`.
    - `descricao` (string): **Normalizado** para `''` se o valor original for `null`.
    - `data_inicio_vigencia` (Date, opcional): Objeto `Date` resultante do parsing de `data_inicio`. Será `null` se o parsing falhar ou o campo for ausente/nulo.
    - `data_fim_vigencia` (Date, opcional): Objeto `Date` resultante do parsing de `data_fim`. Será `null` se o parsing falhar ou o campo for ausente/nulo.
    - Outros campos do JSON original são mantidos.
