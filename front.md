# Plano para Interface Frontend (React)

**Objetivo:** Desenvolver uma interface React para gerenciar a vinculação e desvinculação de `supermercado_aliases` com `supermercado_oficial`, utilizando os endpoints da API recém-definidos.

**Contexto Existente no Frontend:**
*   Você já possui uma tela que lista `supermercado_aliases` (lado esquerdo) e `supermercado_oficial` (lado direito).

---

### **1. História do Usuário**

Como um **administrador de dados**, eu quero:
*   **Visualizar** uma lista de `supermercado_aliases` e `supermercado_oficial`.
*   **Identificar** aliases não vinculados ou aliases que precisam ser revinculados.
*   **Selecionar** um ou mais `supermercado_aliases` na lista de aliases.
*   **Selecionar** um `supermercado_oficial` existente na lista de supermercados oficiais.
*   **Vincular** os aliases selecionados ao supermercado oficial selecionado, para que seus preços sejam corretamente associados.
*   **Desvincular** aliases de um supermercado oficial, caso a associação esteja incorreta ou precise de revisão, redefinindo o vínculo para `NULL`.
*   **Criar** um novo `supermercado_oficial` através de um formulário.
*   **Receber feedback visual** claro (mensagens de sucesso/erro, indicadores de carregamento) sobre o sucesso ou falha das minhas ações.
*   **Entender** quais aliases estão vinculados a qual supermercado oficial através da exibição na lista.

---

### **2. Componentes e Layout (Refinamento da Tela Existente)**

Aproveitando sua tela existente com duas listas (aliases e oficiais), vamos refinar o layout e os componentes necessários:

**Layout Principal da Tela de Vinculação:**

```
+------------------------------------+------------------------------------+----------------+
|          Lista de Aliases          |       Lista de Supermercados       |    Controles   |
| (Componente: SupermercadoAliasesList)| (Componente: SupermercadoOficialList) | (Componente: MarketActionControls) |
|                                    |                                    |                |
| [ ] Alias 1 (Vinculado a Oficial X)  | [ ] Oficial A                      | [Vincular]     |
| [ ] Alias 2 (Não vinculado)        | [ ] Oficial B (5 aliases)          | [Desvincular]  |
| [ ] Alias 3 (Vinculado a Oficial Y)  | [ ] Oficial C                      |                |
| ...                                | ...                                |                |
| (Filtros, Paginação)               | (Filtros, Paginação)               | [Criar Oficial]|
+------------------------------------+------------------------------------+----------------+
```

**2.1. `SupermercadoAliasesList` (Lado Esquerdo)**

*   **Função:** Exibir uma lista paginada e filtrável de `supermercado_aliases`.
*   **Estado:** Deve conter a lista de aliases, gerenciando seleção, paginação e filtros.
*   **Item da Lista (`SupermercadoAliasItem`):**
    *   Exibir `nome` do alias.
    *   Exibir status de vinculação (ex: "Vinculado a [Nome Oficial, Cidade]" ou "Não vinculado"). Para isso, os dados de aliases devem incluir o `id` e `nome` do supermercado oficial ao qual estão vinculados (ou `null` se não vinculados).
    *   Checkbox para seleção múltipla.
*   **Funcionalidades:**
    *   Pesquisa por nome do alias.
    *   Filtros (ex: "Mostrar apenas não vinculados", "Mostrar todos", "Mostrar vinculados a [ID Oficial]").
    *   Mecanismo de seleção (checkboxes) para múltiplos aliases.

**2.2. `SupermercadoOficialList` (Lado Direito)**

*   **Função:** Exibir uma lista paginada e filtrável de `supermercado_oficial`.
*   **Estado:** Deve conter a lista de supermercados oficiais, gerenciando seleção, paginação e filtros.
*   **Item da Lista (`SupermercadoOficialItem`):**
    *   Exibir `nome`, `cidade` do supermercado oficial.
    *   (Opcional) Contagem de aliases vinculados a ele (se a API fornecer essa informação).
    *   Radio button para seleção *única* (para vincular aliases selecionados a *este* oficial).
*   **Funcionalidades:**
    *   Pesquisa por nome ou cidade do oficial.
    *   Mecanismo de seleção (radio buttons) para um único supermercado oficial.

**2.3. `MarketActionControls` (Controles Centrais/Inferiores)**

*   **Função:** Botões para iniciar as operações da API.
*   **Estado:** Deve gerenciar a habilitação/desabilitação dos botões com base nas seleções e estado de carregamento.
*   **Botões:**
    *   **`[Vincular Selecionados]`:**
        *   **Habilitado quando:** Pelo menos um alias está selecionado E exatamente um supermercado oficial está selecionado.
        *   **Ação:** Chama a API `PUT /api/supermercados/{selectedOficialId}/vincular-aliases`.
    *   **`[Desvincular Selecionados]`:**
        *   **Habilitado quando:** Pelo menos um alias está selecionado.
        *   **Ação:** Chama a API `PUT /api/supermercado-aliases/desvincular`.
    *   **`[Criar Supermercado Oficial]`:**
        *   **Habilitado sempre.**
        *   **Ação:** Abre um modal (`CriarSupermercadoOficialModal`) para inserção dos dados do novo supermercado.

**2.4. `CriarSupermercadoOficialModal` (Modal para Criação)**

*   **Função:** Formulário para criar um novo registro na tabela `supermercado`.
*   **Campos:** `nome`, `cidade`, `bairro`, `cep`, `rede_id` (com validações).
*   **Botões:** `[Salvar Oficial]`, `[Cancelar]`.

---

### **3. Gerenciamento de Estado**

