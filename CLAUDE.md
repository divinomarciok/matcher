# matcher

Contexto geral e regras comuns: [../../CLAUDE.md](../../CLAUDE.md). Projetos irmãos: [flyer](../flyer-processor-service/CLAUDE.md), [back_aliases](../back_aliases/CLAUDE.md).

## O que é
Worker Node.js (18+, `amqplib`, `pg`, Winston) que consome `products.processed` (publicada pelo flyer), reconcilia supermercado e produto com o catálogo
e grava o preço. É o **primeiro filtro de vinculação**: só liga quando há certeza (chave única); o que sobra fica como alias pendente para o agente do back_aliases.
Documentos antigos: `README.md`, `GEMINI.md`, `CHANGELOG.md`, `specs/001…009`. Mensagens sem os campos novos (antigas) continuam funcionando.

## Fluxo (`src/`)
- `matcher-worker.js`: fila `products.processed` (`RABBITMQ_QUEUE_NAME`), JSON inválido ⇒ DLQ (`products.processed.dlq`, `nack` sem requeue), reconexão com backoff exponencial.
- `message-handler.js` → `preprocessor.js`: exige `nome_produto` e `nome_estabelecimento`; deriva `tamanho_derivado` (`tamanho` ou `quantidade`+`unidade`); normaliza datas e descrições.
- `product-processor.js` (orquestra):
  1. Supermercado: `getOrCreateSupermercadoReferences` (oficial → alias → cria alias; `supermercado_id` pode ser NULL).
  2. Categoria e estado de conservação (IDs).
  3. **Produto**, nesta ordem:
     - oficial por **nome exato + tamanho** (`findOfficialProduct`; a busca por similaridade está **desligada**, `MATCHER_USAR_SIMILARIDADE=true` a religa, e no replay ela errava 94% dos vínculos);
     - senão, oficial **único** por `chave_canonica` (`findOfficialByChaveCanonica` → função SQL `oficiais_por_chave`: o oficial com a chave **ou** o de um alias já vinculado com ela e mesma medida; só com atributos do passo 2 concluídos e fora de Bazar);
     - senão, oficial **único** por `nome_chave`. Zero ou 2+ oficiais ⇒ não vincula (duplicata possível no catálogo);
     - sem vínculo: `getOrCreateProductAlias` (alias fica sem oficial) com `vinculoTipo` (`nome_chave` | `chave_canonica`).
  4. `savePrice` em `precos` com os IDs mais específicos (oficial e/ou alias, supermercado e alias do supermercado).
- Match exato aproveita para preencher `nome_chave`/atributos no oficial (`preencherNomeChaveOficial`, `preencherAtributosOficial`), em melhor esforço.
- `repository.js`: toda busca de texto usa `nome_lower` via `utils.normalizeName`; retry em `23505` (concorrência) ao criar aliases.

## Regras importantes
- Bazar grava a chave mas não vincula por ela (lista `CATEGORIAS_SEM_VINCULO_POR_CHAVE_CANONICA`, espelho do flyer `canonical_key.py`: manter as duas iguais).
- Atributos acima do limite da coluna (marca/produto_base/variante 100, medida 40) são descartados e o produto segue sem eles: nunca perca o preço por isso.
- O matcher vincula pouco de propósito: a ambiguidade vai para o agente. Se vincular mais, garanta antes que a chave está correta (erro de chave aqui vira vínculo errado em massa).
- Logs em JSON com campo `action`; documentação, comentários e logs em português.

## Comandos
- Rodar: `node src/matcher-worker.js` (dev: container `back-end-matcher-1` via `docker-compose.dev.yml`). Configuração em `.env` (copie `.env.example`).
- Testes: `npm test` (jest; `tests/`, incluindo `integration/`). Mudou código ⇒ rebuild do container se ele não monta `src/`.
- Features novas seguem a numeração de `specs/` (próxima depois de 009).
