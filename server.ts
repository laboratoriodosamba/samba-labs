// Servidor standalone do SAMBA PASS (Bun + SQLite).
//
// Substitui o runtime do Muse fora dele:
//   - abre (ou cria) o SQLite em DATABASE_PATH e aplica as migrations;
//   - serve o front-end compilado de `client/dist/`;
//   - despacha POST /actions no mesmo protocolo que o cliente espera:
//     corpo `{ action, args }` -> resposta `{ data }` ou `{ error }`.
//
// Uso:
//   bun run build:client   # compila o front-end para client/dist
//   bun run start          # sobe o servidor (PORT, padrão 3000)
//
// Variáveis de ambiente (ver .env.example):
//   PORT, HOST, DATABASE_PATH, ADMIN_PASSWORD_SHA256, ADMIN_SESSION_SECRET

import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import type { BatchItem } from "drizzle-orm/batch";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { Actions } from "../src/actions";
import * as schema from "../src/schema";
import { migrate } from "./migrate";
import type { ActionDefinition, Ctx, StandaloneDb } from "./sdk";

const PORT = Number(process.env.PORT ?? "3000");
const HOST = process.env.HOST ?? "0.0.0.0";
const DATABASE_PATH = process.env.DATABASE_PATH ?? "./data/samba-pass.db";
// Fotos enviadas na aba Aparência (capa, fundo e logo) ficam em arquivos
// dentro desta pasta, ao lado do banco — o backup de `data/` leva as fotos
// junto. Pode ser sobrescrita com BLOBS_PATH.
const BLOBS_DIR = resolve(
  process.env.BLOBS_PATH ?? join(dirname(resolve(DATABASE_PATH)), "blobs"),
);
const ROOT = join(import.meta.dir, "..", "..");
const DIST_DIR = join(ROOT, "client", "dist");

// Os segredos são validados na importação de actions.ts (requiredEnv);
// aqui só garantimos uma mensagem clara caso o .env não tenha sido criado.
for (const name of ["ADMIN_PASSWORD_SHA256", "ADMIN_SESSION_SECRET"]) {
  if (!process.env[name]) {
    console.error(
      `[samba-pass] falta a variável ${name}. Copie .env.example para .env e preencha (veja o README).`,
    );
    process.exit(1);
  }
}

await mkdir(dirname(DATABASE_PATH), { recursive: true });
await mkdir(BLOBS_DIR, { recursive: true });
const sqlite = new Database(DATABASE_PATH);
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");
await migrate(sqlite, join(ROOT, "drizzle"));
const db = drizzle(sqlite, { schema }) as unknown as StandaloneDb<typeof schema>;
// `batch()` não existe no driver bun-sqlite: implementa executando os
// statements em sequência (cada um é um RunnableQuery com .execute()).
db.batch = async (items: BatchItem[]) => {
  const results: unknown[] = [];
  for (const item of items) {
    results.push(await (item as unknown as { execute: () => Promise<unknown> }).execute());
  }
  return results as never;
};

// --- blobs locais (fotos da aba Aparência) ---------------------------
// As chaves vêm do app no formato `aparencia/<slot>-<timestamp>`; só são
// aceitos caracteres seguros, sem `..` nem `/` no início, para a chave
// nunca escapar da pasta de blobs.
function blobPath(key: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9/_-]*$/.test(key) || key.includes("..")) {
    throw new Error("Chave de arquivo inválida.");
  }
  return join(BLOBS_DIR, key);
}

function blobMetaPath(key: string): string {
  return `${blobPath(key)}.meta.json`;
}

