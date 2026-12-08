# O que foi adaptado para rodar fora do Muse

O código original do SAMBA PASS foi feito para rodar dentro do Muse e depende
de um pacote interno (`@hatch/space-sdk`) que não existe fora dele. Para
hospedar fora, foi criada uma **camada de adaptação** — os arquivos em
`server/standalone/` e `client/src/standalone-*` — sem mudar nenhuma regra
do aplicativo (planos, mensalidades, cupons, ingressos Free, logins).

## Arquivos novos (adaptação)

| Arquivo | Papel |
|---|---|
| `server/standalone/server.ts` | Servidor Bun: serve o front-end, aplica migrations e despacha `POST /actions` |
| `server/standalone/sdk.ts` | Shim mínimo do SDK: `defineAction`, `z` e o tipo `Ctx` (com `ctx.db()` em SQLite) |
| `server/standalone/migrate.ts` | Aplica `drizzle/*.sql` em ordem e registra o progresso (idempotente) |
| `server/standalone/hash-admin-password.ts` | Gera o hash SHA-256 da senha de admin para o `.env` |
| `client/src/standalone-client.ts` | Cliente RPC (`POST ./actions`) + `QueryClient` local (substitui o do SDK) |
| `client/src/action-fields.ts` | Stub do `actionFields` (devolve `{}`; a validação continua no servidor) |
| `client/src/file-base64.ts` | Equivalente do `fileToBase64` do SDK: lê o arquivo e devolve base64 + MIME (usado no upload de fotos da aba Aparência) |
| `server/standalone/server.ts` (blobs) | Armazenamento local de fotos: `ctx.blobs` grava em `data/blobs/` e serve em `GET /blobs/<chave>` (ver abaixo) |
| `client/src/standalone.css` | Estilos mínimos do contêiner (substituem o `styles.css` do SDK) |
| `client/build.mjs` | Build do front-end com Bun + Tailwind (substitui o `buildClient()` do SDK) |
| `Dockerfile`, `docker-compose.yml`, `.env.example` | Implantação |

## Arquivos alterados (só o necessário)

- `server/src/actions.ts` — **única mudança funcional**: a senha da
  Administração e o token de sessão, que eram valores fixos no código, agora
  vêm de variáveis de ambiente (`ADMIN_PASSWORD_SHA256` e
  `ADMIN_SESSION_SECRET`). Todo o resto (30 actions, regras de planos, cupons,
  ingressos Free, logins e Aparência) está idêntico ao original.
- `server/src/schema.ts` e `drizzle/0012_add_appearance_settings.sql` —
  tabela `appearance_settings` da aba Aparência, sincronizada com o Muse.
- `client/src/api.ts`, `client/src/main.tsx`, `client/src/App.tsx` — só a
  troca dos imports do SDK pelos arquivos standalone acima.
- `client/index.html` — `lang="en"` → `lang="pt-BR"`.
- `package.json` — removida a dependência `@hatch/space-sdk` (interna do
  Muse) e adicionado `bun-plugin-tailwind`; scripts ajustados (`start`,
  `build:client`, `migrate`, `hash-admin-password`, `typecheck`).
- `client/tsconfig.json`, `server/tsconfig.json` — removidos os caminhos
  `@space/*` do Muse.

## O que NÃO foi copiado

- `app.db` (o banco real do Muse) — **não incluído de propósito**.
- A senha da Administração e o token de sessão fixos do código original —
  **removidos e substituídos por variáveis de ambiente**.
- Arquivos internos do Muse: `DATA-PLAN.md`, `AGENTS.md`, `audits/`,
  `.space-build*`, `.bun-cache`, `node_modules`, `bun.lock` original
  (um novo `bun.lock` foi gerado no teste de instalação).

## Diferenças de comportamento (pequenas, documentadas)

- `ctx.invalidateQueries()` do servidor virou no-op: o cliente já invalida
  as queries do React Query por conta própria após cada mutação.
- `ctx.blobs` (fotos da aba Aparência) virou armazenamento local em disco:
  `put` grava o arquivo em `data/blobs/<chave>` (pasta sobrescrita por
  `BLOBS_PATH`) com um `.meta.json` ao lado guardando o tipo MIME, `getUrl`
  devolve `/blobs/<chave>` e o servidor serve o arquivo nessa rota.
  As chaves são validadas (só `aparencia/<slot>-<timestamp>`) para nunca
  escapar da pasta. O backup de `data/` leva as fotos junto; sem ele, as
  fotos personalizadas se perdem.
- `db.batch()` não existe no driver `bun-sqlite`: o servidor o implementa
  executando os statements em sequência.
- `actionFields` devolve objetos vazios: os campos de formulário perdem o
  `maxLength` vindo do schema, mas a validação no servidor continua igual.
- O token de sessão da Administração agora é derivado de
  `ADMIN_SESSION_SECRET` (antes era um valor fixo); trocar o segredo
  invalida as sessões abertas — comportamento esperado.
- A senha da Administração **não** é a mesma do Muse: é preciso gerar uma
  nova com `bun run hash-admin-password` (o hash antigo não foi copiado).

## Atualização 2026-12-07 — aba Aparência sincronizada

O pacote foi atualizado com a versão mais recente do aplicativo, que ganhou
a aba **Aparência** na Administração (fotos do topo/fundo/logo por upload,
legendas/textos e layout: cor principal, altura da foto do topo, estilo da
carteirinha e mostrar ou não a arte de fundo). Para isso foram
sincronizados `client/src/App.tsx`, `server/src/actions.ts` (4 actions
novas: `getAppearance`, `updateAppearance`, `setAppearanceImage`,
`resetAppearanceImage`), `server/src/schema.ts` e a migration
`0012_add_appearance_settings.sql`, e foi implementado o `ctx.blobs` local
acima — sem ele, o upload de fotos não funcionaria fora do Muse. O resto
do pacote (servidor, migrations 0001–0011, Docker, variáveis) não mudou.

## Como foi testado (2026-12-07)

- `bun install` — 59 pacotes instalados.
- `bun run typecheck` — cliente e servidor sem erros.
- `bun run build:client` — bundle gerado (`client/dist/`).
- Servidor no ar em porta de teste com banco temporário: migrations 0001–0011
  aplicadas; `GET /healthz` OK; `listPlans` devolve os 3 planos com os
  valores certos; senha de admin errada recusada e certa aceita;
  autocadastro cria o associado e a mensalidade pendente de dezembro/2026;
  login do associado (SP-0001) funciona; `listMemberPayments` mostra a
  mensalidade pendente; `getOverview` com token de admin funciona;
  `deleteMember` (caminho que usa `db.batch`) funciona; ação desconhecida
  retorna 404.
- Atualização 2026-12-07 (aba Aparência): mesmo teste repetido com banco
  temporário e migrations 0001–0012, mais o fluxo completo da Aparência —
  `getAppearance` com os padrões, `updateAppearance` salvo e lido de volta,
  upload da logo servido em `/blobs/...`, `resetAppearanceImage` (foto some,
  rota dá 404) e upload com token inválido recusado. 19 checagens, todas
  passando; banco de teste removido depois.
- Docker **não** foi testado neste ambiente (sem Docker disponível).
