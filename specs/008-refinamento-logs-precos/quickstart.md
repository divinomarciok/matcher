# Quickstart Guide: 008-Refinamento-Logs-Precos

Este guia explica como configurar e validar o novo sistema de logs estruturados.

## 1. Configuração

Para ativar a gravação de logs em arquivo, adicione a variável `LOG_DIR` ao seu arquivo `.env`:

```ini
LOG_DIR=./logs
```

## 2. Validação de Saída

Ao processar um produto, verifique o log gerado. Ele deve seguir este padrão:

```json
{
  "level": "info",
  "message": "Preço salvo com auditoria de vínculo",
  "action": "save_price_audit",
  "valor": 10.50,
  "match_type": "similarity",
  "similarity_score": 0.82,
  "produto_oficial_id": 45,
  "timestamp": "2026-05-07T..."
}
```

## 3. Verificação de Arquivo

Navegue até o diretório configurado em `LOG_DIR` e verifique a existência do arquivo `matcher.log`. O conteúdo deve ser o histórico dos logs processados.
