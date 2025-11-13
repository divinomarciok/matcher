# Feature Specification: Pré-processamento e Validação

**Feature Branch**: `002-preprocessing-validation`
**Created**: 2025-11-13
**Status**: Draft
**Input**: User description: "Implementar a lógica inicial de validação, limpeza e derivação de dados do JSON de entrada."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Validar campos críticos (Priority: P1)

Como desenvolvedor, eu quero que o `ProductProcessor` valide os campos críticos (`nome_produto`, `nome_estabelecimento`) do JSON de entrada, para que mensagens sem dados essenciais sejam descartadas e não causem erros no fluxo de processamento.

**Why this priority**: É a validação mais fundamental. Garante que o processamento só prossiga se os dados mínimos estiverem presentes, evitando erros em cascata.

**Independent Test**: Pode ser testado chamando o `ProductProcessor.process` com um JSON sem `nome_produto`. O teste deve verificar se o método retorna um status de "descarte" e se nenhum outro processamento ocorre.

**Acceptance Scenarios**:

1.  **Given** um JSON de produto com `nome_produto` e `nome_estabelecimento` preenchidos,
    **When** o `Preprocessor` valida os dados,
    **Then** ele deve retornar um status indicando que o processamento pode continuar.
2.  **Given** um JSON de produto com `nome_produto` nulo ou ausente,
    **When** o `Preprocessor` valida os dados,
    **Then** ele deve retornar um status indicando que o processamento deve ser interrompido.

---

### User Story 2 - Normalizar e derivar dados (Priority: P2)

Como desenvolvedor, eu quero que o `Preprocessor` normalize campos (como `descricao` nula para string vazia) e derive novos campos (como `tamanho_derivado`), para que os dados estejam limpos e consistentes para as próximas etapas.

**Why this priority**: A consistência dos dados é crucial para a lógica de "match" e para evitar erros de `null pointer` nas etapas seguintes.

**Independent Test**: Pode ser testado passando um JSON com `descricao: null` e `quantidade`/`unidade` preenchidos para a função de normalização. O teste deve verificar se o objeto retornado contém `descricao: ''` e o `tamanho_derivado` correto.

**Acceptance Scenarios**:

1.  **Given** um JSON com `quantidade: 500` e `unidade: 'G'`,
    **When** o `Preprocessor` normaliza os dados,
    **Then** o objeto resultante deve conter um campo `tamanho_derivado` com o valor `"500 G"`.
2.  **Given** um JSON com `descricao: null`,
    **When** o `Preprocessor` normaliza os dados,
    **Then** o objeto resultante deve conter um campo `descricao` com o valor `''`.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE ter um módulo `Preprocessor` responsável pela lógica de validação e limpeza.
- **FR-002**: O `Preprocessor` DEVE ter uma função `validate_input(jsonData)` que verifica a presença de `nome_produto` e `nome_estabelecimento`.
- **FR-003**: A função `validate_input` DEVE retornar um objeto de status indicando se o processamento deve continuar.
- **FR-004**: O `Preprocessor` DEVE ter uma função `normalize_and_derive(jsonData)` que executa a limpeza e derivação de dados.
- **FR-005**: A função `normalize_and_derive` DEVE derivar o campo `tamanho_derivado` a partir da concatenação de `quantidade` e `unidade`.
- **FR-006**: A função `normalize_and_derive` DEVE converter o campo `descricao`, se for `null`, para uma string vazia (`''`).
- **FR-007**: O `ProductProcessor` DEVE chamar as funções do `Preprocessor` no início do seu método `process`.

### Key Entities *(include if feature involves data)*

- **Objeto de Produto Normalizado**: Um objeto JavaScript contendo os dados do produto após a limpeza, validação e derivação. Contém campos como `tamanho_derivado` e `descricao` normalizada.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das mensagens sem `nome_produto` são identificadas e descartadas antes de qualquer outra lógica de processamento.
- **SC-002**: Para 100% das mensagens válidas, o campo `tamanho_derivado` é gerado corretamente.
- **SC-003**: Para 100% das mensagens válidas, o campo `descricao` nunca é `null` após o pré-processamento.
- **SC-004**: O tempo de execução do pré-processamento (validação + normalização) por mensagem deve ser inferior a 10ms.
