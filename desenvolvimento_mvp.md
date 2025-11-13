### **Desenvolvimento do Matcher MVP: Features e Passos Técnicos**

Este documento detalha as features e os componentes técnicos necessários para implementar o `plano_mvp.md`. Ele serve como um guia para o desenvolvimento do serviço de backend (Matcher).

---

#### **1. Arquitetura Geral e Estrutura do Projeto**

Recomenda-se uma arquitetura de "Worker" que consome mensagens de uma fila. A estrutura do código pode ser dividida em módulos para separar responsabilidades.

*   **`MatcherWorker` (Serviço Principal):**
    *   Responsável por se conectar à fila, consumir mensagens e orquestrar o processo.
    *   Contém a lógica de tratamento de erros (ex: mover para dead-letter-queue).

*   **`ProductProcessor` (Orquestrador):**
    *   Contém a função principal `process(jsonData)` que executa a lógica de negócio passo a passo, conforme o plano.

*   **`Preprocessor` (Módulo de Pré-processamento):**
    *   Agrupa todas as funções de validação, limpeza e derivação de dados do JSON (Passo 0 do plano).

*   **`Repository` (Camada de Acesso a Dados):**
    *   Abstrai toda a comunicação com o banco de dados. Cada função neste módulo corresponde a uma consulta SQL específica.

---

#### **2. Checklist de Features e Tarefas de Desenvolvimento**

Abaixo estão as features mapeadas diretamente dos passos do `plano_mvp.md`.

##### **Feature 1: Consumidor da Fila e Orquestração**
*   **Tarefa 1.1:** Implementar o consumidor da fila (ex: RabbitMQ, SQS, Kafka) para receber os objetos JSON de produtos.
*   **Tarefa 1.2:** Criar a função `ProductProcessor.process(jsonData)` que será o ponto de entrada para cada mensagem.
*   **Tarefa 1.3:** Implementar a lógica de tratamento de exceções. Se qualquer etapa crítica falhar, a mensagem original deve ser logada e enviada para uma "dead-letter-queue" para análise posterior.

##### **Feature 2: Pré-processamento e Validação (Passo 0)**
*   **Tarefa 2.1:** No `Preprocessor`, criar a função `validate_input(jsonData)`.
    *   Deve checar se `nome_produto` e `nome_estabelecimento` existem.
    *   Deve retornar um status indicando se o processamento deve continuar e se o preço deve ser salvo.
*   **Tarefa 2.2:** No `Preprocessor`, criar a função `normalize_and_derive(jsonData)`.
    *   Implementa a derivação do `tamanho_derivado`.
    *   Implementa a conversão de `descricao` nula para `''`.
    *   Retorna um objeto com os dados limpos e prontos para uso.
*   **Tarefa 2.3:** No `Preprocessor`, criar a função `parse_dates(jsonData)`.
    *   Converte as strings `data_inicio` e `data_fim` para objetos `TIMESTAMP`.
    *   Trata casos de campos nulos, ausentes ou mal formatados, retornando `NULL`.

##### **Feature 3: Resolução de IDs (Passo 1)**
*   **Tarefa 3.1:** No `Repository`, criar a função `find_or_create_supermercado(nome, cidade)`.
    *   Implementa a lógica de `SELECT` (com e sem cidade) e `INSERT` se necessário.
    *   Deve ser transacional para evitar race conditions.
    *   Retorna o `supermercado_id`.
*   **Tarefa 3.2:** No `Repository`, criar a função `find_categoria_id(nome_categoria)`.
    *   Executa a busca na tabela `categoria`.
    *   Retorna o `id` ou `NULL`.
*   **Tarefa 3.3:** No `Repository`, criar a função `find_estado_conservacao_id(nome_estado)`.
    *   Executa a busca na tabela `estado_conservacao`.
    *   Retorna o `id` ou `NULL`.

##### **Feature 4: Match e Persistência de Aliases (Passo 2)**
*   **Tarefa 4.1:** No `Repository`, criar a função `find_alias(alias_data)`.
    *   Recebe os dados normalizados do alias (`nome`, `tamanho`, `unidade`, `descricao`).
    *   Executa a consulta `SELECT` exata e NULL-safe do Passo 2.1.
    *   Retorna um objeto `{ id, produto_id_oficial }` ou `NULL`.
*   **Tarefa 4.2:** No `Repository`, criar a função `create_alias(alias_data)`.
    *   Executa a consulta `INSERT ... RETURNING id` do Passo 2.2.
    *   Retorna o `id` do novo alias.

##### **Feature 5: Persistência de Preço (Passo 3)**
*   **Tarefa 5.1:** No `Repository`, criar a função `save_price(price_data)`.
    *   Recebe todos os dados necessários (`valor`, `produto_alias_id`, `supermercado_id`, etc.).
    *   Executa a consulta `INSERT` na tabela `precos`.

##### **Feature 6: Geração de Sugestões (Passo 4)**
*   **Tarefa 6.1:** No `Repository`, criar a função `generate_and_save_suggestions(data)`.
    *   Recebe `produto_alias_id`, `nome_produto` e `categoria_id`.
    *   Executa a consulta `INSERT ... SELECT ... ON CONFLICT DO NOTHING` do Passo 4.
    *   A função não precisa retornar nada, pois a lógica de `ON CONFLICT` já previne erros de duplicidade.

---

#### **3. Pseudocódigo do Orquestrador (`ProductProcessor.process`)**

```python
# Exemplo em pseudocódigo Python
class ProductProcessor:
    def __init__(self, preprocessor, repository):
        self.preprocessor = preprocessor
        self.repository = repository

    def process(self, json_data):
        # Passo 0: Pré-processamento
        validation_status = self.preprocessor.validate_input(json_data)
        if not validation_status.should_process:
            # Logar e descartar
            return

        normalized_data = self.preprocessor.normalize_and_derive(json_data)
        dates = self.preprocessor.parse_dates(json_data)

        # Passo 1: Resolução de IDs
        supermercado_id = self.repository.find_or_create_supermercado(json_data.nome_estabelecimento, json_data.cidade)
        categoria_id = self.repository.find_categoria_id(json_data.categoria)
        
        # Passo 2: Match de Alias
        alias_info = self.repository.find_alias(normalized_data)
        
        produto_alias_id = None
        produto_oficial_id = None

        if alias_info:
            produto_alias_id = alias_info.id
            produto_oficial_id = alias_info.produto_id_oficial
        else:
            produto_alias_id = self.repository.create_alias(normalized_data)
            # produto_oficial_id permanece None

        # Passo 3: Salvar Preço
        if validation_status.should_save_price:
            price_payload = {
                "valor": json_data.preco,
                "produto_alias_id": produto_alias_id,
                "supermercado_id": supermercado_id,
                "produto_id_oficial": produto_oficial_id,
                "data_inicio_vigencia": dates.start_date,
                "data_fim_vigencia": dates.end_date
            }
            self.repository.save_price(price_payload)

        # Passo 4: Gerar Sugestões
        if produto_oficial_id is None:
            suggestion_payload = {
                "produto_alias_id": produto_alias_id,
                "nome_produto": json_data.nome_produto,
                "categoria_id": categoria_id
            }
            self.repository.generate_and_save_suggestions(suggestion_payload)
            
        # Fim do processo
        return "Success"

```
