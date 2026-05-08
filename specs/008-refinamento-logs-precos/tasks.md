# Tasks: 008-Refinamento-Logs-Precos

**Feature**: 008-Refinamento-Logs-Precos | **Branch**: `008-refinamento-logs-precos` | **Data**: 2026-05-07

## Fase 1: Infraestrutura de Logging

- [x] T001 [P] Atualizar `src/logging.js` para suportar `LOG_DIR` e transporte de arquivo (`winston.transports.File`).
- [x] T002 Garantir a criação do diretório de logs no início da aplicação ou na inicialização do logger.

## Fase 2: Captura de Metadados de Match (Repository)

- [x] T003 Modificar `findOfficialProduct` em `src/repository.js` para retornar um objeto `{ id, match_type, score }` em vez de apenas o ID.
- [x] T004 Modificar `getOrCreateProductAlias` em `src/repository.js` para incluir informação de `match_type` (`exact` se encontrado, `creation` se criado).

## Fase 3: Orquestração e Log de Auditoria (Processor)

- [x] T005 Atualizar `src/product-processor.js` para receber os novos objetos de retorno do `Repository`.
- [x] T006 Implementar o log de auditoria final em `src/product-processor.js` (ou `Repository.savePrice`) contendo todos os dados do vínculo.
- [x] T007 Ajustar as referências de ID no `ProductProcessor` para lidar com o novo formato de retorno `{ id, ... }`.

## Fase 4: Validação e Testes

- [x] T008 [P] Criar testes unitários para validar a configuração do logger com arquivo.
- [x] T009 [P] Criar testes unitários para o `ProductProcessor` garantindo que o log de auditoria é disparado com os campos corretos.
- [x] T010 Executar o fluxo completo e verificar a geração do arquivo `.log` no diretório configurado.
