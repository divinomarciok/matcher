### **Plano do Matcher MVP: Processo Robusto e Guiado por Dados**

Este plano descreve o fluxo de trabalho para o serviço de backend (Matcher) processar um registro de produto vindo da fila.

**Entrada:** Um único objeto JSON representando uma extração de produto.

---

### **Passo 0: Validação e Pré-processamento**

O objetivo desta etapa é garantir que o JSON tenha os dados mínimos para o processamento e normalizar/derivar campos necessários.

*   **0.1. Validação de Campos Críticos:**
    *   Verifique se `nome_produto` e `nome_estabelecimento` não são nulos. Se forem, o registro deve ser descartado.
    *   Verifique se `preco` não é nulo. Se for, o processo continua, mas o **Passo 3 (Salvar Preço)** será ignorado.
*   **0.2. Derivação de Atributos:**
    *   `tamanho_derivado`: Combine `quantidade` e `unidade`.
*   **0.3. Tratamento de Campos Nulos:**
    *   Converta `descricao` para string vazia (`''`) se for `null`.
*   **0.4. Tratamento de Datas de Vigência:**
    *   Realize o parsing das strings `data_inicio` e `data_fim` para o formato `TIMESTAMP`. Se falhar, as datas serão `NULL`.

---

### **Passo 1: Resolução de IDs (Foreign Keys)**

*   **1.1. `supermercado_id`:** Buscar ou criar um supermercado.
*   **1.2. `categoria_id`:** Buscar o ID da categoria.
*   **1.3. `estado_conservacao_id`:** Buscar o ID do estado de conservação.

---

### **Passo 2: Match e Persistência do Produto**

*   **2.1. Busca por `produtos_aliases` Existente:** Realizar uma busca exata na tabela `produtos_aliases`.
    *   Se encontrar: Armazene `produto_alias_id` e `produto_oficial_id`.
*   **2.2. Criação de Novo `produtos_aliases` (se necessário):**
    *   Se não encontrar no passo anterior, insira um novo registro em `produtos_aliases`.

---

### **Passo 3: Salvar Preço (Condicional)**

*   Executar apenas se `produto_json.preco` não for nulo.
*   Inserir o registro de preço na tabela `precos`.

---

### **Passo 4: Gerar Sugestões de Vinculação (Condicional)**

*   Executar apenas se `produto_oficial_id` for `NULL`.
*   Encontrar `produtos_oficiais` candidatos e inserir registros na tabela `sugestoes_vinculo_produto`.

---

### **Arquitetura e Estrutura do Projeto**

*   **`MatcherWorker`:** Serviço principal que consome mensagens da fila.
*   **`ProductProcessor`:** Orquestrador que contém a lógica de negócio principal (`process(jsonData)`).
*   **`Preprocessor`:** Módulo para validação, limpeza e derivação de dados.
*   **`Repository`:** Camada de acesso a dados, abstraindo a comunicação com o banco de dados.
