FROM node:22-alpine

WORKDIR /app

COPY package.json package.json
RUN yarn

COPY ./src ./src
COPY tsconfig.json tsconfig.json
RUN yarn build

CMD yarn start