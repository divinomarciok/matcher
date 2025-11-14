### **Plano do Matcher MVP: Processo Robusto e Guiado por Dados**

Este plano descreve o fluxo de trabalho para o serviço de backend (Matcher) processar um registro de produto vindo da fila. Ele foi elaborado com base no `schema.sql`, nos dados de `seed_v4.sql` e nos exemplos de `modelo_json._fila.json` para garantir consistência e robustez.

**Entrada:** Um único objeto JSON representando uma extração de produto.

**Exemplo de JSON (com novo formato de data):**
```json
{
    "id_panfleto": "2be03210-f5fb-4ea9-b40c-53268c8ce9f4",
    "nome_estabelecimento": "Tradição",
    "rede_estabelecimento": null,
    "detalhes_loja": null,
    "cidade": "Cianorte",
    "data_inicio": "2021-10-29",
    "data_fim": null,
    "nome_produto": "Achocolatado Toddy Original",
    "preco": 8.99,
    "unidade": "UN",
    "quantidade": 1,
    "tamanho": "800g",
    "categoria": "Bomboniere",
    "estado_conservacao": "Conservas",
    "descricao": "Pote",
    "observacao": "Pote Econômico",
    "confianca": 0.97
}
```

---

### **Passo 0: Validação e Pré-processamento**

O objetivo desta etapa é garantir que o JSON tenha os dados mínimos para o processamento e normalizar/derivar campos necessários.

*   **0.1. Validação de Campos Críticos:**
    *   Verifique se `nome_produto` e `nome_estabelecimento` não são nulos. Se forem, o registro deve ser descartado ou movido para uma fila de erros.
    *   Verifique se `preco` não é nulo. Se for, o processo continua, mas o **Passo 3 (Salvar Preço)** será ignorado.

*   **0.2. Derivação de Atributos:**
    *   **`tamanho_derivado`:** Combine `quantidade` e `unidade`. Se `quantidade` ou `unidade` for `null`, `tamanho_derivado` será `NULL`.
        *   Exemplo: `500.0` + `G` -> `"500.0 G"`
    *   **Normalização:** Todas as buscas textuais usarão `LOWER(f_unaccent(texto))` para garantir consistência.

*   **0.3. Tratamento de Campos Nulos:**
    *   Para a busca e inserção em `produtos_aliases`, campos `null` devem ser tratados de forma consistente. Converta `descricao` para string vazia (`''`) se for `null`.

*   **0.4. Tratamento de Datas de Vigência:**
    *   Use os campos `data_inicio` e `data_fim` diretamente do JSON.
    *   Realize o parsing das strings de data para o formato `TIMESTAMP` do banco de dados.
    *   Se os campos não existirem, forem nulos, ou o parsing falhar, as datas (`data_inicio_vigencia`, `data_fim_vigencia`) serão `NULL`.

---

### **Passo 1: Resolução de IDs (Foreign Keys)**

Esta etapa traduz as strings do JSON para os IDs correspondentes no banco de dados.

*   **1.1. `supermercado_id`:**
    *   **Lógica:** Buscar ou criar um supermercado. A busca deve ser segura para `cidade` nula.
    *   **SQL:**
        ```sql
        -- Primeiro, tente com cidade se ela não for nula
        SELECT id FROM supermercado
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent(:nome_estabelecimento))
          AND LOWER(f_unaccent(cidade)) = LOWER(f_unaccent(:cidade));

        -- Se não encontrar e a cidade for nula, tente sem a cidade
        SELECT id FROM supermercado
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent(:nome_estabelecimento))
          AND cidade IS NULL;
        ```
    *   **Se não encontrar:** Insira um novo registro em `supermercado` com o `nome_estabelecimento` e `cidade` do JSON. Use o `id` gerado.

*   **1.2. `categoria_id`:**
    *   **Lógica:** Buscar o ID da categoria do JSON na tabela `categoria`.
    *   **SQL:** `SELECT id FROM categoria WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent(:categoria_json));`
    *   **Resultado:** Armazene o `id` encontrado. Se não encontrar, `categoria_id` será `NULL`. Este ID será usado principalmente para a geração de sugestões.

*   **1.3. `estado_conservacao_id`:**
    *   **Lógica:** Buscar o ID do estado de conservação do JSON.
    *   **SQL:** `SELECT id FROM estado_conservacao WHERE nome = :estado_conservacao_json;`
    *   **Resultado:** Armazene o `id` encontrado. Se não encontrar, `estado_conservacao_id` será `NULL`.

---

### **Passo 2: Match e Persistência do Produto**

Este é o coração do matcher. O foco do MVP é garantir que o `produtos_aliases` e `precos` sejam povoados corretamente. A vinculação com `produtos_oficiais` é um objetivo secundário.

*   **Variáveis de Controle:** `produto_alias_id` (inicia `NULL`), `produto_oficial_id` (inicia `NULL`).

