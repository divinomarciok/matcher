# Migration SQL: Spec 009 - Rastreabilidade Total

Este arquivo contém os comandos SQL necessários para habilitar a rastreabilidade total de imagens no banco de dados.

## 1. Tabela de Preços (Traceabilidade Transacional)

```sql
-- Adiciona a coluna image_id na tabela de preços vinculada à imagem de origem
ALTER TABLE precos ADD COLUMN image_id UUID REFERENCES offer_images(id) ON DELETE SET NULL;
COMMENT ON COLUMN precos.image_id IS 'UUID da imagem do panfleto de origem vinculada à tabela offer_images';
```

## 2. Tabela de Aliases (Traceabilidade de Origem)

```sql
-- 1. Limpa possíveis strings vazias que impediriam a conversão
UPDATE produtos_aliases SET image_id = NULL WHERE image_id = '';

-- 2. Altera o tipo da coluna para UUID (atualmente é VARCHAR)
ALTER TABLE produtos_aliases 
ALTER COLUMN image_id TYPE UUID USING image_id::UUID;

-- 3. Adiciona a restrição de Chave Estrangeira (Foreign Key)
ALTER TABLE produtos_aliases
ADD CONSTRAINT fk_produtos_aliases_image 
FOREIGN KEY (image_id) REFERENCES offer_images(id) ON DELETE SET NULL;

COMMENT ON COLUMN produtos_aliases.image_id IS 'Referência oficial à imagem que originou a criação deste alias';
```
