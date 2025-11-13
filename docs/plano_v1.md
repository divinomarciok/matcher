### **Plano do Matcher: Processamento de JSONs de Produtos Recebidos (com Intervenção Humana)**

Este plano descreve o processo passo a passo para o seu serviço de backend consumir dados JSON de produtos recebidos, realizar a correspondência com `produtos_oficiais` e `produtos_aliases` existentes e salvar as informações de preço na tabela `precos`, incorporando um processo de revisão manual para a vinculação de aliases a produtos oficiais.

**Entrada:** Um único objeto JSON representando uma extração de produto (por exemplo, da sua fila).

**Exemplo de JSON:**
```json
{
  "id_extracao": 2,
  "nome_estabelecimento": "Campeão Supermercado",
  "loja_ou_filial":"Unidade Centro",
  "cidade": "Lojas Rio Verde",
  "periodo_promocao": "Validade de 14/10/2025 até 15/10/2025",
  "nome_produto": "Pão de Queijo Campeão",
  "preco": 29.9,
  "unidade": "KG",
  "quantidade": 1.0,
  "categoria": "Padaria/Congelados",
  "estado_conservacao": null, // Pode ser uma string como "Embalado"
  "descricao": null, // Ou "Peça Embalada"
  "observacao": "Limite 5 KG por cliente.",
  "confianca": 0.98
}
```

---

**Passo 0: Pré-processamento e Normalização**

*   **0.1. Extração de Datas de Vigência:**
    *   Tente extrair as datas de início e fim da string `produto_json.periodo_promocao`.
    *   **Tratamento de Erro:** Se a extração falhar ou o campo for nulo, defina `data_inicio_vigencia` e `data_fim_vigencia` como `NULL`. Não interrompa o processo.
*   **0.2. Derivação de Atributos do Produto:**
    *   **`tamanho_derivado`:** Crie uma string combinando `produto_json.quantidade` e `produto_json.unidade` (ex: "1.0 KG").
    *   **Normalização de Nomes:** Para todas as buscas futuras, os nomes de produtos e estabelecimentos serão normalizados. A normalização consiste em remover acentos e converter para minúsculas usando as funções `LOWER()` e `UNACCENT()` do PostgreSQL.
*   **0.3. Tratamento de Campos Nulos:**
    *   Converta valores `null` de `descricao` e `estado_conservacao` para strings vazias (`''`) ou trate-os como `NULL` de forma consistente nas consultas SQL para evitar erros.

---

### **Passo 1: Identificação do Supermercado (com Lógica de Rede)**

*   **Objetivo:** Obter o `id` da tabela `supermercado`, tentando primeiro identificar se ele pertence a uma `rede` existente. A criação de novas redes é um processo manual.
*   **Como:**
    1.  **Tentativa de Identificação da Rede:**
        *   Primeiro, o sistema tenta corresponder o `produto_json.nome_estabelecimento` com um nome na tabela `rede`.
        *   **Exemplo:** Se `nome_estabelecimento` for "Campeão Supermercado Loja Rio Verde", o sistema buscaria por "Campeão Supermercado" na tabela `rede`.
    2.  **Busca do Supermercado:**
        *   **Se uma `rede` for identificada:** A busca é refinada para a tabela `supermercado`, procurando por uma loja com o `rede_id` correspondente e na `cidade` correta. A parte restante do nome (ex: "Loja Rio Verde") pode ser usada para encontrar a loja específica.
        *   **Se nenhuma `rede` for identificada:** O sistema executa uma busca normalizada diretamente na tabela `supermercado` usando o `nome_estabelecimento` completo e a `cidade`.
    3.  **Verificação e Criação:**
        *   **Se um supermercado for encontrado (por qualquer um dos métodos acima):** Use o `id` retornado como `supermercado_id`.
        *   **Se nenhum supermercado for encontrado:** Insira um **novo registro apenas na tabela `supermercado`** com `produto_json.nome_estabelecimento` e `produto_json.cidade`. O campo `rede_id` ficará `NULL`. **Nenhuma nova rede será criada automaticamente.** Use o `id` gerado por esta inserção como `supermercado_id`.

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
            *   **Importante:** Vincule-o imediatamente se a busca no passo 2.1 foi bem-sucedida. O campo `produto_oficial_id` do novo alias será o `produto_oficial_id` encontrado no passo 2.1 (ou `NULL` caso contrário).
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

**API Adicional para Vinculação Manual:**

Seu projeto de backend precisará expor uma API (por exemplo, `/api/v1/link-product-alias`) que permita a um usuário:

1.  **Visualizar Sugestões Pendentes:**
    *   Consultar `sugestoes_vinculo_produto` onde `status = 'pendente'`.
    *   Fazer JOIN com `produtos_aliases` e `produtos_oficiais` para exibir detalhes do alias e do produto oficial sugerido.
2.  **Aprovar uma Sugestão:**
    *   Quando um usuário aprova uma sugestão (fornecendo `sugestao_id` ou `produto_alias_id` e `produto_oficial_id`):
        *   Atualizar `produtos_aliases.produto_id_oficial` para o `produto_oficial_id` aprovado.
        *   Atualizar `sugestoes_vinculo_produto.status` para 'aprovado' e definir `data_revisao`.
        *   (Opcional) Atualizar `precos.produto_id_oficial` para *registros de preços passados* associados a este `produto_alias_id` que atualmente têm `NULL` para `produto_id_oficial`. Isso garantiria que os preços históricos também sejam canonizados.
3.  **Rejeitar uma Sugestão:**
    *   Quando um usuário rejeita uma sugestão:
        *   Atualizar `sugestoes_vinculo_produto.status` para 'rejeitado' e definir `data_revisao`.
4.  **Vincular Manualmente (Sem Sugestão):**
    *   Permitir que um usuário selecione manualmente um `produto_alias_id` e um `produto_oficial_id` para vinculá-los diretamente, mesmo que nenhuma sugestão tenha sido feita. Isso também atualizaria `produtos_aliases.produto_id_oficial` e potencialmente criaria um registro de sugestão 'aprovado'.

---

### **Resumo das Decisões Chave (v2)**

1.  **Normalização é Padrão:** Todas as buscas baseadas em nomes (`supermercado`, `produtos_oficiais`, `produtos_aliases`) devem usar `LOWER(UNACCENT(...))` para consistência. Recomenda-se a criação de **índices funcionais** para performance.
2.  **Gestão de Supermercado Simplificada:** O sistema apenas busca ou cria supermercados. A lógica de `redes` é uma tarefa administrativa manual.
3.  **Fluxo de Match Otimizado:** A busca prioriza `produtos_oficiais` para eficiência. A busca e criação de `produtos_aliases` serve como fallback e para enriquecimento contínuo da base de dados.
4.  **Criação de Alias é Constante:** Um `produto_alias` é sempre encontrado ou criado para cada produto processado, garantindo que cada variação única seja registrada.
5.  **Sugestões Condicionais:** A geração de sugestões, que é computacionalmente mais cara, só ocorre quando estritamente necessário (quando nenhum vínculo oficial é encontrado).