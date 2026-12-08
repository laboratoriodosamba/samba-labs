// Shim standalone do SDK do Muse (@hatch/space-sdk).
//
// No Muse, `defineAction`/`Ctx` vêm do pacote interno `@hatch/space-sdk` e
// o `ctx.db` é fornecido pelo daemon. Fora do Muse esse pacote não existe,
// então este arquivo reproduz apenas a superfície que `server/src/actions.ts`
// realmente usa:
//
//   - `defineAction({ request, response, description, handler })` devolve um
//     objeto com `__brand`, `request`, `response` e `handler` — o mesmo
//     formato que o servidor standalone despacha em `server.ts`.
//   - `Ctx` é o contexto por requisição: `db()` devolve o banco Drizzle
//     (SQLite local), `invalidateQueries()` é um no-op (o cliente já
//     invalida as queries do React Query por conta própria),
//     `executePrivileged` não existe fora do Muse e `blobs` é o
//     armazenamento local em disco (ver server/standalone/server.ts):
//     `put` grava, `getUrl` devolve `/blobs/<chave>` e `delete` apaga.
//
// Nada aqui fala com o Muse; é só o contrato mínimo entre actions e servidor.

import { z } from "zod";
import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";

export { z };

/** Banco Drizzle (SQLite/Bun) com `batch()` — o `batch` original do libsql
 *  não existe no driver bun-sqlite; o servidor standalone o implementa
 *  executando os statements em sequência (ver server/standalone/server.ts). */
export type StandaloneDb<TSchema extends Record<string, unknown>> =
  BunSQLiteDatabase<TSchema> & {
    batch: <T extends BatchItem[]>(items: T) => Promise<BatchResponse<T>>;
  };

export const ACTION_BRAND = "@hatch/space-sdk/action/v1" as const;

export interface ActionDefinition<
  Req extends z.ZodType = z.ZodType,
  Res extends z.ZodType = z.ZodType,
> {
  readonly __brand: typeof ACTION_BRAND;
  readonly request: Req;
  readonly response: Res;
  readonly description?: string;
  readonly handler: (
    ctx: Ctx,
    args: z.infer<Req>,
  ) => Promise<z.infer<Res>>;
}

export function defineAction<
  Req extends z.ZodType,
  Res extends z.ZodType,
>(spec: {
  request: Req;
  response: Res;
  description?: string;
  handler: (ctx: Ctx, args: z.infer<Req>) => Promise<z.infer<Res>>;
}): ActionDefinition<Req, Res> {
  return {
    __brand: ACTION_BRAND,
    request: spec.request,
    response: spec.response,
    description: spec.description,
    handler: spec.handler,
  };
}

/** Contexto por requisição entregue a cada action. */
export interface Ctx {
  readonly slug: string;
  readonly invocationId: string;
  readonly spaceDir: string;
  /** Acessor ao banco Drizzle (SQLite). O tipo do schema é inferido no uso. */
  readonly db: <TSchema extends Record<string, unknown> = Record<
    string,
    never
  >>() => StandaloneDb<TSchema>;
  /** No-op fora do Muse (o cliente invalida as queries por conta própria). */
  readonly invalidateQueries: (...args: unknown[]) => void;
  readonly executePrivileged: (...args: never[]) => Promise<never>;
  /** Armazenamento de arquivos (fotos da aba Aparência), em disco. */
  readonly blobs: {
    put: (
      key: string,
      bytes: Uint8Array,
      opts: { contentType: string },
    ) => Promise<void>;
    getUrl: (key: string) => Promise<string>;
    delete: (key: string) => Promise<void>;
    head: (key: string) => Promise<{ exists: boolean; contentType?: string }>;
    list: (prefix?: string) => Promise<string[]>;
  };
  readonly viewer?: undefined;
}

export type ActionsModule = Record<string, ActionDefinition<any, any>>; // eslint-disable-line @typescript-eslint/no-explicit-any
