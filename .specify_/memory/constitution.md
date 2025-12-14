# Constituição do Projeto Matcher

## Princípios Fundamentais

### I. Idioma Padrão
Toda a documentação do projeto, contexto, comentários no código e comunicação da equipe devem ser escritos em **Português (Brasil)**.

### II. Simplicidade e Clareza
O código deve ser escrito de forma simples e direta. Evite complexidade desnecessária (YAGNI - "You Ain't Gonna Need It"). A clareza é mais importante do que a performance prematura.

### III. Testes Unitários
Todo novo recurso ou correção de bug deve ser acompanhado por testes unitários que garantam seu funcionamento. O objetivo é ter uma suíte de testes robusta que valide a lógica de negócio.

### IV. Microsserviços e Comunicação via Filas
A arquitetura é baseada em microsserviços que se comunicam de forma assíncrona via RabbitMQ. Mantenha os serviços desacoplados e focados em uma única responsabilidade.

### V. Versionamento Semântico
O versionamento de APIs e bibliotecas deve seguir o padrão de Versionamento Semântico (MAJOR.MINOR.PATCH) para gerenciar mudanças e garantir a compatibilidade.

### VI. Acesso Direto a Dados
Serviços de processamento de dados em alto volume, como o `matcher`, devem se conectar diretamente à sua fonte de dados primária (banco de dados) em vez de usar camadas de API intermediárias. Isso garante baixa latência e alta performance. Tais serviços devem ser co-locados na mesma rede que o banco de dados.

## Processo de Desenvolvimento

O desenvolvimento seguirá um fluxo baseado em Git. Todas as alterações devem ser propostas através de Pull Requests (PRs) e revisadas por pelo menos um outro membro da equipe antes de serem integradas à branch principal.

### Registro de Alterações de Código
Qualquer alteração no código-fonte do projeto DEVE ser brevemente relatada no `CHANGELOG.md`, incluindo a data da alteração, para garantir um histórico transparente e rastreável das modificações.

### Nomenclatura de Features
1.  **Idioma**: Os nomes das features devem ser sempre em Português.
2.  **Sequência**: As features devem seguir uma sequência numérica crescente (ex: `01-nome-da-feature`, `02-outra-feature`).
3.  **Sequência Global**: A numeração das features (`001`, `002`, etc.) deve ser sequencial e global para todo o projeto, independentemente do nome da feature. O número representa a ordem de criação da feature.

## Governança
Esta constituição rege as práticas de desenvolvimento do projeto. Alterações a este documento devem ser propostas e aprovadas pela equipe.

**Versão**: 1.0.0 | **Criado em**: 2025-11-08