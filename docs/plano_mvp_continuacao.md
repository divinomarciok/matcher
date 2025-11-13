### **Plano de Continuação do MVP: Fase 2 - Resolução e Unificação de Aliases**

#### **1. Objetivo**

Após a implementação bem-sucedida do `plano_mvp.md` (Fase 1), o banco de dados estará sendo populado com uma representação fiel de todas as variações de produtos extraídos.

O objetivo desta **Fase 2** é criar um processo de "inteligência" que analise esses aliases e os vincule ao `produto_oficial` correto, cumprindo a visão de que `produtos_aliases` funcione como um dicionário de sinônimos para os produtos. Este processo irá identificar que "Cer Skol" e "Cerveja Skol" se referem ao mesmo produto subjacente.

#### **2. Pré-requisitos**

*   O `plano_mvp.md` deve estar implementado e em produção.
*   A tabela `produtos_aliases` deve conter uma quantidade significativa de dados coletados para que o processo de similaridade seja eficaz.

#### **3. Estratégia Geral**

Este processo não deve rodar em tempo real durante a ingestão de novos preços (para não atrasar o fluxo principal). Em vez disso, será um **processo assíncrono**, que pode ser:

*   Um **script periódico** (ex: uma cron job que roda toda noite).
*   Um conjunto de **ferramentas para curadoria manual** (uma interface de administração).
*   Uma combinação de ambos, que é a abordagem recomendada.

A estratégia central é: para cada alias ainda não vinculado a um produto oficial, o sistema buscará por outros aliases já vinculados que sejam muito similares e sugerirá a conexão.

---

### **4. Detalhamento do Processo**

O fluxo de trabalho pode ser dividido nos seguintes passos:

#### **Passo 4.1: Selecionar Aliases Candidatos**

O processo começa selecionando todos os aliases que ainda não foram vinculados a um produto oficial.

*   **Lógica:** Buscar todos os registros em `produtos_aliases` onde `produto_id_oficial` é `NULL`.
*   **SQL:**
    ```sql
    SELECT id, nome, tamanho, unidade, descricao
    FROM produtos_aliases
    WHERE produto_id_oficial IS NULL;
    ```
    Isso nos dá a lista de trabalho de aliases que precisam ser "resolvidos".

#### **Passo 4.2: Encontrar Correspondências por Similaridade**

Para cada alias candidato do passo anterior, o sistema buscará por correspondências prováveis na própria tabela `produtos_aliases`.

*   **Lógica:** A busca por correspondências deve levar em conta múltiplos fatores para ser confiável:
    1.  **Alta Similaridade de Nome:** O nome do alias candidato deve ser muito parecido com o de outros aliases.
    2.  **Compatibilidade de Tamanho:** O `tamanho` deve ser idêntico ou compatível. Isso evita que "Coca-Cola 2L" seja confundido com "Coca-Cola 350ml".
    3.  **Priorizar Aliases Já Resolvidos:** A melhor correspondência é um alias que já possui um `produto_id_oficial` válido.

*   **SQL Conceitual (a ser executado para cada alias candidato):**
    ```sql
    SELECT
        pa.id as alias_correspondente_id,
        pa.nome as alias_correspondente_nome,
        pa.produto_id_oficial,
        similarity(pa.nome, :nome_do_alias_candidato) as similaridade
    FROM
        produtos_aliases pa
    WHERE
        -- Regra 1: A similaridade do nome deve ser alta
        similarity(pa.nome, :nome_do_alias_candidato) > 0.7 -- Limiar ajustável
        -- Regra 2: O tamanho deve ser o mesmo
        AND pa.tamanho = :tamanho_do_alias_candidato
        -- Regra 3: Priorizar aliases que já têm um vínculo oficial
        AND pa.produto_id_oficial IS NOT NULL
        -- Regra 4: Não comparar um alias com ele mesmo
        AND pa.id != :id_do_alias_candidato
    ORDER BY
        similaridade DESC
    LIMIT 5; -- Limita o número de sugestões
    ```

#### **Passo 4.3: Ação - Unificação (Automática vs. Sugerida)**

Com uma lista de correspondências prováveis, o sistema precisa agir. A abordagem mais segura é começar com sugestões para revisão humana.

*   **Ação Recomendada (Interface de Curadoria Humana):**
    1.  **Armazenar Sugestão:** O sistema insere as correspondências encontradas em uma tabela como `sugestoes_unificacao_alias` ou as apresenta diretamente em uma interface de administração.
    2.  **Interface de Admin:** Um operador visualiza uma tela simples:
        *   **Alias a Resolver:** "Cer Skol" (ID: 123)
        *   **Sugestão:** "Este alias parece ser o mesmo que 'Cerveja Skol' (ID: 88), que está vinculado ao Produto Oficial 'Cerveja Pilsen' (ID Oficial: 45)."
        *   **Ações:** Botões [Aprovar Vinculação], [Rejeitar], [Vincular a outro ID...].
    3.  **Executar Ação:** Se o operador clicar em [Aprovar Vinculação], o sistema executa o update:
        ```sql
        UPDATE produtos_aliases SET produto_id_oficial = 45 WHERE id = 123;
        ```

*   **Ação Avançada (Unificação Automática - para o futuro):**
    *   Após a análise de milhares de unificações manuais, será possível identificar padrões de alta confiança.
    *   Poderia ser criada uma regra: "SE a similaridade for > 0.95 E o tamanho for idêntico, execute a unificação automaticamente."
    *   **Risco:** Esta abordagem é mais rápida, mas sempre carrega o risco de erros. Deve ser implementada com cuidado e logs detalhados.

---

### **5. Resumo do Fluxo da Fase 2**

1.  Um processo agendado é iniciado.
2.  Ele busca todos os `produtos_aliases` com `produto_id_oficial` nulo.
3.  Para cada alias, ele procura por "irmãos" muito similares que já foram vinculados a um produto oficial.
4.  As melhores correspondências são salvas como sugestões.
5.  Uma interface de administração permite que um humano aprove ou rejeite essas sugestões de forma rápida e eficiente.
6.  Com o tempo, o número de aliases não resolvidos diminuirá, e a base de dados se tornará cada vez mais inteligente e interconectada.
