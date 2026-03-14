# Registro de Alterações

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-03-05 (Versão de Deploy)

### Adicionado
- **Feature 007 (Supermarket Alias Flow):** Implementada a nova lógica de resolução de referências de supermercado. A função `findOrCreateSupermercado` foi renomeada para `getOrCreateSupermercadoReferences`, priorizando supermercados oficiais e criando aliases de forma resiliente.
- **Suporte a Múltiplos IDs em Preços:** A tabela `precos` agora registra tanto `supermercado_id` (oficial) quanto `supermercado_alias_id` (origem), garantindo integridade total dos dados.
- **Resiliência do Worker:** Implementado *exponential backoff* para conexões com o RabbitMQ e identificação única de instâncias via UUID.
- **Logs Estruturados JSON:** Configuração do Winston para logs em JSON indentado (pretty-print), facilitando a leitura e o monitoramento.

### Alterado
- **Normalização Global:** O projeto agora utiliza consistentemente o helper `normalizeName` (minúsculas e sem acentos) em todas as buscas por `nome_lower`.
- **Matching de Produtos:** Refinada a busca prioritária em `produtos_oficiais` com limiar de similaridade de 0.8 antes de recorrer aos aliases.
- **Documentação:** Reescrita total do `README.md` e `GEMINI.md` para servir como guias técnicos de referência para o deploy.

### Segurança
- Padronização do uso de `.env.example` para evitar vazamento de credenciais.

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
