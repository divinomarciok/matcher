# Especificação da Funcionalidade: 008-Refinamento-Logs-Precos

**Branch da Funcionalidade**: `008-refinamento-logs-precos`  
**Criado em**: 2026-05-07  
**Status**: Rascunho  
**Entrada**: Descrição do usuário: "logar tudo que esta sendo salvo de preço e para qual produto esta sendo salvo, e se é um vinculo exato ou vinculo fuzzy, criação ou não. Quero que além do console log, eu possa configurar um diretorio para gravar os logs da aplicação"

## Cenários de Uso & Testes *(obrigatório)*

### História de Usuário 1 - Rastreabilidade de Vínculo de Preços (Prioridade: P1)

Como administrador do sistema, quero que cada registro de preço salvo no banco de dados gere um log detalhado informando o valor, o supermercado e o produto (oficial ou alias) associado, especificando se o vínculo foi feito por busca exata, similaridade (fuzzy) ou criação de um novo registro.

**Por que essa prioridade**: Essencial para auditar a inteligência do Matcher e garantir que os preços estão sendo atribuídos aos produtos corretos.

**Teste Independente**: Processar uma mensagem de produto e verificar se o log gerado contém todos os metadados do vínculo.

**Cenários de Aceitação**:
1. **Dado que** um produto é identificado por busca exata, **Quando** o preço for salvo, **Então** o log deve conter `match_type: "exact"`.
2. **Dado que** um produto é identificado por similaridade (fuzzy), **Quando** o preço for salvo, **Então** o log deve conter `match_type: "similarity"` e o `score` da similaridade.
3. **Dado que** um novo alias de produto é criado, **Quando** o preço for salvo, **Então** o log deve conter `match_type: "creation"`.

### História de Usuário 2 - Persistência de Logs em Arquivo (Prioridade: P2)

Como operador de infraestrutura, quero poder configurar um diretório no sistema de arquivos para que os logs da aplicação sejam gravados em arquivos, além de serem exibidos no console, para garantir que o histórico não seja perdido em caso de reinicialização do container.

**Por que essa prioridade**: Importante para persistência de dados de monitoramento e análise histórica de erros.

**Teste Independente**: Configurar uma variável de ambiente com o caminho do diretório e verificar se um arquivo de log é criado e populado após o processamento.

**Cenários de Aceitação**:
1. **Dado que** a variável `LOG_DIR` está configurada, **Quando** a aplicação inicia, **Então** ela deve criar o diretório (se não existir) e gravar os logs em arquivo.
2. **Dado que** a aplicação gera logs, **Então** o formato no arquivo deve ser o mesmo JSON estruturado do console.

## Requisitos *(obrigatório)*

### Requisitos Funcionais

- **RF-001**: O sistema DEVE registrar o tipo de correspondência realizada (`exact`, `similarity`, `creation`) para cada produto processado.
- **RF-002**: O sistema DEVE registrar o ID e o NOME do produto (oficial e/ou alias) vinculado ao preço no momento da persistência.
- **RF-003**: O sistema DEVE permitir a configuração de um diretório de logs via variável de ambiente (ex: `LOG_PATH` ou `LOG_DIR`).
- **RF-004**: O sistema DEVE utilizar o transporte de arquivos do `winston` para gravar os logs se o diretório estiver configurado.
- **RF-005**: O sistema DEVE manter a lógica de negócio atual inalterada, focando apenas na captura de informações para o log.

### Entidades Chave

- **Log de Preço**: Objeto JSON contendo `valor`, `supermercado_id`, `produto_id`, `match_type`, `similarity_score` (se aplicável) e `timestamp`.

## Critérios de Sucesso *(obrigatório)*

### Resultados Mensuráveis

- **SC-001**: 100% dos preços salvos possuem um log correspondente detalhando a origem do vínculo.
- **SC-002**: Os logs são persistidos em arquivo quando o diretório é configurado, sem interromper o output no console.
- **SC-003**: O impacto na performance do processamento deve ser desprezível (< 2ms adicionais).
