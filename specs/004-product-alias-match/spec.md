## Especificação da Funcionalidade: 004-Product-Alias-Match

### 1. Visão Geral

Esta especificação detalha a fase de "Match, Vinculação e Persistência do Produto" do MVP do Matcher. O foco principal é priorizar a identificação e vinculação com um `produto_oficial` existente o mais cedo possível no fluxo, para facilitar a agregação e comparação de preços. Caso um `produto_oficial` não seja diretamente identificado, o sistema buscará ou criará um `produto_alias`. O registro de preço será vinculado ao ID mais específico disponível (oficial ou alias).

### 2. Objetivo

Garantir que os registros de extração de produtos recebidos sejam processados para:
1.  Identificar e vincular a um `produto_oficial` existente, se possível, usando critérios de nome e tamanho (e similaridade).
2.  Se um `produto_oficial` for encontrado, salvar o preço diretamente vinculado a ele.
3.  Caso contrário, identificar ou criar um `produto_alias` que represente a variação do produto.
4.  Se um `produto_alias` for usado, o preço será vinculado a ele (e ao `produto_oficial` que ele já possa ter vinculado).
//// 5. Preparar o sistema para a geração de sugestões de vinculação para `produtos_oficiais` quando um link direto não for estabelecido para um `produto_alias`. // Funcionalidade atualmente desativada. Será ativada futuramente com melhorias.

### 3. Dependências

*   **Input:** Um objeto JSON de produto pré-processado, incluindo atributos derivados (`tamanho_derivado`) e chaves estrangeiras resolvidas (`supermercado_id`, `categoria_id`, `estado_conservacao_id`) das etapas anteriores (Passo 0 e Passo 1).
*   **Database Schema:** Relaciona-se com `produtos_oficiais`, `produtos_aliases`, `precos`, `supermercado`, `categoria` e `estado_conservacao`.
*   **Funções:** `LOWER(f_unaccent(text))` para comparações de texto que ignoram maiúsculas/minúsculas e acentos. A função `similarity()` (requer a extensão `pg_trgm` no PostgreSQL) para comparação de similaridade de texto.

### 4. Fluxo do Processo: Match, Vinculação e Persistência do Produto

Esta fase é executada após a validação inicial, pré-processamento e resolução de IDs.

#### 4.1. Inicialização de Variáveis de Controle

Inicialize as seguintes variáveis para gerenciar os IDs do produto durante o processo:

*   `produto_oficial_id_para_preco`: `NULL` (Armazenará o ID do `produto_oficial` a ser usado na inserção do preço).
*   `produto_alias_id_para_preco`: `NULL` (Armazenará o ID do `produto_alias` a ser usado na inserção do preço).

#### 4.2. Busca Prioritária por `produtos_oficiais`

**Objetivo:** Tentar identificar um `produto_oficial` diretamente, usando critérios rigorosos.

*   **Lógica:** Realizar uma busca na tabela `produtos_oficiais` utilizando o nome do produto e o tamanho derivado.
    1.  **Busca Exata:**
        *   **Critério:** `nome` (normalizado) e `tamanho` (exato).
        *   **SQL (Conceitual):**
            ```sql
            SELECT id
            FROM produtos_oficiais
            WHERE LOWER(f_unaccent(nome)) = LOWER(f_unaccent(:nome_produto_json))
              AND tamanho = :tamanho_derivado;
            ```
    2.  **Busca por Alta Similaridade (se a busca exata não retornar resultados):**
        *   **Critério:** `nome` (normalizado, com `similarity > 0.8` - limiar de alta similaridade) e `tamanho` (exato).
        *   **SQL (Conceitual):**
            ```sql
            SELECT id
            FROM produtos_oficiais
            WHERE similarity(LOWER(f_unaccent(nome)), LOWER(f_unaccent(:nome_produto_json))) > 0.8
              AND tamanho = :tamanho_derivado
            ORDER BY similarity DESC
            LIMIT 1;
            ```
            *   **Nota:** O limiar de `0.8` é um exemplo e pode ser ajustado. A função `similarity()` requer a extensão `pg_trgm`.
*   **Resultado:**
    *   Se um `produto_oficial` for encontrado em qualquer uma das buscas, `produto_oficial_id_para_preco` é preenchido com o `id` correspondente. Caso contrário, permanece `NULL`.

#### 4.3. Processamento Condicional de `produtos_aliases`

**Objetivo:** Se nenhum `produto_oficial` foi encontrado diretamente, buscar ou criar um `produto_alias`.

