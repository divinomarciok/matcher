# Implementation Plan: 009-Rastreabilidade-Total-Imagens

**Branch**: `009-rastreabilidade-total-imagens` | **Data**: 2026-05-07

## Summary
Este plano detalha as alterações necessárias para vincular cada preço e cada alias de produto à imagem original do panfleto através do seu UUID (`id_panfleto`), utilizando Foreign Keys para garantir a integridade.

## Technical Context
- **Banco de Dados**: PostgreSQL (Tabelas `precos` e `produtos_aliases`).
- **Linguagem**: Node.js.

## Database Changes (Migration)

As seguintes alterações devem ser aplicadas ao banco de dados `OiVizinhaDB`:

```sql
-- 1. Adicionar image_id na tabela de preços com FK
ALTER TABLE precos 
ADD COLUMN image_id UUID REFERENCES offer_images(id) ON DELETE SET NULL;

COMMENT ON COLUMN precos.image_id IS 'UUID da imagem do panfleto de origem vinculada à tabela offer_images';

-- 2. Corrigir produtos_aliases: Converter tipo e adicionar FK
-- Primeiro garantimos que a coluna é UUID
ALTER TABLE produtos_aliases 
ALTER COLUMN image_id TYPE UUID USING image_id::UUID;

-- Adicionar a restrição de Chave Estrangeira
ALTER TABLE produtos_aliases
ADD CONSTRAINT fk_produtos_aliases_image 
FOREIGN KEY (image_id) REFERENCES offer_images(id) ON DELETE SET NULL;

COMMENT ON COLUMN produtos_aliases.image_id IS 'Referência oficial à imagem que originou a criação deste alias';
```

## Project Structure Changes

### 1. Repository (`src/repository.js`)
- **`savePrice`**: Alterar assinatura para incluir `imageId`. Atualizar query de `INSERT`.
- **`getOrCreateProductAlias`**: Alterar assinatura para incluir `imageId`. Atualizar o bloco de `INSERT` para persistir o UUID apenas na criação.

### 2. Product Processor (`src/product-processor.js`)
- Extrair `id_panfleto` do objeto `normalizedData`.
- Garantir que o `id_panfleto` seja passado para `getOrCreateProductAlias` e `savePrice`.

## Testing Strategy
- **Teste de Integridade**: Tentar salvar um preço com um UUID inexistente na tabela `offer_images` deve resultar em erro de FK.
- **Teste de Rastreabilidade**: Consultar a tabela `precos` após o processamento e realizar um `JOIN` com `offer_images` para confirmar o vínculo.
