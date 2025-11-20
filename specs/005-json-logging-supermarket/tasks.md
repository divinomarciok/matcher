# Tarefas: Log JSON

**Entrada**: Documentos de design de `/specs/005-json-logging-supermarket/`
**Pré-requisitos**: plan.md (obrigatório), spec.md (obrigatório para histórias de usuário)

## Formato: `[ID] [P?] [Story] Descrição`

- **[P]**: Pode ser executado em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: A qual história de usuário esta tarefa pertence (ex: US1)
- Incluir caminhos de arquivo exatos nas descrições

---

## Fase 1: Fundamental (Pré-requisitos Bloqueadores)

**Propósito**: Configurar a infraestrutura de log principal para suportar JSON estruturado.

- [x] T001 Modificar a configuração do logger winston para gerar JSON indentado em `src/logging.js`.

---

## Fase 2: História de Usuário 1 - Depuração do Processamento de Supermercados (Prioridade: P1) 🎯 MVP

**Objetivo**: Registrar eventos de criação e identificação de supermercados com ações específicas.

**Teste Independente**: Executar um processo para um novo supermercado e um existente, e então inspecionar os logs do console para verificar se o campo `action` está correto (`"create_supermercado"` ou `"identify_supermercado"`) e se o JSON está indentado.

### Implementação para a História de Usuário 1

- [x] T002 [US1] Modificar `findOrCreateSupermercado` em `src/repository.js` para registrar um evento 'info' com `action: "identify_supermercado"` quando um supermercado for encontrado.
- [x] T003 [US1] Modificar `findOrCreateSupermercado` em `src/repository.js` para registrar um evento 'info' com `action: "create_supermercado"` quando um novo supermercado for inserido.
- [x] T004 [US1] Criar um novo arquivo de teste `tests/repository.test.js` para verificar se as mensagens de log corretas são emitidas por `findOrCreateSupermercado`. Este teste deve simular o logger e inspecionar as chamadas feitas a ele.

---

## Fase 3: Polimento e Preocupações Transversais

**Propósito**: Validação final e limpeza.

- [x] T005 Executar os passos em `specs/005-json-logging-supermarket/quickstart.md` para verificar manualmente se a funcionalidade funciona conforme o esperado.

---

## Dependências e Ordem de Execução

### Dependências de Fase

- **Fundamental (Fase 1)**: Deve ser concluída antes da História de Usuário 1.
- **História de Usuário 1 (Fase 2)**: Depende da conclusão da fase Fundamental.
- **Polimento (Fase 3)**: Depende da conclusão da História de Usuário 1.

### Dentro de Cada História de Usuário

- Para US1, as tarefas de implementação (T002, T003) devem ser feitas antes do teste (T004), mas uma abordagem TDD (teste primeiro) também é aceitável.

### Oportunidades Paralelas

- As tarefas T002 e T003 podem ser trabalhadas em paralelo, pois modificam o mesmo arquivo, mas em ramificações lógicas diferentes. No entanto, dado o pequeno escopo, o trabalho sequencial é aceitável.

---

## Estratégia de Implementação

### MVP Primeiro (Apenas História de Usuário 1)

1.  Concluir a Fase 1: Fundamental (T001).
2.  Concluir a Fase 2: História de Usuário 1 (T002, T003, T004).
3.  Concluir a Fase 3: Polimento (T005).
4.  **PARAR e VALIDAR**: A funcionalidade está agora completa e atende aos requisitos do MVP.
