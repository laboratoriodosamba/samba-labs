// Substituto standalone do `actionFields` do SDK do Muse.
//
// No Muse, `actionFields` é uma macro que lê os schemas Zod das actions e
// devolve atributos de input (ex.: maxLength) para alguns campos de
// formulário. Fora do Muse não há macro: este stub devolve objetos vazios,
// então os `{...FIELDS.createMember.name}` do App continuam válidos e os
// campos funcionam normalmente — só perdem o limite de caracteres vindo do
// schema (a validação continua no servidor). O retorno é `any` de propósito:
// é um stub de compatibilidade, não uma API tipada.

export function actionFields<T = unknown>(): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  // O parâmetro de tipo só existe para compatibilidade com a chamada
  // `actionFields<typeof Actions>()` do App; em runtime o stub ignora.
  const _type: T | undefined = undefined;
  void _type;
  const field = new Proxy({}, { get: () => ({}) });
  return new Proxy({}, { get: () => field });
}
