FROM node:22-bookworm-slim AS ui
WORKDIR /ui
COPY web/ .
RUN npm install --no-audit --no-fund && npm run build
FROM node:22-bookworm-slim
WORKDIR /srv
COPY package*.json ./
COPY auth/package.json ./auth/
RUN npm ci --omit=dev
COPY --chown=node:node . .
COPY --from=ui /ui/dist ./web/dist
USER node
CMD ["node","server.js"]
