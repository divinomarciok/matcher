# Research: Resolução de IDs no Banco de Dados

## RT-001: Melhores práticas para `pg` em Node.js

### Decisão
Utilizaremos a biblioteca `pg` para interagir com o PostgreSQL. Será configurado um pool de conexões para gerenciar as conexões com o banco de dados de forma eficiente. Transações serão usadas para operações de escrita (como `findOrCreateSupermercado`) para garantir atomicidade.

### Racional
A biblioteca `pg` é o cliente oficial e mais robusto para PostgreSQL em Node.js. O pool de conexões é essencial para aplicações de alta concorrência, evitando a sobrecarga de criar e fechar conexões a cada requisição. Transações são cruciais para manter a integridade dos dados, especialmente em operações de "upsert" como `findOrCreateSupermercado`.

### Alternativas Consideradas
- **ORMs (Object-Relational Mappers) como Sequelize ou TypeORM**: Embora simplifiquem a interação com o banco de dados, introduzem uma camada de abstração que pode dificultar a otimização de queries complexas e o uso de funções específicas do PostgreSQL (como `f_unaccent`). Para um serviço de alto volume como o `matcher`, o controle direto sobre as queries é preferível.

## RT-002: `f_unaccent` e `LOWER` em queries SQL

### Decisão
As queries de busca por nome (supermercado, categoria) utilizarão `LOWER(f_unaccent(coluna))` para garantir buscas case-insensitive e agnósticas a acentos. A função `f_unaccent` será assumida como já existente no banco de dados (parte da extensão `unaccent`).

### Racional
A normalização de strings para busca é fundamental para a qualidade do "match". `LOWER` padroniza para minúsculas, e `f_unaccent` remove acentos, garantindo que "Supermercado Tradição" e "supermercado tradicao" sejam tratados como o mesmo valor.

### Alternativas Consideradas
- **Normalização na aplicação**: Poderíamos normalizar as strings na aplicação antes de enviar para o banco. No entanto, fazer isso no banco de dados é mais eficiente para índices e garante que a lógica de busca seja consistente em todas as queries.

## RT-003: Estratégias para testes de integração com PostgreSQL em Node.js

### Decisão
Para testes de integração, utilizaremos um banco de dados PostgreSQL dedicado para testes, que será limpo antes de cada execução de teste. Isso pode ser orquestrado via Docker Compose para o ambiente de CI/CD e um script local para desenvolvimento.

### Racional
Testar contra um banco de dados real (mesmo que de teste) é crucial para validar as queries SQL e a interação completa com o `pg` driver. Mockar o `pg` client pode ser complexo e não garante que as queries SQL estejam corretas. Limpar o banco antes de cada teste garante isolamento e reprodutibilidade.

### Alternativas Consideradas
- **Mockar o `pg` client**: Simplifica os testes unitários, mas não valida a interação real com o banco de dados, podendo mascarar erros de SQL ou de schema.
- **`testcontainers`**: Uma ferramenta poderosa para orquestrar contêineres Docker para testes. Pode ser considerada para um setup de CI/CD mais avançado no futuro.
