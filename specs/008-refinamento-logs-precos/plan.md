# Implementation Plan: 008-Refinamento-Logs-Precos

**Branch**: `008-refinamento-logs-precos` | **Data**: 2026-05-07 | **Spec**: `specs/008-refinamento-logs-precos/spec.md`

## Summary

Este plano detalha a implementação de um sistema de logs mais robusto e auditável para o Matcher. O objetivo é capturar com precisão como cada preço foi vinculado a um produto (exato, similaridade ou criação) e permitir a persistência desses logs em arquivos configuráveis.

## Technical Context

**Language/Version**: Node.js 18+
**Primary Dependencies**: `winston`
**Storage**: File System (opcional) e Console.

## Constitution Check

- **I. Idioma Padrão**: OK (Português Brasil).
- **II. Simplicidade e Clareza**: OK. Uso de transporte nativo do Winston.
- **III. Testes Unitários**: OK. Serão adicionados testes para validar os metadados dos logs.
- **IV. Microsserviços**: OK.
- **VI. Acesso Direto a Dados**: N/A (Logging).

## Project Structure

### Documentation

```text
specs/008-refinamento-logs-precos/
├── spec.md
├── data-model.md
├── plan.md
├── quickstart.md
└── tasks.md
```

### Source Code Changes

- `src/logging.js`: Adição de suporte a transporte de arquivos e configuração via `LOG_DIR`.
- `src/repository.js`: Alteração nos métodos de busca para retornar o tipo de match.
- `src/product-processor.js`: Orquestração e disparo do log de auditoria final.

## Phase 0: Outline & Research

### Research Tasks

- **RT-001**: Verificar como configurar o Winston para criar diretórios automaticamente (ou usar `fs` para garantir a existência).
- **RT-002**: Avaliar a melhor forma de passar o `match_type` do `Repository` para o `ProductProcessor` sem quebrar a assinatura atual drasticamente.

## Phase 1: Design & Contracts

### Log Metadata Contract

Os métodos `findOfficialProduct` e `getOrCreateProductAlias` devem agora retornar não apenas o ID, mas um objeto contendo metadados do match.

Exemplo: `{ id: 123, match_type: 'similarity', score: 0.85 }`.

## Phase 2: Implementation & Testing

### Implementation Tasks

(Ver `tasks.md`)

### Testing Strategy

- **Unit Tests**: Mockar o Winston e verificar se as chamadas de log contêm os campos esperados.
- **Integration Tests**: Configurar uma pasta temporária de logs e validar se o arquivo é criado e escrito.
