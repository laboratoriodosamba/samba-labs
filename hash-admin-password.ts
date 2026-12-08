// Gera o hash SHA-256 da senha da Administração para colocar no .env.
// A senha em si nunca é guardada em arquivo: só o hash vai para
// ADMIN_PASSWORD_SHA256. Rode e copie o valor exibido:
//
//   bun run hash-admin-password "sua-senha-forte"
//
// Depois, na primeira entrada na Administração do app hospedado, use a
// senha em texto (a mesma digitada aqui) — o servidor confere o hash.

import { createHash } from "node:crypto";

const password = Bun.argv[2];
if (!password) {
  console.error('Uso: bun run hash-admin-password "sua-senha-forte"');
  process.exit(1);
}
if (password.length < 8) {
  console.error("A senha deve ter ao menos 8 caracteres.");
  process.exit(1);
}
const hash = createHash("sha256").update(password, "utf8").digest("hex");
console.log("Copie esta linha para o seu .env (não compartilhe a senha em texto):");
console.log(`ADMIN_PASSWORD_SHA256=${hash}`);
