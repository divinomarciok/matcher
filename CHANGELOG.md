# Registro de Alterações

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/spec/v2.0.0.html).

## [Não Lançado] - 2025-12-07

### Adicionado
- Arquivo CHANGELOG.md inicial.

### Alterado
- (Documentação) Esclarecida a responsabilidade de configuração da DLQ do RabbitMQ (externa).
- (Documentação) Atualizada a lógica de busca de `findOrCreateSupermercado` para refletir a busca única por `nome_lower`.
- (Documentação) Marcado 'Geração de Sugestões de Vinculação' como inativo com planos futuros.
- (Documentação) Atualizados os critérios de busca de `findOrCreateProductAlias` para refletir apenas `nome_lower`.
- (Documentação) Esclarecido o log de supermercado para mostrar apenas a ação de 'criação'.
- (Documentação) Esclarecida a exclusão de `estado_conservacao` do requisito de busca por `nome_lower`.

### Corrigido
- Nenhuma correção específica ainda.

### Obsoleto
- Nenhuma obsolescência ainda.

### Removido
- Nenhuma remoção ainda.

### Segurança
- Nenhuma alteração de segurança ainda.

### Melhorias Planejadas
- **Problema**: `findOrCreateProductAlias` atualmente distingue aliases *apenas* por `nome_lower`. Isso impede que diferentes tamanhos/descrições de produtos (por exemplo, "Coca-Cola 1L" vs "Coca-Cola 2L") sejam tratados como aliases distintos se seus `nome_lower` forem iguais. Preços vinculados a esses aliases podem ser agregados incorretamente.
- **Plano para Resolver**:
    1.  **Fase 1: Atualizar o Schema do Banco de Dados**:
        *   Remover restrição de unicidade existente em `produtos_aliases.nome_lower` (se houver).
        *   Adicionar uma nova restrição de unicidade composta em `(produtos_aliases.nome_lower, produtos_aliases.tamanho, produtos_aliases.descricao)`.
    2.  **Fase 2: Atualizar a Lógica de `Repository.findOrCreateProductAlias`**:
        *   Modificar a busca (`findQuery`) para incluir `tamanho` e `descricao` (normalizada) na cláusula WHERE.
        *   Ajustar parâmetros de `insertQuery` se necessário.
        *   Atualizar o tratamento de condição de corrida (erro `23505`) para usar a nova chave composta para re-busca.
    3.  **Fase 3: Atualizar a Documentação Relacionada**:
        *   Reverter a alteração de documentação para Inconsistência 4.2 em `004-product-alias-match/spec.md` para refletir a nova lógica de correspondência de alias mais granular.
    4.  **Fase 4: Testes**:
        *   Desenvolver testes unitários e de integração abrangentes para a função `findOrCreateProductAlias` atualizada, cobrindo a criação de novos aliases para diferentes tamanhos/descrições e condições de corrida.