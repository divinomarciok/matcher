### **Feature 1: Pré-processamento e Validação**

**Objetivo:** Implementar a lógica inicial de validação, limpeza e derivação de dados do JSON de entrada. Criar a estrutura básica do orquestrador e do módulo de pré-processamento.

**Estrutura:**
*   **`ProductProcessor` (Orquestrador):**
    *   Criar a função principal `process(jsonData)` que servirá como ponto de entrada.
*   **`Preprocessor` (Módulo de Pré-processamento):**
    *   Agrupar todas as funções de validação e limpeza.

**Tarefas:**

1.  **Criar a função `validate_input(jsonData)` no `Preprocessor`:**
    *   Deve checar se `nome_produto` e `nome_estabelecimento` existem.
    *   Deve retornar um status indicando se o processamento deve continuar e se o preço deve ser salvo.

2.  **Criar a função `normalize_and_derive(jsonData)` no `Preprocessor`:**
    *   Implementar a derivação do `tamanho_derivado`.
    *   Implementar a conversão de `descricao` nula para `''`.

3.  **Criar a função `parse_dates(jsonData)` no `Preprocessor`:**
    *   Converter as strings `data_inicio` e `data_fim` para objetos `TIMESTAMP`.
    *   Tratar casos de campos nulos ou mal formatados, retornando `NULL`.