const localBlobs: Ctx["blobs"] = {
  async put(key, bytes, opts) {
    const path = blobPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
    await writeFile(
      blobMetaPath(key),
      JSON.stringify({ contentType: opts.contentType }),
    );
  },
  async getUrl(key) {
    return `/blobs/${key}`;
  },
  async delete(key) {
    await rm(blobPath(key), { force: true });
    await rm(blobMetaPath(key), { force: true });
  },
  async head(key) {
    try {
      const meta = JSON.parse(await readFile(blobMetaPath(key), "utf8")) as {
        contentType?: string;
      };
      return { exists: true, contentType: meta.contentType };
    } catch {
      return { exists: false };
    }
  },
  async list(prefix = "") {
    const out: string[] = [];
    async function walk(dir: string, rel: string): Promise<void> {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const childRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await walk(join(dir, entry.name), childRel);
        else if (!entry.name.endsWith(".meta.json")) out.push(childRel);
      }
    }
    await walk(BLOBS_DIR, "");
    return out.filter((k) => k.startsWith(prefix));
  },
};

function createCtx(): Ctx {
  const unsupported = async (): Promise<never> => {
    throw new Error("Recurso disponível só no Muse; o SAMBA PASS não usa este recurso.");
  };
  return {
    slug: "laboratorio-do-samba-app-de-associados",
    invocationId: crypto.randomUUID(),
    spaceDir: ROOT,
    db: (() => db) as Ctx["db"],
    invalidateQueries: () => {},
    executePrivileged: unsupported,
    blobs: localBlobs,
  };
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/healthz") {
      return Response.json({ ok: true, app: "samba-pass" });
    }

    if (url.pathname === "/actions" && req.method === "POST") {
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return Response.json({ error: "Corpo inválido: esperado JSON." }, { status: 400 });
      }
      const { action, args } = (body ?? {}) as { action?: unknown; args?: unknown };
      if (typeof action !== "string" || !(action in Actions)) {
        return Response.json({ error: `Ação desconhecida: ${String(action)}` }, { status: 404 });
      }
      const def = (Actions as Record<string, ActionDefinition<any, any>>)[action]!; // eslint-disable-line @typescript-eslint/no-explicit-any
      const parsed = def.request.safeParse(args ?? {});
      if (!parsed.success) {
        return Response.json(
          { error: "Dados inválidos para esta ação.", issues: parsed.error.issues },
          { status: 400 },
        );
      }
      try {
        const result = await def.handler(createCtx(), parsed.data);
        const checked = def.response.safeParse(result);
        if (!checked.success) {
          console.error(`[actions:${action}] resposta fora do formato esperado`, checked.error.issues);
          return Response.json({ error: "Erro interno ao preparar a resposta." }, { status: 500 });
        }
        return Response.json({ data: checked.data });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro interno.";
        return Response.json({ error: message }, { status: 400 });
      }
    }

    // Fotos enviadas na aba Aparência (GET /blobs/aparencia/...).
    if (url.pathname.startsWith("/blobs/")) {
      const key = decodeURIComponent(url.pathname.slice("/blobs/".length));
      try {
        const meta = await localBlobs.head(key);
        if (!meta.exists) return new Response("Foto não encontrada.", { status: 404 });
        const file = Bun.file(blobPath(key));
        return new Response(file, {
          headers: {
            "content-type": meta.contentType ?? "application/octet-stream",
            "cache-control": "public, max-age=86400",
          },
        });
      } catch {
        return new Response("Foto inválida.", { status: 400 });
      }
    }

    // Arquivos estáticos do front-end (client/dist), com fallback para index.html.
    const relPath = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\//, "");
    const file = Bun.file(join(DIST_DIR, relPath));
    if (await file.exists()) {
      return new Response(file, {
        headers: { "content-type": CONTENT_TYPES[extname(relPath)] ?? "application/octet-stream" },
      });
    }
    const index = Bun.file(join(DIST_DIR, "index.html"));
    if (await index.exists()) {
      return new Response(index, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response(
      "Front-end não compilado. Rode `bun run build:client` antes de iniciar o servidor.",
      { status: 500 },
    );
  },
});

console.log(`[samba-pass] no ar em http://${HOST}:${server.port} (banco: ${DATABASE_PATH})`);
