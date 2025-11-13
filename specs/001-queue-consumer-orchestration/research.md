# Research: Queue Consumer Orchestration

## RT-001: Melhores práticas para `amqplib` em Node.js

### Decisão
Utilizaremos a biblioteca `amqplib` para interagir com o RabbitMQ. A conexão será persistente e o consumo de mensagens será feito com confirmação manual (`manual acknowledgement`).

### Racional
`amqplib` é a biblioteca mais popular e robusta para RabbitMQ em Node.js, oferecendo uma API de baixo nível que proporciona controle total sobre o protocolo AMQP. A confirmação manual (`channel.ack(msg)`) é crucial para garantir que uma mensagem só seja removida da fila após ser processada com sucesso, prevenindo perda de dados em caso de falha do worker.

### Alternativas Consideradas
- **`rascal`**: Uma biblioteca de mais alto nível que simplifica a configuração, mas introduz uma camada de abstração que pode dificultar o debug e o controle fino do comportamento. Para um serviço crítico como o `matcher`, ter controle total é preferível.

## RT-002: Estratégias de Dead Letter Queue (DLQ) com `amqplib`

### Decisão
A fila principal (`products.processed`) será configurada com os argumentos `x-dead-letter-exchange` e `x-dead-letter-routing-key`. Mensagens rejeitadas (`channel.nack(msg, false, false)`) serão automaticamente roteadas para uma exchange de DLQ, que por sua vez as enviará para a fila `products.processed.dlq`.

### Racional
Esta é a abordagem padrão e mais eficiente para implementar DLQs no RabbitMQ. Ela delega a lógica de roteamento de mensagens mortas para o próprio broker, simplificando o código do consumidor. Rejeitar a mensagem com `requeue=false` garante que ela não volte para a mesma fila, evitando loops infinitos de processamento.

### Alternativas Consideradas
- **Publicação manual na DLQ**: O worker poderia capturar o erro, conectar-se à DLQ e publicar a mensagem manualmente. Isso adiciona complexidade desnecessária ao código do worker e aumenta a latência do tratamento de erros.

## RT-003: Melhores práticas de logging em Node.js

### Decisão
Utilizaremos a biblioteca `winston` para logging. Os logs serão formatados como JSON e enviados para a saída padrão (`stdout`), permitindo que sejam facilmente coletados por sistemas de gerenciamento de logs (como Fluentd, Logstash, ou serviços de nuvem).

### Racional
`winston` é altamente configurável e performático. O formato JSON estruturado facilita a busca, a filtragem e a criação de alertas em ferramentas de observabilidade. Logar para `stdout` é uma prática padrão em ambientes de contêineres, pois separa a responsabilidade da aplicação (gerar logs) da responsabilidade da infraestrutura (coletar, armazenar e analisar logs).

### Alternativas Consideradas
- **`pino`**: Outra excelente biblioteca de logging, ainda mais performática que `winston`. Para o nosso caso de uso, a performance extra não é um fator crítico, e `winston` oferece uma API um pouco mais flexível e madura.
- **`console.log`**: Simples, mas inadequado para produção. Não oferece níveis de log, formatação estruturada ou a capacidade de redirecionar o output de forma flexível.
