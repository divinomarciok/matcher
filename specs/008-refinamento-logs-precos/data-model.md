# Data Model: Refinamento de Logs de Preços

Este documento descreve a estrutura dos dados que serão capturados e formatados para os logs de auditoria de preços.

## Entidade: Log de Vinculação e Persistência

Representa o evento completo de processamento de um preço e sua associação com um produto.

### Atributos

| Atributo | Tipo | Descrição |
| :--- | :--- | :--- |
| `level` | string | Nível do log (ex: `info`, `warn`, `error`). |
| `message` | string | Mensagem descritiva do evento. |
| `action` | string | Identificador da ação (ex: `save_price_audit`). |
| `valor` | number | Valor do produto extraído. |
| `supermercado_id` | number | ID do supermercado oficial vinculado. |
| `supermercado_alias_id` | number | ID do alias do supermercado de origem. |
| `produto_oficial_id` | number | ID do produto oficial (se vinculado). |
| `produto_alias_id` | number | ID do alias do produto. |
| `nome_produto_vinculado` | string | Nome do produto (oficial ou alias) que foi efetivamente vinculado ao preço. |
| `match_type` | string | Tipo de vínculo: `exact`, `similarity` ou `creation`. |
| `similarity_score` | number | Score de similaridade (apenas para `match_type: similarity`). |
| `nome_produto_original` | string | Nome do produto como veio da extração. |
| `timestamp` | string | Data e hora do evento no formato ISO 8601. |

## Configuração de Infraestrutura de Logs

### Variáveis de Ambiente

- `LOG_DIR`: (Opcional) Caminho absoluto ou relativo para o diretório onde os arquivos de log serão salvos (ex: `./logs`).

### Formato de Saída (Arquivo)

- **Arquivo**: `matcher.log` (ou rotacionado conforme configuração do winston).
- **Estrutura**: JSON estruturado por linha (JSONL).
