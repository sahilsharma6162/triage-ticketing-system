FROM node:22-bookworm-slim
WORKDIR /srv
COPY package*.json ./
COPY auth/package.json ./auth/
RUN npm ci --omit=dev
COPY --chown=node:node . .
USER node
CMD ["node","server.js"]
