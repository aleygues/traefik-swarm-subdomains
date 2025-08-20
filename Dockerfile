FROM node:18-alpine

WORKDIR /app

# fetch deps
RUN apk add --update docker openrc
COPY package.json package.json
RUN yarn

COPY ./src ./src

CMD node ./src/index.js