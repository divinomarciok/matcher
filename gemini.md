# Diretrizes de Desenvolvimento do Matcher

## I. Idioma Padrão
Toda a documentação do projeto, contexto, comentários no código, comunicação da equipe e respostas do agente Gemini devem ser escritos em **Português (Brasil)**.

Este documento fornece uma visão geral de alto nível do projeto `matcher`, suas tecnologias e principais componentes arquiteturais. Ele tem como objetivo agilizar a integração de desenvolvedores e fornecer contexto para o desenvolvimento contínuo.

Última atualização: 2025-12-07

## 🚀 Visão Geral do Projeto

O serviço `matcher` é uma aplicação Node.js responsável por consumir dados de produtos de uma fila RabbitMQ, processá-los através de validação e normalização, resolver IDs relacionados de um banco de dados PostgreSQL, fazer a correspondência de produtos com entradas oficiais, gerenciar apelidos de produtos e persistir informações de preço.

## 🛠️ Tecnologias Ativas

-   **Runtime**: Node.js 18+
-   **Banco de Dados**: PostgreSQL (com cliente `pg`, extensões `pg_trgm` e `unaccent`)
-   **Mensageria**: RabbitMQ (com cliente `amqplib`)
-   **Logging**: Winston (log estruturado JSON)
-   **Variáveis de Ambiente**: `dotenv`
-   **Testes**: Jest

## 🏗️ Componentes Arquiteturais Chave e Fluxo

-   **`MatcherWorker`**: Conecta-se ao RabbitMQ, consome mensagens, lida com a análise JSON inicial e roteamento de erros para a DLQ.
-   **`Preprocessor`**: Valida os dados JSON de entrada (campos críticos) e normaliza/deriva dados (por exemplo, `tamanho_derivado`, `descricao`, análise de datas).
-   **`ProductProcessor`**: Orquestra a lógica de negócio central. Utiliza o `Preprocessor` para preparação de dados e o `Repository` para todas as interações com o banco de dados (resolução de ID, correspondência de produto/alias, persistência de preços).
-   **`Repository`**: Abstrai todas as operações de banco de dados, incluindo busca/criação de entidades (`supermercado`, `categoria`, `produtos_oficiais`, `produtos_aliases`) e persistência de preços e sugestões de vinculação.
-   **PostgreSQL**: Armazenamento de dados primário para informações de produtos, aliases, preços e entidades relacionadas. Utiliza `pg_trgm` para correspondência de similaridade e `unaccent` para normalização de texto.
-   **RabbitMQ**: Broker de mensagens para comunicação assíncrona; `matcher` atua como um consumidor.

Para uma descrição detalhada do fluxo, consulte `fluxo.md`.

## 📂 Estrutura do Projeto

```text
src/              # Arquivos de código-fonte
tests/            # Testes unitários e de integração
specs/            # Especificações e documentação de funcionalidades
docs/             # Documentação geral do projeto
CHANGELOG.md      # Histórico de alterações do projeto
fluxo.md          # Descrição detalhada do fluxo de processamento de produtos
```

## ▶️ Comandos

-   **Executar Testes**: `npm test` (Usa Jest)

## ✨ Estilo de Código

-   Segue as convenções padrão do JavaScript.

## 📜 Histórico de Alterações

Qualquer alteração no código deve ser brevemente relatada em `CHANGELOG.md`, contendo a data da alteração, para manter um histórico transparente e atualizado do projeto.
Para um histórico detalhado de todas as modificações, incluindo implementações de funcionalidades e correções de bugs, consulte `CHANGELOG.md`.