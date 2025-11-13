### **Plano do Matcher v2: Processamento Otimizado de JSONs de Produtos**

Este plano revisado descreve um processo mais eficiente e robusto para o serviço de backend, incorporando as melhorias discutidas. O foco está em otimizar a busca por produtos e simplificar a gestão de supermercados.

**Entrada:** Um único objeto JSON representando uma extração de produto.

**Exemplo de JSON:**
```json
{"id_panfleto": "963f7799-cd3d-4662-8526-00a0bc99cf66", "nome_estabelecimento": "Supermercados Tradição", "cidade": null, "periodo_promocao": null, "nome_produto": "Corte Americano do Acém com Osso", "preco": 17.99, "unidade": "KG", "quantidade": 1.0, "categoria": "Carnes", "estado_conservacao": "Resfriado", "descricao": "Preço normal R$ 22,90/kg. Preço Clube R$ 17,99/kg.", "observacao": "Preço especial para membros do Clube de Descontos Tradição.", "confianca": 0.98}
```

---

### **Passo 0: Pré-processamento e Normalização**

*   **0.1. Extração de Datas de Vigência:**
    *   Tente extrair as datas de início e fim da string `produto_json.periodo_promocao`.
    *   **Tratamento de Erro:** Se a extração falhar ou o campo for nulo, defina `data_inicio_vigencia` e `data_fim_vigencia` como `NULL`. Não interrompa o processo.

*   **0.2. Derivação de Atributos do Produto:**
    *   **`tamanho_derivado`:** Crie uma string combinando `produto_json.quantidade` e `produto_json.unidade` (ex: "1.0 KG").
    *   **Normalização de Nomes:** Para todas as buscas futuras, os nomes de produtos e estabelecimentos serão normalizados. A normalização consiste em remover acentos e converter para minúsculas usando as funções `LOWER()` e `UNACCENT()` do PostgreSQL.

*   **0.3. Tratamento de Campos Nulos:**
    *   Converta valores `null` de `descricao` e `estado_conservacao` para strings vazias (`''`) ou trate-os como `NULL` de forma consistente nas consultas SQL para evitar erros.

---

### **Passo 1: Identificação do Supermercado (Lógica Simplificada)**

*   **Objetivo:** Obter o `id` da tabela `supermercado`. A criação de redes e a vinculação de lojas serão feitas manualmente em um processo posterior.
*   **Como:**
    1.  **Consulta Normalizada:** Procure na tabela `supermercado` por um registro onde o nome e a cidade correspondam aos dados do JSON, usando a normalização.
        ```sql
        SELECT id FROM supermercado
        WHERE LOWER(UNACCENT(nome)) = LOWER(UNACCENT(:nome_estabelecimento))
          AND LOWER(UNACCENT(cidade)) = LOWER(UNACCENT(:cidade));
        ```
    2.  **Verificação:**
        *   **Se encontrar:** Use o `id` retornado como `supermercado_id`.
        *   **Se não encontrar:** Insira um novo registro na tabela `supermercado` com `produto_json.nome_estabelecimento` e `produto_json.cidade`. Use o `id` gerado por esta inserção como `supermercado_id`.

---

### **Passo 2: Match do Produto (Fluxo Otimizado)**

Este passo combina a busca em produtos oficiais e aliases em uma sequência lógica para encontrar o `produto_oficial_id` da forma mais eficiente possível.

*   **Variáveis de Controle:** `produto_oficial_id` (inicia como `NULL`), `alias_id` (inicia como `NULL`).

*   **2.1. Busca Direta em `produtos_oficiais` (Alta Confiança):**
    *   **Objetivo:** Tentar encontrar uma correspondência direta e de alta confiança primeiro.
    *   **Como:** Realize uma busca em `produtos_oficiais` com critérios estritos:
        *   Similaridade de nome normalizado acima de um limiar alto (ex: `similarity > 0.8`).
        *   Correspondência **exata** com o `tamanho_derivado`.
    *   **Resultado:**
        *   **Se encontrar:** Atribua o ID encontrado à variável `produto_oficial_id`. O processo de match do produto está praticamente concluído.

*   **2.2. Busca ou Criação em `produtos_aliases`:**
    *   **Objetivo:** Encontrar um alias existente ou criar um novo para representar o produto extraído.
    *   **Como:** Realize uma busca **exata** na tabela `produtos_aliases` por um registro que corresponda a todos os atributos do produto no JSON (`nome`, `unidade`, `tamanho_derivado`, `descricao`, etc.).
    *   **Resultado:**
        *   **Se encontrar um alias existente:**
            *   Use o `id` dele como `alias_id`.
            *   Se o `produto_oficial_id` da sua variável ainda for `NULL`, verifique se este alias já está vinculado a um produto oficial (`produtos_aliases.produto_id_oficial`) e, em caso afirmativo, use esse ID.
        *   **Se não encontrar um alias (produto novo para o sistema):**
            *   Insira um novo registro em `produtos_aliases` com todos os atributos do JSON.
            *   **Importante:** Vincule-o imediatamente se a busca no passo 2.1 foi bem-sucedida. O campo `produto_id_oficial` do novo alias será o `produto_oficial_id` encontrado no passo 2.1 (ou `NULL` caso contrário).
            *   Use o `id` gerado por esta inserção como `alias_id`.

