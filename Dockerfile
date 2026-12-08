# SAMBA PASS — imagem Docker (Bun 1 + SQLite)
FROM oven/bun:1 AS base
WORKDIR /app

# Dependências primeiro (aproveita o cache de camadas do Docker)
COPY package.json bunfig.toml ./
RUN bun install --frozen-lockfile

# Código-fonte e build do front-end
COPY . .
RUN bun run build:client

# O banco SQLite fica no volume /app/data (não vai para a imagem)
VOLUME /app/data
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DATABASE_PATH=/app/data/samba-pass.db
EXPOSE 3000

CMD ["bun", "run", "server/standalone/server.ts"]
