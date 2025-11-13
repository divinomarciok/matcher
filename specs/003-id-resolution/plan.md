# Implementation Plan: Resolução de IDs no Banco de Dados

**Feature Branch**: `003-id-resolution`
**Created**: 2025-11-13
**Status**: Draft
**Spec**: /home/divinopc/testes/projects/matcher_aliases/matcher/specs/003-id-resolution/spec.md

## Technical Context *(mandatory)*

### Technology Choices

- **Language**: Node.js
- **Frameworks/Libraries**: `pg` (Node.js PostgreSQL client) para interação com o banco de dados.
- **Database**: PostgreSQL.
- **Messaging Queue**: N/A (esta feature foca na interação com o DB).

### Architecture & Components

- **`Repository`**: Um novo módulo (`src/repository.js`) que encapsulará toda a lógica de acesso ao banco de dados.
- **`ProductProcessor`**: Será modificado para importar e utilizar o `Repository` para resolver os IDs necessários.

### Dependencies

- **Internal**: `ProductProcessor` dependerá do novo módulo `Repository`.
- **External**: Servidor PostgreSQL em execução e acessível.

### Configuration

- **Environment Variables**:
    - `PGHOST`: Host do PostgreSQL.
    - `PGPORT`: Porta do PostgreSQL.
    - `PGDATABASE`: Nome do banco de dados.
    - `PGUSER`: Usuário do banco de dados.
    - `PGPASSWORD`: Senha do banco de dados.
- **Configuration Files**: N/A.

## Constitution Check *(mandatory)*

### Principles Adherence

- **I. Idioma Padrão**: Conforme.
- **II. Simplicidade e Clareza**: Conforme. O `Repository` abstrai a complexidade do DB.
- **III. Testes Unitários**: Conforme. A especificação exige testes para as funções do `Repository`.
- **IV. Microsserviços e Comunicação via Filas**: Conforme. O `ProductProcessor` (parte do microsserviço) se integra ao `Repository`.
- **V. Versionamento Semântico**: Não aplicável diretamente.
- **VI. Acesso Direto a Dados**: Conforme. O `Repository` se conecta diretamente ao PostgreSQL.

### Naming Conventions

- **Features**: Conforme.

## Phase 0: Outline & Research *(mandatory)*

### Research Tasks

- **RT-001**: Pesquisar as melhores práticas para conexão e execução de queries PostgreSQL em Node.js usando a biblioteca `pg`, incluindo gerenciamento de pool de conexões e transações.
- **RT-002**: Pesquisar como lidar com a função `f_unaccent` e `LOWER` em queries SQL para garantir buscas case-insensitive e agnósticas a acentos.
- **RT-003**: Pesquisar estratégias para testes de integração com PostgreSQL em Node.js (ex: usando um banco de dados de teste temporário ou mocks).

### Research Findings *(to be filled after research)*

- **Decision**: [O que foi escolhido]
- **Rationale**: [Por que foi escolhido]
- **Alternatives considered**: [O que mais foi avaliado]

## Phase 1: Design & Contracts *(mandatory)*

### Data Model *(if applicable)*

- **Supermercado**:
    - `id` (integer)
    - `nome` (string)
    - `cidade` (string, opcional)
- **Categoria**:
    - `id` (integer)
    - `nome` (string)
- **EstadoConservacao**:
    - `id` (integer)
    - `nome` (string)

### API Contracts *(if applicable)*

- Não aplicável.

### Quickstart Guide *(mandatory)*

- **Setup**:
    1.  Instalar Node.js e npm.
    2.  Instalar as dependências do projeto (`npm install pg`).
    3.  Configurar as variáveis de ambiente para a conexão com o PostgreSQL (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`).
    4.  Garantir que o banco de dados PostgreSQL esteja em execução e acessível, e que as tabelas `supermercado`, `categoria` e `estado_conservacao` existam (conforme `schema.sql`).
- **Run**:
    1.  O `MatcherWorker` (implementado nas features anteriores) irá chamar o `ProductProcessor`, que agora incluirá a lógica de resolução de IDs.
    2.  Para testar esta feature isoladamente, pode-se chamar diretamente as funções do `Repository` em um script de teste ou em um console Node.js.
- **Test**:
    1.  Executar os testes unitários para o `Repository` (ver `Testing Strategy`).

## Phase 2: Implementation & Testing *(mandatory)*

### Implementation Tasks

- **IT-001**: Criar o módulo `src/db.js` para gerenciar a conexão com o PostgreSQL (pool de conexões).
- **IT-002**: Criar o módulo `src/repository.js`.
- **IT-003**: Implementar a função `findOrCreateSupermercado(nome, cidade)` em `src/repository.js`.
    - Deve buscar por nome e cidade (com `f_unaccent` e `LOWER`).
    - Se não encontrar, deve inserir e retornar o ID.
    - Deve ser transacional para garantir atomicidade.
- **IT-004**: Implementar a função `findCategoriaId(nomeCategoria)` em `src/repository.js`.
    - Deve buscar por nome (com `f_unaccent` e `LOWER`).
    - Retornar ID ou `null`.
- **IT-005**: Implementar a função `findEstadoConservacaoId(nomeEstado)` em `src/repository.js`.
    - Deve buscar por nome.
    - Retornar ID ou `null`.
- **IT-006**: Modificar `src/product-processor.js` para importar e utilizar o `Repository`.
- **IT-007**: No `ProductProcessor.process`, chamar as funções do `Repository` para resolver `supermercado_id`, `categoria_id` e `estado_conservacao_id`.

### Testing Strategy

- **Unit Tests**:
    - Criar `tests/repository.test.js`.
    - Mockar a conexão com o banco de dados para testar a lógica de busca/inserção do `Repository` isoladamente.
    - Testar `findOrCreateSupermercado` com cenários de existência, não existência e cidade nula.
    - Testar `findCategoriaId` e `findEstadoConservacaoId` com nomes existentes e não existentes.
- **Integration Tests**:
    - Configurar um banco de dados de teste (ex: usando `testcontainers` ou um Docker Compose para testes).
    - Executar os testes do `Repository` contra o banco de dados de teste para verificar a interação real.
    - Atualizar `tests/consumer.test.js` para verificar se o `ProductProcessor` (e, por extensão, o `Repository`) resolve os IDs corretamente.

## Phase 3: Deployment & Monitoring *(mandatory)*

### Deployment Strategy

- **Environment**: Contêiner Docker.
- **Process**: A atualização do código será empacotada na imagem Docker existente do `MatcherWorker`. Não há mudanças significativas na estratégia de deploy.

### Monitoring & Alerting

- **Metrics**:
    - `db_connection_status`: Status da conexão com o PostgreSQL.
    - `repository_query_duration_ms`: Duração das queries do `Repository`.
    - `supermercados_created_total`: Contador de novos supermercados criados.
- **Alerts**:
    - Falha na conexão com o PostgreSQL.
    - Queries do `Repository` excedendo o tempo limite.

## Phase 4: Rollback & Contingency *(mandatory)*

### Rollback Plan

- **Procedure**: Reverter para a versão anterior da imagem Docker do `MatcherWorker`.

### Contingency Plan

- **Failure Scenarios**:
    - Banco de dados PostgreSQL indisponível.
    - Erros de schema ou permissão no banco de dados.
- **Mitigation**:
    - Implementar retries para conexão e queries ao banco de dados.
    - Logs detalhados para erros de banco de dados.
    - Documentar procedimentos de recuperação de desastres para o PostgreSQL.