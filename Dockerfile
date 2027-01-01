FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY tools/colyseus-id/ tools/colyseus-id/
RUN npm ci --omit=dev --no-audit --no-fund
COPY server-dist/ server-dist/
ENV NODE_ENV=production PORT=2567
EXPOSE 2567
USER node
CMD ["node","server-dist/index.mjs"]
