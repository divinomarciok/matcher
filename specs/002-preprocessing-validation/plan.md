# Implementation Plan: Pré-processamento e Validação

**Feature Branch**: `002-preprocessing-validation`
**Created**: 2025-11-13
**Status**: Draft
**Spec**: /home/divinopc/testes/projects/matcher_aliases/matcher/specs/002-preprocessing-validation/spec.md

## Technical Context *(mandatory)*

### Technology Choices

- **Language**: Node.js
- **Frameworks/Libraries**: Não são necessárias novas bibliotecas para esta feature, além das já existentes (`winston` para logging).
- **Database**: Não aplicável para esta feature.
- **Messaging Queue**: Não aplicável diretamente a esta feature, mas o `ProductProcessor` será chamado pelo consumidor da fila.

### Architecture & Components

- **`Preprocessor`**: Um novo módulo (`src/preprocessor.js`) que conterá as funções de validação e normalização/derivação.
- **`ProductProcessor`**: Será modificado para orquestrar as chamadas ao `Preprocessor` antes de sua lógica de processamento atual.

### Dependencies

- **Internal**: `ProductProcessor` dependerá do novo módulo `Preprocessor`.
- **External**: Nenhuma nova dependência externa.

### Configuration

- **Environment Variables**: N/A.
- **Configuration Files**: N/A.

## Constitution Check *(mandatory)*

### Principles Adherence

- **I. Idioma Padrão**: Conforme.
- **II. Simplicidade e Clareza**: Conforme. A feature é bem definida e focada.
- **III. Testes Unitários**: Conforme. A especificação exige testes para as funções de validação e normalização.
- **IV. Microsserviços e Comunicação via Filas**: Conforme. A feature se integra ao fluxo do microsserviço consumidor de fila.
- **V. Versionamento Semântico**: Não aplicável diretamente.
- **VI. Acesso Direto a Dados**: Não aplicável diretamente.

### Naming Conventions

- **Features**: Conforme.

## Phase 0: Outline & Research *(mandatory)*

### Research Tasks

- **RT-001**: Pesquisar as melhores práticas para validação de dados em Node.js, considerando a estrutura de objetos JSON.
- **RT-002**: Pesquisar padrões para módulos utilitários/de serviço em Node.js para o `Preprocessor`.

### Research Findings *(to be filled after research)*

- **Decision**: [O que foi escolhido]
- **Rationale**: [Por que foi escolhido]
- **Alternatives considered**: [O que mais foi avaliado]

## Phase 1: Design & Contracts *(mandatory)*

### Data Model *(if applicable)*

- **Objeto de Produto Normalizado**: Um objeto JavaScript que representa os dados do produto após a validação e derivação.
    - **Atributos**:
        - `nome_produto` (string): Nome do produto, validado como não nulo.
        - `nome_estabelecimento` (string): Nome do estabelecimento, validado como não nulo.
        - `preco` (number): Preço do produto.
        - `unidade` (string, opcional): Unidade de medida.
        - `quantidade` (number, opcional): Quantidade.
        - `tamanho_derivado` (string, opcional): Combinação de `quantidade` e `unidade` (ex: "500 G").
        - `descricao` (string): Descrição do produto, convertida para `''` se for `null`.
        - `data_inicio` (string, opcional): Data de início da vigência.
        - `data_fim` (string, opcional): Data de fim da vigência.
        - `validationStatus` (object): Objeto de status da validação.
            - `shouldProcess` (boolean): Indica se o processamento deve continuar.
            - `shouldSavePrice` (boolean): Indica se o preço deve ser salvo.

### API Contracts *(if applicable)*

- Não aplicável.

### Quickstart Guide *(mandatory)*

- **Setup**:
    1.  Garantir que as dependências do projeto (`amqplib`, `winston`, `dotenv`) estejam instaladas.
- **Run**:
    1.  O `MatcherWorker` (implementado na feature anterior) irá chamar o `ProductProcessor`, que agora incluirá a lógica de pré-processamento.
    2.  Para testar esta feature isoladamente, pode-se chamar diretamente as funções do `Preprocessor` em um script de teste ou em um console Node.js.
- **Test**:
    1.  Executar os testes unitários para o `Preprocessor` (ver `Testing Strategy`).

## Phase 2: Implementation & Testing *(mandatory)*

### Implementation Tasks

- **IT-001**: Criar o módulo `src/preprocessor.js`.
- **IT-002**: Implementar a função `validateInput(jsonData)` em `src/preprocessor.js`.
    - Verificar `nome_produto` e `nome_estabelecimento`.
    - Retornar `{ shouldProcess: boolean, shouldSavePrice: boolean }`.
- **IT-003**: Implementar a função `normalizeAndDerive(jsonData)` em `src/preprocessor.js`.
    - Derivar `tamanho_derivado` (`quantidade` + `unidade`).
    - Converter `descricao` nula para `''`.
- **IT-004**: Modificar `src/product-processor.js` para importar e utilizar o `Preprocessor`.
- **IT-005**: No `ProductProcessor.process`, chamar `Preprocessor.validateInput`. Se `shouldProcess` for `false`, interromper o processamento.
- **IT-006**: No `ProductProcessor.process`, chamar `Preprocessor.normalizeAndDerive` para obter os dados limpos.
- **IT-007**: Implementar a função `parseDates(jsonData)` em `src/preprocessor.js` para converter `data_inicio` e `data_fim` para objetos `Date` ou `null`.

### Testing Strategy

- **Unit Tests**:
    - Criar `tests/preprocessor.test.js`.
    - Testar `validateInput` com cenários de `nome_produto` e `nome_estabelecimento` presentes/ausentes/nulos.
    - Testar `normalizeAndDerive` com diferentes combinações de `quantidade`, `unidade` e `descricao` (nula/preenchida).
    - Testar `parseDates` com datas válidas, nulas, ausentes e mal formatadas.
- **Integration Tests**:
    - Atualizar `tests/consumer.test.js` para verificar se o `ProductProcessor` (e, por extensão, o `Preprocessor`) lida corretamente com mensagens que deveriam ser descartadas.

## Phase 3: Deployment & Monitoring *(mandatory)*

### Deployment Strategy

- **Environment**: Contêiner Docker.
- **Process**: A atualização do código será empacotada na imagem Docker existente do `MatcherWorker`. Não há mudanças significativas na estratégia de deploy.

### Monitoring & Alerting

- **Metrics**:
    - `messages_discarded_total`: Contador de mensagens descartadas devido a validação de campos críticos.
- **Alerts**:
    - Alta taxa de mensagens descartadas (pode indicar problemas na fonte dos dados).

## Phase 4: Rollback & Contingency *(mandatory)*

### Rollback Plan

- **Procedure**: Reverter para a versão anterior da imagem Docker do `MatcherWorker`.

### Contingency Plan

- **Failure Scenarios**:
    - Erros na lógica de validação/normalização que causam descarte indevido de mensagens válidas.
- **Mitigation**:
    - Monitorar a métrica `messages_discarded_total`.
    - Implementar logs detalhados para mensagens descartadas, permitindo análise posterior.