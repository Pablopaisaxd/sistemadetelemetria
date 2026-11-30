FROM node:22-slim

WORKDIR /app
ENV NODE_ENV=production
ENV DB_PATH=/app/data/telemetry.db

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src ./src

EXPOSE 3000
CMD ["node", "src/server.js"]
