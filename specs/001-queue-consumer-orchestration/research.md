# Research: Queue Consumer Orchestration

## RT-001: Melhores práticas para `amqplib` em Node.js

### Decisão
Utilizaremos a biblioteca `amqplib` para interagir com o RabbitMQ. A conexão será persistente e o consumo de mensagens será feito com confirmação manual (`manual acknowledgement`).

### Racional
`amqplib` é a biblioteca mais popular e robusta para RabbitMQ em Node.js, oferecendo uma API de baixo nível que proporciona controle total sobre o protocolo AMQP. A confirmação manual (`channel.ack(msg)`) é crucial para garantir que uma mensagem só seja removida da fila após ser processada com sucesso, prevenindo perda de dados em caso de falha do worker.

### Alternativas Consideradas
- **`rascal`**: Uma biblioteca de mais alto nível que simplifica a configuração, mas introduz uma camada de abstração que pode dificultar o debug e o controle fino do comportamento. Para um serviço crítico como o `matcher`, ter controle total é preferível.

## RT-002: Estratégias de Dead Letter Queue (DLQ)

### Decisão
O `matcher-worker` confia em uma configuração externa do RabbitMQ para o roteamento de mensagens para a Dead Letter Queue (DLQ). A fila principal (`products.processed`) é configurada externamente com os argumentos `x-dead-letter-exchange` e `x-dead-letter-routing-key`. A fila da DLQ (`products.processed.dlq`) também é provisionada e assertada externamente.

### Racional
Delegar a configuração de filas e exchanges para o provisionamento externo (ex: scripts de deploy, ferramentas de gerenciamento do RabbitMQ) simplifica o código do `matcher-worker`, tornando-o mais focado em sua lógica de negócio. O `matcher-worker` apenas rejeita mensagens inválidas (`channel.nack(msg, false, false)`) assumindo que o roteamento para a DLQ está configurado corretamente.

### Alternativas Consideradas
- **Configuração interna no worker**: O worker poderia ser responsável por assertar a DLX, DLQ e configurar a fila principal com os argumentos necessários. Esta abordagem foi preterida em favor da simplicidade e da externalização da infraestrutura de filas.
- **Publicação manual na DLQ**: O worker poderia capturar o erro, conectar-se à DLQ e publicar a mensagem manualmente. Isso adiciona complexidade desnecessária ao código do worker e aumenta a latência do tratamento de erros.

## RT-003: Melhores práticas de logging em Node.js

### Decisão
Utilizaremos a biblioteca `winston` para logging. Os logs serão formatados como JSON e enviados para a saída padrão (`stdout`), permitindo que sejam facilmente coletados por sistemas de gerenciamento de logs (como Fluentd, Logstash, ou serviços de nuvem).

### Racional
`winston` é altamente configurável e performático. O formato JSON estruturado facilita a busca, a filtragem e a criação de alertas em ferramentas de observabilidade. Logar para `stdout` é uma prática padrão em ambientes de contêineres, pois separa a responsabilidade da aplicação (gerar logs) da responsabilidade da infraestrutura (coletar, armazenar e analisar logs).

### Alternativas Consideradas
- **`pino`**: Outra excelente biblioteca de logging, ainda mais performática que `winston`. Para o nosso caso de uso, a performance extra não é um fator crítico, e `winston` oferece uma API um pouco mais flexível e madura.
- **`console.log`**: Simples, mas inadequado para produção. Não oferece níveis de log, formatação estruturada ou a capacidade de redirecionar o output de forma flexível.
