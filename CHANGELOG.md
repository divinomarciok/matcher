# Registro de Alterações

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/spec/v2.0.0.html).

## [Não Lançado] - 2025-12-11

### Adicionado
- Arquivo de plano de melhoria para gerenciamento de supermercados oficiais e aliases (`matchingMarket.md`).
- Arquivo de plano para a API de vinculação de aliases e atualização de preços (`apiVinculaMarket.md`).
- Arquivo de plano para a interface frontend React (`front.md`).

### Alterado
- (Documentação) No arquivo de schema SQL, a coluna `precos.supermercado_id` foi explicitamente definida como `NULL`able para suportar o novo fluxo de vinculação de aliases (implícito em planos futuros).

### Melhorias Planejadas
- **Descrição da nova feature:** Implementação de um fluxo de gerenciamento de supermercados que permite a criação de aliases de supermercado pelo sistema, a vinculação manual desses aliases a supermercados oficiais (existentes ou recém-criados), e a atualização automática dos preços associados, através de uma API dedicada e uma interface frontend.
- **Problema**: `findOrCreateProductAlias` atualmente distingue aliases *apenas* por `nome_lower`. Isso impede que diferentes tamanhos/descrições de produtos (por exemplo, "Coca-Cola 1L" vs "Coca-Cola 2L") sejam tratados como aliases distintos se seus `nome_lower` forem iguais. Preços vinculados a esses aliases podem ser agregados incorretamente.
- **Plano para Resolver**:
    1.  **Fase 1: Atualizar o Schema do Banco de Dados**:
        *   Remover restrição de unicidade existente em `produtos_aliases.nome_lower` (se houver).
        *   Adicionar uma nova restrição de unicidade composta em `(produtos_aliases.nome_lower, produtos_aliases.tamanho)`.
    2.  **Fase 2: Atualizar a Lógica de `Repository.findOrCreateProductAlias`**:
        *   Modificar a busca (`findQuery`) para incluir `tamanho` (normalizada) na cláusula WHERE.
        *   Ajustar parâmetros de `insertQuery` se necessário.
        *   Atualizar o tratamento de condição de corrida (erro `23505`) para usar a nova chave composta para re-busca.
    3.  **Fase 3: Atualizar a Documentação Relacionada**:
        *   Reverter a alteração de documentação para Inconsistência 4.2 em `004-product-alias-match/spec.md` para refletir a nova lógica de correspondência de alias mais granular.
    4.  **Fase 4: Testes**:
        *   Desenvolver testes unitários e de integração abrangentes para a função `findOrCreateProductAlias` atualizada, cobrindo a criação de novos aliases para diferentes tamanhos/descrições e condições de corrida.