*   **Estado Global (Ex: React Context API, Redux, Zustand):**
    *   `aliases`: Array de objetos `supermercado_aliases`, enriquecidos com `supermercado_oficial` vinculado (se houver).
    *   `oficiais`: Array de objetos `supermercado_oficial`.
    *   `selectedAliasIds`: `Set` ou `Array` de IDs dos aliases selecionados.
    *   `selectedOficialId`: ID do supermercado oficial selecionado (ou `null`).
    *   `isLoading`: Booleano para indicar carregamento de dados ou operação da API.
    *   `error`: Objeto de erro para feedback.
    *   `successMessage`: String para mensagens de sucesso.
*   **Estado Local (useState):** Para controles de busca, paginação, estado de modais (`isOpen` do modal).

---

### **4. Fluxos de Interação (Histórias de Usuário Detalhadas)**

**4.1. Carregar Dados Iniciais:**
1.  Ao carregar a tela, o frontend exibe `isLoading` e chama:
    *   `GET /api/supermercado-aliases` (para `SupermercadoAliasesList`)
    *   `GET /api/supermercados` (para `SupermercadoOficialList`)
2.  Popula as listas no estado global e desativa `isLoading`.

**4.2. Vincular Aliases a um Oficial Existente:**
1.  Usuário seleciona N aliases em `SupermercadoAliasesList` (adiciona IDs a `selectedAliasIds`).
2.  Usuário seleciona 1 supermercado oficial em `SupermercadoOficialList` (define `selectedOficialId`).
3.  Usuário clica em `[Vincular Selecionados]`.
4.  Frontend exibe `isLoading` e chama `PUT /api/supermercados/{selectedOficialId}/vincular-aliases` com `aliasIds: selectedAliasIds`.
5.  **Em Sucesso:**
    *   Exibe `successMessage` (ex: "3 aliases vinculados com sucesso").
    *   Recarrega ambas as listas para refletir as mudanças (chamando os GETs iniciais novamente).
    *   `selectedAliasIds` e `selectedOficialId` são resetados.
6.  **Em Falha:**
    *   Exibe `error` (mensagem da API).

**4.3. Desvincular Aliases:**
1.  Usuário seleciona N aliases em `SupermercadoAliasesList` (adiciona IDs a `selectedAliasIds`).
2.  Usuário clica em `[Desvincular Selecionados]`.
3.  Frontend exibe `isLoading` e chama `PUT /api/supermercado-aliases/desvincular` com `aliasIds: selectedAliasIds`.
4.  **Em Sucesso:**
    *   Exibe `successMessage` (ex: "2 aliases desvinculados com sucesso").
    *   Recarrega ambas as listas para refletir as mudanças (`selectedAliasIds` é resetado).
5.  **Em Falha:**
    *   Exibe `error` (mensagem da API).

**4.4. Criar Novo Supermercado Oficial:**
1.  Usuário clica em `[Criar Supermercado Oficial]`.
2.  Abre `CriarSupermercadoOficialModal`.
3.  Usuário preenche formulário no modal e clica em `[Salvar Oficial]`.
4.  Frontend exibe `isLoading` e chama `POST /api/supermercados` com os dados do formulário.
5.  **Em Sucesso:**
    *   Exibe `successMessage` (ex: "Supermercado 'Meu Novo Oficial' criado com sucesso").
    *   Fecha o modal.
    *   Recarrega a `SupermercadoOficialList`.
6.  **Em Falha:**
    *   Exibe `error` (mensagem da API).

---

### **5. Tratamento de Erros e Feedback Visual**

*   **Mensagens de Erro:** Exibir mensagens claras e amigáveis ao usuário (vindo da API, se possível) em um componente de notificação (ex: Toast, Snackbar) ou próximo ao elemento que causou o erro.
*   **Indicadores de Carregamento:** Usar spinners ou skeleton loaders para indicar que dados estão sendo carregados ou que uma operação está em andamento.
*   **Estados dos Botões:** Habilitar/desabilitar botões de ação com base na seleção atual e no estado de carregamento para evitar ações inválidas ou duplas.
*   **Estado Vazio:** Exibir mensagens informativas quando não houver aliases ou supermercados para mostrar.

---

### **6. Considerações Técnicas**

*   **Fetch / Axios:** Utilizar uma biblioteca HTTP como `fetch` ou `axios` para interagir com a API.
*   **Gerenciamento de Estado:** Escolher um gerenciador de estado (Context API com `useReducer`, Redux Toolkit, Zustand, etc.) que se ajuste à complexidade e escala do seu projeto.
*   **Rotas:** A tela de vinculação pode ser uma rota dedicada (ex: `/admin/supermercados/vinculacao`).
*   **Testes:** Escrever testes unitários para os componentes e testes de integração/E2E para os fluxos de usuário críticos.
*   **Design System:** Reutilizar ou criar componentes de UI consistentes para inputs, botões, tabelas, modais, etc., seguindo um design system ou biblioteca de componentes (ex: Material-UI, Ant Design, Chakra UI).
*   **Comunicação com a API:**
    *   Para obter a lista de `supermercado_aliases`, a API pode precisar retornar o `supermercado_id` vinculado e, opcionalmente, o `nome` e `cidade` do supermercado oficial correspondente para facilitar a exibição.
    *   Para os filtros e paginação nas listas, a API deve suportar parâmetros de query como `?page=1&limit=10&search=termo` para `GET /api/supermercado-aliases` e `GET /api/supermercados`.
*   **Reatividade:** Após operações bem-sucedidas (vincular, desvincular, criar oficial), recarregar os dados das listas é uma maneira simples de garantir que a UI reflita o estado atualizado do banco de dados. Para aplicações maiores, um gerenciador de cache de dados (ex: React Query, SWR) pode otimizar as recargas.
