# Contexto do Projeto: Matcher de Preços de Produtos

## 1. Visão Geral do Projeto

O objetivo principal deste projeto é desenvolver o serviço `matcher`, responsável por **receber, tratar e normalizar** informações de produtos que já foram extraídas de panfletos promocionais. O serviço então realiza a correspondência (matching) desses produtos com uma base de dados central, permitindo a comparação de preços entre diversos estabelecimentos e evitando a duplicidade de registros.

## 2. Desafio Principal: Deduplicação de Produtos

Um desafio central é evitar a criação de registros duplicados para o mesmo produto. O sistema deve ser capaz de identificar se um produto extraído de um panfleto já existe como um produto "oficial" no banco de dados, mesmo que o nome ou a descrição tenha pequenas variações. Para isso, uma etapa de **tratamento e normalização** dos dados é fundamental.

## 3. Arquitetura e Fluxo do Sistema

O fluxo de dados de ponta a ponta é composto por vários microsserviços e componentes que se comunicam através de uma fila de mensagens (RabbitMQ).

1.  **Envio do Panfleto:**
    *   Um endpoint de API recebe a imagem de um panfleto de loja.
    *   O panfleto é salvo, e seu ID único é publicado em uma fila do RabbitMQ (`fila_panfletos`).

2.  **Extração de Dados:**
    *   Um serviço consumidor (consumer) monitora a `fila_panfletos`.
    *   Ao receber o ID de um panfleto, ele busca a imagem correspondente.
    *   A imagem é enviada para um Grande Modelo de Linguagem (LLM) para análise.
    *   O LLM retorna um JSON estruturado contendo uma lista de produtos e seus detalhes (nome, preço, etc.) encontrados no panfleto.

3.  **Filtragem de Produtos:**
    *   O serviço consumidor processa o JSON retornado pelo LLM.
    *   Ele filtra essa lista, selecionando apenas os produtos que foram extraídos com um alto score de acurácia.
    *   Cada um desses produtos de alta confiança é então publicado como uma mensagem separada para uma segunda fila do RabbitMQ (`fila_produtos`).

4.  **Matching e Persistência de Produtos (Foco Atual):**
    *   O serviço `matcher` (este projeto) monitora continuamente a `fila_produtos`.
    *   Para cada mensagem de produto recebida, o `matcher` executa a lógica principal de tratamento, deduplicação e salvamento.

## 4. Lógica do Serviço `matcher`

Quando o `matcher` recebe uma mensagem da fila (contendo os dados do produto e o nome do supermercado), ele executa os seguintes passos:

**0. Tratamento e Normalização dos Dados do Produto:**
*   Os dados do produto recebido são tratados para aumentar a precisão da correspondência.
*   Isso inclui: converter o nome para minúsculas, remover espaços excessivos e separar informações de quantidade (ex: "500g", "1kg") do nome principal.

**1. Busca pelo Supermercado:**
*   O serviço busca o ID do supermercado em uma tabela `supermercados` usando o nome recebido na mensagem.
*   Se o supermercado não for encontrado, a mensagem deve ser tratada como um erro (ex: enviada para uma "dead-letter queue").

**2. Consulta por Produto:** Ele consulta duas tabelas:
    *   `produtos_oficial`: A tabela mestre para registros de produtos canônicos.
    *   `produtos_aliases`: Uma tabela para variações de produtos ou novos produtos.

**3. Lógica de Decisão:**
    *   **Caso 1: Produto Encontrado em `produtos_oficial`**
        *   O produto recebido é identificado como um produto oficial existente.
        *   Um novo registro de produto **NÃO** é criado.
        *   O preço é salvo na tabela `precos`, com chaves estrangeiras para o `id_produto_oficial` e o `id_supermercado`.

    *   **Caso 2: Nenhum Produto Encontrado**
        *   O produto recebido é considerado novo ou uma variação não mapeada.
        *   Os detalhes do produto são salvos como um novo registro na tabela `produtos_aliases`.
        *   O preço é salvo na tabela `precos`, com chaves estrangeiras para o `id_produto_alias` e o `id_supermercado`.

**3. Trabalho Futuro:**
    *   Um alias da tabela `produtos_aliases` pode, eventualmente, ser promovido a um produto oficial na `produtos_oficial`.
    *   Alternativamente, um alias pode ser vinculado manual ou automaticamente a um produto oficial existente.

## 5. Decisões de Arquitetura

### Acesso Direto ao Banco de Dados pelo `matcher`

- **Decisão:** O serviço `matcher` deve se conectar **diretamente** ao banco de dados para consultar e salvar informações de produtos. Ele **não** deve passar por uma camada de API intermediária para essas operações.
- **Justificativa:** Esta abordagem foi escolhida para garantir alta performance e baixa latência. O `matcher` processará um grande volume de produtos da fila, e uma conexão direta elimina a sobrecarga de rede e a complexidade de uma chamada HTTP para cada produto. Isso evita o anti-padrão de "chatty I/O" (comunicação excessiva) e resulta em um sistema mais rápido e robusto.
- **Implicação:** Em um ambiente de nuvem, o `matcher` e o banco de dados devem ser implantados na mesma rede virtual (VPC) para otimizar a comunicação.
