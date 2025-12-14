# Fluxo do Processamento de Produtos no Matcher

O serviço `matcher` é responsável por consumir dados de produtos de uma fila, validá-los, normalizá-los, resolver IDs de entidades relacionadas no banco de dados, tentar vincular os produtos a entradas de produtos oficiais, criar aliases se necessário e persistir as informações de preço. Ele também gerencia o log e o tratamento de erros.

A seguir, um detalhamento do fluxo de processamento de produtos:

## 1. Consumo da Fila e Validação Inicial (`src/matcher-worker.js`)

*   **Ponto de Entrada**: O arquivo `src/matcher-worker.js` é o ponto de entrada principal, responsável por iniciar a conexão com uma fila RabbitMQ (`products.processed`).
*   **Gerenciamento de Conexão**: Lida com o estabelecimento da conexão, reconexão automática com backoff exponencial em caso de desconexões e registro de erros.
*   **Recepção de Mensagens**: Escuta continuamente por mensagens na fila `products.processed`.
*   **Parsing Inicial da Mensagem**: Ao receber uma mensagem, tenta fazer o parsing do seu conteúdo como JSON.
    *   **JSON Válido**: Se bem-sucedido, os dados JSON desserializados são passados para o `ProductProcessor` para processamento posterior. A mensagem é então confirmada (`channel.ack`).
    *   **JSON Inválido**: Se `JSON.parse()` falhar (ex: JSON malformado), um erro é registrado. A mensagem é então rejeitada (`channel.nack`) sem ser reenfileirada, sendo enviada para uma Dead Letter Queue (DLQ) para mensagens inválidas (`products.processed.dlq`).

## 2. Orquestração do Processamento de Produtos (`src/product-processor.js`)

O `ProductProcessor` orquestra a lógica de negócio central para cada JSON de produto recebido.

*   **Entrada**: Dados JSON desserializados para um produto.
*   **2.1. Validação de Entrada (`Preprocessor.validateInput`)**
    *   **Propósito**: Verifica a presença de campos críticos necessários para o processamento.
    *   **Lógica**: Verifica se `nome_produto` e `nome_estabelecimento` estão presentes e são "truthy". Também determina se `preco` está disponível para ser salvo.
    *   **Resultado**:
        *   `shouldProcess = true`: O processamento continua.
        *   `shouldProcess = false`: O processamento é interrompido. Um aviso é registrado ("Processamento interrompido devido a validação falha."), e o `ProductProcessor` retorna antecipadamente.
*   **2.2. Normalização e Derivação de Dados (`Preprocessor.normalizeAndDerive`)**
    *   **Propósito**: Limpa e padroniza os dados de entrada e deriva novos atributos úteis.
    *   **Lógica**:
        *   **`tamanho_derivado`**: Derivado de `tamanho` se presente. Se não, é concatenado de `quantidade` e `unidade`. Assume `null` se nenhum for suficiente.
        *   **`descricao`**: Converte `descricao` nula ou indefinida para uma string vazia (`''`).
        *   **Datas (`data_inicio_vigencia`, `data_fim_vigencia`)**: Faz o parsing de `data_inicio` e `data_fim` (formato esperado `YYYY-MM-DD`) para objetos `Date`. Se o parsing falhar ou o campo estiver ausente, assume `null`.
        *   **Outros Campos**: Todos os outros campos do `jsonData` original são passados adiante.
    *   **Resultado**: Um objeto `normalizedData` pronto para interações com o banco de dados.
*   **2.3. Resolução de IDs (Chamadas ao `Repository`)**
    *   **Propósito**: Resolve os IDs de chave estrangeira necessários para persistir as informações de produto e preço, garantindo consistência e integridade referencial dos dados.
    *   **Chamadas**:
        *   `supermercadoId = await Repository.findOrCreateSupermercado(normalizedData.nome_estabelecimento, normalizedData.cidade)`: Encontra um supermercado existente pelo nome (case-insensitive, sem acentos) ou cria um novo, retornando seu ID. Lida com condições de corrida durante a criação.
        *   `categoriaId = await Repository.findCategoriaId(normalizedData.categoria)`: Encontra o ID para o nome de categoria fornecido (case-insensitive, sem acentos).
        *   `estadoConservacaoId = await Repository.findEstadoConservacaoId(normalizedData.estado_conservacao)`: Encontra o ID para o nome do estado de conservação fornecido (case-sensitive).
    *   **Resultado**: `supermercadoId`, `categoriaId`, `estadoConservacaoId` são obtidos.
