FROM node:22-alpine

WORKDIR /usr/src/app

COPY package*.json ./
COPY dashboard/package*.json ./dashboard/

RUN npm install

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev:api"]
