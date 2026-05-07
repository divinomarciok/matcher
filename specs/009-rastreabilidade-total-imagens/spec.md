# Especificação da Funcionalidade: 009-Rastreabilidade-Total-Imagens

**Branch da Funcionalidade**: `009-rastreabilidade-total-imagens`  
**Criado em**: 2026-05-07  
**Status**: Rascunho  
**Entrada**: Descrição do usuário: "Rastreamento total, vamos salvar o uuid da imagem de cada preço, e também salvar para produto_aliases. Criar especificações e informar se for necessário alterar o banco."

## Cenários de Uso & Testes

### História de Usuário 1 - Rastreabilidade de Preços (Prioridade: P1)
Como auditor de dados, quero que cada registro de preço salvo no banco de dados tenha o UUID da imagem de origem (`id_panfleto`), independentemente se o produto foi identificado por match exato, similaridade ou alias, para que eu possa visualizar a foto original em caso de dúvida sobre o valor.

**Critérios de Aceitação**:
1. O campo `image_id` deve estar presente na tabela `precos` e ser uma Foreign Key para `offer_images(id)`.
2. Ao processar uma oferta, o UUID do panfleto deve ser persistido junto ao preço em todos os cenários de match bem-sucedido.

### História de Usuário 2 - Origem de Criação de Aliases (Prioridade: P2)
Como gerente de catálogo, quero saber qual imagem deu origem à criação de um novo `produto_alias`, para entender o contexto em que o nome alternativo foi extraído.

**Critérios de Aceitação**:
1. O campo `image_id` na tabela `produtos_aliases` deve ser preenchido no momento da criação e ser uma Foreign Key para `offer_images(id)`.
2. Se o alias já existir, o campo não deve ser sobrescrito (mantendo a origem original).

## Requisitos

### Requisitos Funcionais
- **RF-001**: O sistema DEVE adicionar uma coluna `image_id` (UUID) na tabela `precos` com restrição de chave estrangeira para `offer_images(id)`.
- **RF-002**: O sistema DEVE atualizar o método `savePrice` para incluir e persistir o `image_id`.
- **RF-003**: O sistema DEVE atualizar o método `getOrCreateProductAlias` para persistir o `image_id` apenas durante a criação.
- **RF-004**: O sistema DEVE garantir que o `id_panfleto` recebido via RabbitMQ seja propagado por todo o fluxo de processamento até a camada de repositório.

### Requisitos Técnicos (Banco de Dados)
- **Migração**: 
    - Adicionar coluna `image_id` em `precos`.
    - Alterar tipo de `image_id` em `produtos_aliases` para `UUID` e adicionar constraint `REFERENCES offer_images(id)`.
- **Integridade**: Uso de `ON DELETE SET NULL` para evitar perda de dados de preços caso uma imagem seja removida do sistema.

## Critérios de Sucesso
- **SC-001**: Todos os novos registros na tabela `precos` possuem um `image_id` válido e rastreável.
- **SC-002**: Novos `produtos_aliases` criados pelo Matcher possuem a referência oficial da imagem de "nascimento".