---

### **Passo 3: Gerar Sugestões de Vinculação (Condicional)**

*   **Objetivo:** Se, após o Passo 2, o `produto_oficial_id` ainda for `NULL`, o sistema deve encontrar e registrar produtos oficiais candidatos para revisão humana.
*   **Quando Executar:** Apenas se `produto_oficial_id` for `NULL`.
*   **Como:**
    1.  **Buscar Candidatos:** Realize uma consulta em `produtos_oficiais` usando uma combinação de:
        *   **Correspondência Fuzzy no Nome Normalizado:** `LOWER(UNACCENT(po.nome)) % LOWER(UNACCENT(:nome_produto_alias))`
        *   **Correspondência Exata no `tamanho`:** `po.tamanho = :tamanho_derivado`
        *   **Limiar de Similaridade:** `similarity(...) > :threshold` (ex: 0.6)
    2.  **Registrar Sugestões:** Para cada candidato encontrado, insira um registro na tabela `sugestoes_vinculo_produto`. Use `ON CONFLICT DO NOTHING` para evitar duplicatas.
    *   **SQL Conceitual:**
        ```sql
        INSERT INTO sugestoes_vinculo_produto (produto_alias_id, produto_oficial_id, similaridade)
        SELECT
            :alias_id,
            po.id,
            similarity(LOWER(UNACCENT(po.nome)), LOWER(UNACCENT(:nome_produto_alias)))
        FROM produtos_oficiais po
        WHERE
            po.tamanho = :tamanho_derivado AND
            LOWER(UNACCENT(po.nome)) % LOWER(UNACCENT(:nome_produto_alias)) AND
            similarity(LOWER(UNACCENT(po.nome)), LOWER(UNACCENT(:nome_produto_alias))) > 0.6
        ORDER BY similarity DESC
        LIMIT 10
        ON CONFLICT (produto_alias_id, produto_oficial_id) DO NOTHING;
        ```

---

### **Passo 4: Salvar Preço**

*   **Objetivo:** Inserir o registro de preço final na tabela `precos`.
*   **Como:**
    1.  Use o `supermercado_id` do Passo 1.
    2.  Use o `alias_id` do Passo 2. Este campo **sempre** terá um valor.
    3.  Use o `produto_oficial_id` final obtido no Passo 2 (que pode ser `NULL`).
    4.  Use os demais dados do JSON (`preco`, `data_inicio_vigencia`, `data_fim_vigencia`).
*   **SQL (Conceitual):**
    ```sql
    INSERT INTO precos (valor, produto_id_oficial, produto_alias_id, supermercado_id, data_inicio_vigencia, data_fim_vigencia)
    VALUES (
        :preco_json,
        :produto_oficial_id, -- Será NULL se não vinculado
        :alias_id,           -- Sempre terá um valor
        :supermercado_id,
        :data_inicio_vigencia,
        :data_fim_vigencia
    );
    ```

---

### **API de Vinculação Manual**

*   A necessidade de uma API para visualizar sugestões e realizar a vinculação manual (`aprovar`, `rejeitar`, `vincular`) permanece inalterada.

---

### **Resumo das Decisões Chave (v2)**

1.  **Normalização é Padrão:** Todas as buscas baseadas em nomes (`supermercado`, `produtos_oficiais`, `produtos_aliases`) devem usar `LOWER(UNACCENT(...))` para consistência. Recomenda-se a criação de **índices funcionais** para performance.
2.  **Gestão de Supermercado Simplificada:** O sistema apenas busca ou cria supermercados. A lógica de `redes` é uma tarefa administrativa manual.
3.  **Fluxo de Match Otimizado:** A busca prioriza `produtos_oficiais` para eficiência. A busca e criação de `produtos_aliases` serve como fallback e para enriquecimento contínuo da base de dados.
4.  **Criação de Alias é Constante:** Um `produto_alias` é sempre encontrado ou criado para cada produto processado, garantindo que cada variação única seja registrada.
5.  **Sugestões Condicionais:** A geração de sugestões, que é computacionalmente mais cara, só ocorre quando estritamente necessário (quando nenhum vínculo oficial é encontrado).
