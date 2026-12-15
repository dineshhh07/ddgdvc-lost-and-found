FROM node:22-alpine AS base
WORKDIR /app

# Install dependencies including native build fallback if needed
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV PORT=5000
ENV DB_PATH=/app/data/lost-and-found.db
ENV UPLOAD_DIR=/app/uploads

RUN mkdir -p /app/data /app/uploads

EXPOSE 5000
VOLUME ["/app/data", "/app/uploads"]

CMD ["node", "server.js"]
