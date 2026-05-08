# Tasks: 009-Rastreabilidade-Total-Imagens

**Feature**: 009-Rastreabilidade-Total-Imagens | **Branch**: `009-rastreabilidade-total-imagens`

## Fase 1: Banco de Dados (Migração)
- [x] T001 Executar `ALTER TABLE precos` para adicionar `image_id` com FK.
- [x] T002 Executar `ALTER TABLE produtos_aliases` para converter tipo e adicionar FK.

## Fase 2: Repository
- [x] T003 Modificar `src/repository.js` -> `savePrice` para aceitar e persistir o `imageId`.
- [x] T004 Modificar `src/repository.js` -> `getOrCreateProductAlias` para aceitar e persistir o `imageId` na criação.

## Fase 3: Product Processor
- [x] T005 Modificar `src/product-processor.js` para propagar o `id_panfleto` para as chamadas do Repository.

## Fase 4: Validação e Logs
- [x] T006 Atualizar o log de auditoria `save_price_audit` para confirmar que o `image_id` está sendo processado corretamente.
- [x] T007 Criar/Atualizar testes unitários para validar o fluxo de propagação do ID da imagem.
- [x] T008 Validar integridade referencial (FK) com um teste de integração.
