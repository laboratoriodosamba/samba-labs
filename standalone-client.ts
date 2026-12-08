// Cliente RPC standalone do SAMBA PASS.
//
// No Muse, `createActionClient`/`spaceQueryClient` vêm de
// `@hatch/space-sdk/client`. Fora do Muse, este arquivo reproduz o mesmo
// protocolo que o servidor standalone entende:
//
//   POST ./actions  { action, args }  ->  { data } ou { error }
//
// A API pública é idêntica à original (`api.<nomeDaAcao>(args)`), então
// `client/src/App.tsx` não precisa de nenhuma outra mudança.

import { QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import type { ActionDefinition } from "../../server/standalone/sdk";

export const spaceQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 0 },
    mutations: { retry: 0 },
  },
});

export type ApiRequest<
  C extends Record<string, (args: never) => Promise<unknown>>,
  K extends keyof C,
> = Parameters<C[K]>[0];

export type ApiResponse<
  C extends Record<string, (args: never) => Promise<unknown>>,
  K extends keyof C,
> = Awaited<ReturnType<C[K]>>;

export function createActionClient<
  A extends Record<string, ActionDefinition<any, any>>, // eslint-disable-line @typescript-eslint/no-explicit-any
>(options: { endpoint?: string } = {}): {
  [K in keyof A]: (
    args: z.infer<A[K]["request"]>,
  ) => Promise<z.infer<A[K]["response"]>>;
} {
  const endpoint = options.endpoint ?? "./actions";
  return new Proxy(
    {},
    {
      get(_target, name) {
        if (typeof name !== "string") return undefined;
        if (name === "then" || name === "catch" || name === "finally") return undefined;
        return async (args: unknown) => {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ action: name, args: args ?? {} }),
          });
          const body = (await res.json().catch(() => ({}))) as {
            data?: unknown;
            error?: unknown;
          };
          if (!res.ok || body?.error) {
            throw new Error(
              body?.error
                ? `action ${name} error: ${String(body.error)}`
                : `action ${name} failed (${res.status})`,
            );
          }
          return body.data;
        };
      },
    },
  ) as {
    [K in keyof A]: (
      args: z.infer<A[K]["request"]>,
    ) => Promise<z.infer<A[K]["response"]>>;
  };
}
