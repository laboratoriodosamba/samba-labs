// Aplica as migrations SQL de `drizzle/` em ordem, criando o banco vazio na
// primeira execução. Cada arquivo é dividido nos marcadores
// `--> statement-breakpoint` do Drizzle e aplicado statement a statement.
// O progresso fica na tabela `_standalone_migrations`, então rodar de novo
// não reaplica nada (é idempotente). Não apaga nem altera dados existentes.

import { Database } from "bun:sqlite";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export async function migrate(db: Database, drizzleDir: string): Promise<void> {
  db.exec(
    "CREATE TABLE IF NOT EXISTS _standalone_migrations (filename TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)",
  );
  const applied = new Set<string>(
    db
      .query("SELECT filename FROM _standalone_migrations")
      .all()
      .map((row) => (row as { filename: string }).filename),
  );

  const files = (await readdir(drizzleDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(drizzleDir, file), "utf8");
    const statements = sql
      .split(/-->\s*statement-breakpoint/g)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    for (const statement of statements) {
      db.exec(statement);
    }
    db.query(
      "INSERT INTO _standalone_migrations (filename, applied_at) VALUES (?, ?)",
    ).run(file, Date.now());
    console.log(`[migrate] aplicada: ${file}`);
  }
}

// Permite rodar isolado: `bun run server/standalone/migrate.ts`
if (import.meta.main) {
  const dbPath =
    process.env.DATABASE_PATH ?? "./data/samba-pass.db";
  const db = new Database(dbPath);
  await migrate(db, join(import.meta.dir, "..", "..", "drizzle"));
  db.close();
  console.log(`[migrate] banco pronto em ${dbPath}`);
}
