FROM node:18-bullseye-slim

WORKDIR /app

COPY package*.json ./

RUN apt-get update && apt-get install -y wget && rm -rf /var/lib/apt/lists/*

RUN npm install

COPY . .

EXPOSE 4000

CMD ["npm", "start"]
