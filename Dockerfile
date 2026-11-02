FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json tsconfig.json ./
COPY src ./src
COPY public ./public
ENV PORT=3000 DB_PATH=/data/agenda.db
VOLUME /data
EXPOSE 3000
USER node
CMD ["npm", "start"]
