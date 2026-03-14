FROM node:18-slim

WORKDIR /usr/src/app

# Copia os arquivos de dependências
COPY package*.json ./

# Instala as dependências (incluindo as de produção)
RUN npm install --omit=dev

# Copia o restante do código fonte
COPY . .

# Comando para iniciar o worker
CMD ["node", "src/matcher-worker.js"]
