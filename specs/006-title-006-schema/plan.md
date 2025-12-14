# Implementation Plan: Adequação ao Schema `nome_lower`

**Branch**: `006-title-006-schema` | **Date**: 2025-11-19 | **Spec**: `specs/006-title-006-schema/spec.md`
**Input**: Feature specification from `/specs/006-title-006-schema/spec.md`

## Summary

Esta feature alinha o código com as recentes mudanças no schema do banco de dados, que introduziu colunas `nome_lower` para otimizar buscas textuais. O plano envolve a criação de uma função de normalização de texto, a modificação do repositório para popular as novas colunas em operações de escrita (INSERT/UPDATE), e a atualização das consultas de leitura (SELECT) para utilizar essas colunas, melhorando a performance e a precisão das buscas.

## Technical Context

**Language/Version**: Node.js 18+
**Primary Dependencies**: pg, unaccent
**Storage**: PostgreSQL com extensões pg_trgm e unaccent
**Testing**: Jest
**Target Platform**: Linux server
**Project Type**: single project
**Performance Goals**: N/A
**Constraints**: N/A
**Scale/Scope**: A mudança afeta as tabelas `produtos_oficiais`, `produtos_aliases`, `supermercado`, e `categoria`.

## Constitution Check

*   **I. Idioma Padrão**: OK
*   **II. Simplicidade e Clareza**: OK
*   **III. Testes Unitários**: OK. Os testes existentes serão atualizados para refletir as mudanças.
*   **IV. Microsserviços e Comunicação via Filas**: OK. A mudança é no nível de acesso a dados e não afeta a comunicação.
*   **VI. Acesso Direto a Dados**: OK. A abordagem de modificar o `repository.js` segue este princípio.

## Project Structure

### Documentation (this feature)

```text
specs/006-title-006-schema/
├── plan.md              # This file
├── research.md          # Não necessário para esta feature
├── data-model.md        # Detalha as mudanças no modelo de dados
├── quickstart.md        # Não necessário para esta feature
└── tasks.md             # Será gerado a seguir
```

### Source Code (repository root)

```text
src/
├── db.js
├── logging.js
├── matcher-worker.js
├── preprocessor.js
├── product-processor.js
├── repository.js
└── utils.js             # Novo arquivo
tests/
├── consumer.test.js
├── preprocessor.test.js
├── product-processor.test.js
├── repository.test.js
└── integration/
    └── repository.integration.test.js
```

**Structure Decision**: A estrutura existente do projeto será mantida, adicionando apenas um arquivo utilitário (`src/utils.js`) para a função de normalização de nomes, conforme o `Option 1: Single project`.