*   **2.4. Matching de Produtos e Gerenciamento de Alias (Lógica Central - Chamadas ao `Repository`)**
    *   **Propósito**: Tenta vincular os dados do produto de entrada a um `produto_oficial` (produto oficial) existente ou gerencia um `produto_alias` (alias de produto).
    *   **Variáveis**:
        *   `produtoOficialIdParaPreco`: Armazenará o ID do `produto_oficial` para vincular o preço.
        *   `produtoAliasIdParaPreco`: Armazenará o ID do `produto_alias` para vincular o preço.
    *   **Fluxo**:
        1.  **Busca Prioritária por `produtos_oficiais` (`Repository.findOfficialProduct`)**:
            *   Tenta encontrar um produto oficial pelo `nome_produto` (normalizado) e `tamanho_derivado`.
            *   **Correspondência Exata**: Primeiro, uma correspondência exata é tentada usando `nome_lower` e `tamanho`.
            *   **Correspondência por Alta Similaridade**: Se nenhuma correspondência exata for encontrada, uma busca usando `similarity(nome_lower, ...)` (`pg_trgm`) com um alto limiar (ex: `> 0.8`) é realizada.
            *   **Resultado**: Se um produto oficial for encontrado, `produtoOficialIdParaPreco` é definido.
        2.  **Processamento Condicional de `produtos_aliases` (`Repository.findOrCreateProductAlias`)**:
            *   **Condição**: Executado *apenas se* `produtoOficialIdParaPreco` ainda for `null` após a etapa anterior.
            *   **Lógica**:
                *   Tenta encontrar um `produto_alias` existente usando `nome_produto` (normalizado), `tamanho_derivado` e `descricao` (normalizada para `''` se nula).
                *   Se encontrado: `produtoAliasIdParaPreco` é definido para o ID do alias encontrado, e `produtoOficialIdParaPreco` é atualizado com o `produto_id_oficial` *já vinculado ao alias encontrado* (que ainda pode ser `null`).
                *   Se não encontrado: Um novo `produto_alias` é criado (`Repository.createProductAlias`). `produtoAliasIdParaPreco` é definido para o ID do novo alias. O novo alias inicialmente tem `produto_id_oficial = NULL`.
*   **2.5. Persistência de Preço (`Repository.savePrice`)**
    *   **Condição**: Executado *apenas se* `normalizedData.preco` não for nulo ou indefinido.
    *   **Validação**: Antes de salvar, verifica se *pelo menos um* de `produtoAliasIdParaPreco` ou `produtoOficialIdParaPreco` não é `null`.
        *   Se ambos forem `null`, um erro crítico é registrado ("Falha crítica: Ambos produto_alias_id_para_preco e produto_oficial_id_para_preco são NULL. Preço não será salvo."), e o preço não é salvo.
    *   **Lógica**: Insere um novo registro na tabela `precos`, vinculando-o ao `supermercadoId` resolvido, `data_inicio_vigencia`, `data_fim_vigencia`, e ao ID de produto mais específico disponível (`produtoAliasIdParaPreco` e/ou `produtoOficialIdParaPreco`).
*   **2.6. Geração Condicional de Sugestões (`Repository.generateLinkingSuggestions`, `Repository.saveLinkingSuggestion`)**
    *   **Condição**: Executado *apenas se* `produtoOficialIdParaPreco` for `null` **E** `produtoAliasIdParaPreco` **não for `null`** após a persistência do preço. Isso indica que um alias foi criado/usado, mas não vinculado a um produto oficial.
    *   **Lógica**:
        *   `Repository.generateLinkingSuggestions`: Encontra `produtos_oficiais` candidatos para vinculação com base na categoria e similaridade do `nome_produto`.
        *   Para cada sugestão, `Repository.saveLinkingSuggestion` a persiste em `sugestoes_vinculo_produto`, registrando o `produto_alias_id`, o `produto_oficial_id` sugerido e a pontuação de similaridade.

## 3. Camada de Acesso a Dados (`src/repository.js`, `src/db.js`, `src/utils.js`)

O módulo `Repository` abstrai todas as interações com o banco de dados.

*   **`src/db.js`**: Gerencia o pool de conexões PostgreSQL usando `pg`. Fornece métodos `query` e `getClient` para operações de banco de dados e `closePool` para encerramento gracioso.
*   **`src/utils.js`**: Contém funções utilitárias, principalmente `normalizeName(name)`, que converte uma string para minúsculas e remove acentos usando a biblioteca `unaccent`.
*   **`src/repository.js`**: Contém métodos específicos para interagir com várias tabelas:
    *   `findOrCreateSupermercado(nome, cidade)`: Lida com inserções concorrentes (código de erro `23505`) para a tabela `supermercado`, registrando a ação 'create_supermercado'. Utiliza `nome_lower`.
    *   `findOfficialProduct(nomeProduto, tamanho)`: Busca em `produtos_oficiais` usando `nome_lower` para correspondências exatas e por similaridade (requer `pg_trgm`).
    *   `findOrCreateProductAlias(nome, descricao, unidade, tamanho, categoria)`: Encontra ou cria uma entrada em `produtos_aliases`, lidando com condições de corrida. Utiliza `nome_lower`.
    *   `savePrice(...)`: Insere na tabela `precos`.
    *   `generateLinkingSuggestions(nomeProdutoAlias, categoriaAlias)`: Encontra potenciais `produtos_oficiais` para vinculação com base na categoria e similaridade de `nome_lower`.
    *   `saveLinkingSuggestion(...)`: Persiste as sugestões de vinculação geradas.
    *   `findCategoriaId(nomeCategoria)`: Recupera o ID da categoria usando `nome_lower`.
    *   `findEstadoConservacaoId(nomeEstado)`: Recupera o ID do estado de conservação (utiliza o campo `nome` original, não `nome_lower`).
    *   `createProdutoOficial(produto)`: Insere um novo registro em `produtos_oficiais`, preenchendo `nome_lower`.
    *   `createCategoria(nome, descricao)`: Insere um novo registro em `categoria`, preenchendo `nome_lower`.
    *   `closePool()`: Fecha o pool de conexões do banco de dados.

## 4. Logging (`src/logging.js`)

*   Utiliza `winston` para log estruturado.
*   Configurado para gerar logs em formato JSON indentado (`winston.format.json({ space: 2 })`).
*   As mensagens de log incluem `level`, `message`, `timestamp` e dados específicos de contexto (ex: `jsonData`, `action`, `supermercadoId`, `supermercadoNome`).
