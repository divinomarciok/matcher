# Início Rápido: Log JSON

**Data**: 2025-11-18
**Funcionalidade**: Log JSON

Este guia explica como verificar a implementação da funcionalidade de log JSON estruturado.

## Passos de Verificação

Para confirmar se a funcionalidade está funcionando corretamente, você precisará executar o aplicativo e observar a saída do console. Assume-se que o ponto de entrada do aplicativo que consome mensagens e aciona o `ProductProcessor` esteja em execução.

### 1. Verificando a **Criação** de Supermercado

1.  **Prepare uma mensagem** para a fila que contenha um nome de supermercado que **ainda não existe** no banco de dados.

2.  **Execute o aplicativo** para processar a mensagem.

3.  **Observe a saída do console**. Você deverá ver uma entrada de log JSON indentada semelhante à seguinte, indicando que um novo supermercado foi criado:

    ```json
    {
      "level": "info",
      "message": "Supermercado criado",
      "action": "create_supermercado",
      "supermercadoId": 123, // O novo ID do banco de dados
      "supermercadoNome": "O Novo Supermercado",
      "timestamp": "..."
    }
    ```

### 2. Verificando a **Identificação** de Supermercado

1.  **Prepare uma mensagem** para a fila que contenha um nome de supermercado que **já existe** no banco de dados (por exemplo, o da etapa anterior).

2.  **Execute o aplicativo** para processar a mensagem.

3.  **Observe a saída do console**. Você deverá ver uma entrada de log JSON indentada semelhante à seguinte, indicando que um supermercado existente foi encontrado:

    ```json
    {
      "level": "info",
      "message": "Supermercado identificado",
      "action": "identify_supermercado",
      "supermercadoId": 123, // O ID existente do banco de dados
      "supermercadoNome": "O Novo Supermercado",
      "timestamp": "..."
    }
    ```

### 3. Verificando o Log de Erros

1.  **Simule um erro** durante a interação com o banco de dados (por exemplo, parando temporariamente o banco de dados).

2.  **Execute o aplicativo** para processar qualquer mensagem.

3.  **Observe a saída do console**. Você deverá ver uma entrada de log JSON indentada com `level: "error"` contendo detalhes sobre a falha.