*   **Condição:** Este passo é executado **apenas se `produto_oficial_id_para_preco` for `NULL`** após o Passo 4.2.
*   **Lógica:**
    1.  **Busca por `produtos_aliases` Existente:**
        *   **Critério:** `nome` (normalizado).
        *   **SQL (Conceitual):**
            ```sql
            SELECT id, produto_id_oficial
            FROM produtos_aliases
            WHERE nome_lower = :nome_produto_json_normalized;
    2.  **Processamento do Alias:**
        *   **Se um `produto_alias` for encontrado:**
            *   `produto_alias_id_para_preco` é definido com o `id` do alias encontrado.
            *   `produto_oficial_id_para_preco` é definido com o `produto_id_oficial` já existente no alias encontrado (que pode ser `NULL`).
        *   **Se nenhum `produto_alias` for encontrado:**
            *   **Criação de Novo `produtos_aliases`:**
                *   Um novo registro é inserido na tabela `produtos_aliases`.
                *   O campo `produtos_aliases.produto_id_oficial` será `NULL` (pois não encontramos um oficial diretamente).
                *   **SQL (Conceitual):**
                    ```sql
                    INSERT INTO produtos_aliases (nome, descricao, unidade, tamanho, categoria, produto_id_oficial)
                    VALUES (
                        :nome_produto_json,
                        COALESCE(:descricao_json, ''), -- Tratando NULL como string vazia
                        :unidade_json,
                        :tamanho_derivado,
                        :categoria_json,
                        NULL -- Nenhum produto oficial encontrado diretamente
                    )
                    RETURNING id;
                    ```
                *   `produto_alias_id_para_preco` é definido com o `id` retornado pela inserção.
                *   `produto_oficial_id_para_preco` permanece `NULL`.

#### 4.4. Salvar Preço (Condicional)

**Objetivo:** Persistir as informações de preço, vinculando-as ao ID mais específico disponível.

*   **Condição:** Executar apenas se `preco_json` **não for nulo** (validado no Passo 0.1).
*   **Lógica:** Inserir o registro de preço na tabela `precos`, utilizando os IDs resolvidos.
    *   **Validação:** Pelo menos um dos campos `produto_alias_id_para_preco` ou `produto_oficial_id_para_preco` deve ser não `NULL`. Se ambos forem `NULL`, isso indica um erro no fluxo e o registro de preço não deve ser salvo.
*   **SQL (Conceitual):**
    ```sql
    INSERT INTO precos (valor, supermercado_id, data_inicio_vigencia, data_fim_vigencia,
                        produto_alias_id, produto_id_oficial)
    VALUES (
        :preco_json,
        :supermercado_id,
        :data_inicio_vigencia,
        :data_fim_vigencia,
        :produto_alias_id_para_preco,   -- Pode ser NULL
        :produto_oficial_id_para_preco  -- Pode ser NULL
    );
    ```

//// 4.5. Geração de Sugestões de Vinculação (Condicional)
////
//// **Objetivo:** Encontrar `produtos_oficiais` candidatos para vincular ao `produto_alias` quando um vínculo oficial não foi estabelecido automaticamente.
////
//// *   **Condição:** Executar apenas se `produto_oficial_id_para_preco` for `NULL` **E** `produto_alias_id_para_preco` **não for `NULL`** após o Passo 4.4.
//// *   **Lógica:** Conforme o "Passo 4" original do plano MVP, buscar candidatos em `produtos_oficiais` filtrando por categoria e similaridade de nome, e registrar sugestões na tabela `sugestoes_vinculo_produto`.
//// Atualmente esta funcionalidade está comentada no código e, portanto, inativa. Será ativada futuramente com melhorias.
////
//// //

### 5. Tratamento de Erros

*   **`nome_produto` ou `nome_estabelecimento` ausentes:** Registros devem ser descartados ou movidos para uma fila de erros (tratado no Passo 0.1).
*   **`preco` ausente:** A etapa de salvamento de preço (Passo 4.4) será ignorada, mas o match/criação do alias e a tentativa de vinculação oficial prosseguirão (tratado no Passo 0.1).
*   **`produto_alias_id_para_preco` e `produto_oficial_id_para_preco` ambos `NULL` no Passo 4.4:** Indica uma falha crítica na identificação do produto. O registro de preço não deve ser salvo e o evento deve ser logado ou movido para uma fila de erros.
*   **Erros de Banco de Dados:** Mecanismos padrão de tratamento de erros devem estar em vigor para falhas de execução SQL (ex: problemas de conexão, violações de restrição).

### 6. Considerações Futuras

*   **Limiar de Similaridade:** O limiar de `0.8` para `similarity()` é um ponto de partida e deve ser ajustado com base em testes e na qualidade dos dados.
*   **Extensão `pg_trgm`:** A disponibilidade e configuração da extensão `pg_trgm` no PostgreSQL são cruciais para a funcionalidade de similaridade.
//// *   **Intervenção Humana:** A geração de sugestões (Passo 4.5) é fundamental para o processo de agregação de preços, permitindo que um operador humano revise e confirme os vínculos com `produtos_oficiais` quando o match automático não for conclusivo. // Funcionalidade atualmente desativada. Será ativada futuramente com melhorias.
*   **Concorrência:** Considerar o gerenciamento de transações para inserções/atualizações concorrentes.
*   **Performance:** Monitorar o desempenho das consultas, especialmente as de similaridade, e otimizar índices.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consumir mensagem válida da fila (Priority: P1)

Como um desenvolvedor, eu quero que o `MatcherWorker` consuma uma mensagem com JSON válido da fila e a encaminhe para o `ProductProcessor`, para que o fluxo de processamento de ponta-a-ponta seja estabelecido.

**Why this priority**: Esta é a funcionalidade principal do serviço. Sem ela, nenhum processamento pode ocorrer. É o primeiro passo para um sistema funcional.

**Independent Test**: Pode ser testado publicando uma mensagem JSON válida em uma fila de teste e verificando se os logs da aplicação mostram que a mensagem foi recebida e registrada pela aplicação.

**Acceptance Scenarios**:

1.  **Given** uma mensagem com um JSON de produto válido está na fila,
    **When** o `MatcherWorker` processa a mensagem,
    **Then** o conteúdo do JSON deve ser registrado (logged) pela aplicação.
2.  **Given** a fila está vazia,
    **When** o `MatcherWorker` está ativo,
    **Then** o serviço deve continuar escutando por novas mensagens sem erros.

---

### User Story 2 - Tratar mensagem com JSON inválido (Priority: P2)

Como um desenvolvedor, eu quero que o `MatcherWorker` identifique mensagens que não contêm um JSON válido, as mova para uma "dead-letter queue" (DLQ) e registre um erro, para que mensagens malformadas não quebrem o processamento e possam ser analisadas posteriormente.

**Why this priority**: Garante a robustez do serviço, prevenindo falhas e perda de dados devido a mensagens malformadas.

**Independent Test**: Pode ser testado publicando uma string que não é um JSON válido na fila de teste. A verificação consiste em confirmar que a mensagem apareceu na DLQ e que um erro foi registrado nos logs.

**Acceptance Scenarios**:

1.  **Given** uma mensagem contendo uma string que não é um JSON válido está na fila,
    **When** o `MatcherWorker` tenta processar a mensagem,
    **Then** a mensagem original deve ser enviada para a dead-letter queue.
2.  **Given** uma mensagem contendo uma string que não é um JSON válido está na fila,
    **When** o `MatcherWorker` tenta processar a mensagem,
    **Then** um erro indicando "JSON inválido" deve ser registrado nos logs da aplicação.

### Requirements *(mandatory)*

### Functional Requirements

-   **FR-001**: O sistema DEVE garantir que a coluna `nome_lower` seja preenchida com a versão em minúsculas e sem acentos do campo `nome` para `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` em todas as operações de inserção.
-   **FR-002**: O sistema DEVE garantir que as operações de busca por nome para `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` utilizem a coluna `nome_lower` para comparação.
//// -   **FR-003**: O sistema DEVE utilizar a coluna `nome_lower` para comparações de similaridade (`pg_trgm`) ao realizar o matching de `produtos_aliases` com `produtos_oficiais`. // Funcionalidade atualmente desativada. Será ativada futuramente com melhorias.
-   **FR-004**: O sistema DEVE incluir uma função utilitária para normalizar strings (converter para minúsculas e remover acentos).
-   **FR-005**: O sistema DEVE ser resiliente a condições de corrida ao criar supermercados. Se duas chamadas simultâneas tentarem criar um supermercado com o mesmo nome, apenas um registro deve ser criado, e ambas as chamadas devem retornar o ID do mesmo registro único.

### Key Entities *(include if feature involves data)*

-   **produtos_oficiais**: Campo `nome_lower` para nome normalizado.
-   **produtos_aliases**: Campo `nome_lower` para nome normalizado.
-   **supermercado**: Campo `nome_lower` para nome normalizado.
-   **categoria**: Campo `nome_lower` para nome normalizado.

## Success Criteria *(mandatory)*

### Measurable Outcomes

-   **SC-001**: Todas as novas inserções em `produtos_oficiais`, `produtos_aliases`, `supermercado` e `categoria` preenchem corretamente a coluna `nome_lower` com o valor normalizado.
-   **SC-002**: As consultas de busca por nome nos objetos mencionados anteriormente utilizam a coluna `nome_lower` para comparação.
//// -   **SC-003**: A função de matching de `produtos_aliases` com `produtos_oficiais` utiliza as colunas `nome_lower` para cálculo de similaridade. // Funcionalidade atualmente desativada. Será ativada futuramente com melhorias.
-   **SC-004**: Redução de X% no tempo de execução de consultas de busca por nome (se possível medir).