*   **2.1. Busca por `produtos_aliases` Existente:**
    *   **Lógica:** Realizar uma busca **exata** na tabela `produtos_aliases` para encontrar uma variação de produto já conhecida. A busca usará os campos que definem unicamente um alias.
    *   **SQL (Conceitual - a lógica de `IS NULL` deve ser tratada na aplicação):**
        ```sql
        SELECT id, produto_id_oficial FROM produtos_aliases
        WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent(:nome_produto))
          AND tamanho = :tamanho_derivado
          AND unidade = :unidade_json
          AND LOWER(f_unaccent(descricao)) = LOWER(f_unaccent(:descricao_json));
        ```
    *   **Resultado:**
        *   **Se encontrar:** Preencha `produto_alias_id` com o `id` retornado e `produto_oficial_id` com o `produto_id_oficial` retornado (que pode ser `NULL`).
        *   **Se não encontrar:** Prossiga para o próximo passo.

*   **2.2. Criação de Novo `produtos_aliases` (se necessário):**
    *   **Quando:** Executado apenas se o passo 2.1 não encontrou um alias.
    *   **Lógica:** Inserir um novo registro em `produtos_aliases` com os dados do JSON. O campo `produto_id_oficial` será `NULL` por padrão, pois ainda não há vínculo.
    *   **SQL:**
        ```sql
        INSERT INTO produtos_aliases (nome, descricao, unidade, tamanho, categoria)
        VALUES (:nome_produto, :descricao_json, :unidade_json, :tamanho_derivado, :categoria_json)
        RETURNING id;
        ```
    *   **Resultado:** Use o `id` retornado pela inserção para preencher a variável `produto_alias_id`.

---

### **Passo 3: Salvar Preço (Condicional)**

*   **Quando:** Executar apenas se `produto_json.preco` **não for nulo** (validado no Passo 0.1).
*   **Lógica:** Inserir o registro de preço na tabela `precos`, usando os IDs obtidos nos passos anteriores.
*   **SQL:**
    ```sql
    INSERT INTO precos (valor, produto_alias_id, supermercado_id, produto_id_oficial, data_inicio_vigencia, data_fim_vigencia)
    VALUES (
        :preco_json,
        :produto_alias_id,   -- Sempre terá um valor
        :supermercado_id,    -- Sempre terá um valor
        :produto_oficial_id, -- Pode ser NULL
        :data_inicio_vigencia,
        :data_fim_vigencia
    );
    ```

---

### **Passo 4: Gerar Sugestões de Vinculação (Condicional)**

*   **Quando:** Executar apenas se a variável `produto_oficial_id` ainda for `NULL` após o Passo 2.
*   **Lógica:** Encontrar `produtos_oficiais` que são candidatos prováveis para vincular ao `produtos_aliases` recém-processado. A busca será mais inteligente, filtrando pela categoria antes de calcular a similaridade.
*   **Como:**
    1.  **Buscar Candidatos:** Realize uma consulta em `produtos_oficiais`.
        *   **Filtro Primário:** `categoria_id = :categoria_id_resolvida` (do Passo 1.2). Isso reduz drasticamente o espaço de busca.
        *   **Filtro Secundário:** Similaridade de nome (`similarity`) acima de um limiar (ex: 0.4).
    2.  **Registrar Sugestões:** Para cada candidato encontrado, insira um registro na tabela `sugestoes_vinculo_produto`.
    *   **SQL Conceitual:**
        ```sql
        INSERT INTO sugestoes_vinculo_produto (produto_alias_id, produto_oficial_id, similaridade)
        SELECT
            :produto_alias_id,
            po.id,
            similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent(:nome_produto)))
        FROM produtos_oficiais po
        WHERE
            po.categoria_id = :categoria_id_resolvida AND
            similarity(LOWER(f_unaccent(po.nome)), LOWER(f_unaccent(:nome_produto))) > 0.4
        ORDER BY similarity DESC
        LIMIT 5
        ON CONFLICT (produto_alias_id, produto_oficial_id) DO NOTHING;
        ```

---

### **Resumo das Decisões Chave do MVP**

1.  **Validação na Entrada:** O processo é tolerante a falhas, ignorando registros sem preço e abortando apenas se faltarem dados essenciais.
2.  **Resolução de IDs é Prioridade:** O plano reconhece que os dados do JSON (strings) precisam ser convertidos em Foreign Keys (integers) antes do processamento principal.
3.  **Foco no Alias:** O coração do MVP é a criação e busca correta de `produtos_aliases`. A vinculação com `produtos_oficiais` é tratada como um processo secundário e assistido (via sugestões).
4.  **Busca de Sugestões Otimizada:** A geração de sugestões é mais performática, pois filtra pela categoria antes de realizar o cálculo de similaridade de texto, que é mais custoso.
5.  **Consistência com o Schema:** Todas as etapas, incluindo o tratamento de nulos e os tipos de dados para inserção, estão alinhadas com o `schema.sql` fornecido.
