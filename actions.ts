import { defineAction, z, type ActionsModule, type Ctx } from "../standalone/sdk";

// --- Adaptação standalone (fora do Muse) ---------------------------------
// Os segredos abaixo NÃO ficam mais fixos no código: eles vêm de variáveis
// de ambiente (.env). Sem elas o servidor recusa iniciar. Veja .env.example
// e o script `bun run hash-admin-password` para gerar o hash da senha.
// ---------------------------------------------------------------------------
function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(
      `Variável de ambiente ${name} não definida. Copie .env.example para .env e preencha.`,
    );
  }
  return value;
}
import { and, asc, desc, eq, gte } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

// Valores padrão dos 3 planos, definidos pelo dono do projeto. Servem de
// reserva para o que a administração ainda não editou na aba Planos
// (tabela plan_settings): nome, valor e direitos de cada plano são
// editáveis e o que está salvo no banco é o que vale.
const DEFAULT_PLANS = [
  { id: "essencial" as const, label: "Essencial", priceCents: 2490 },
  { id: "tradicional" as const, label: "Tradicional", priceCents: 2990 },
  { id: "premium" as const, label: "Premium", priceCents: 3590 },
];

type CouponKindValue = "10" | "20" | "30" | "free";

type PlanItemKindValue = "desconto" | "beneficio";

type PlanSpecificItem = { kind: PlanItemKindValue; text: string };

type PlanDef = {
  id: (typeof DEFAULT_PLANS)[number]["id"];
  label: string;
  priceCents: number;
  perks: string[];
  discounts: string[];
  partnerIds: number[];
  couponKinds: CouponKindValue[];
  specificItems: PlanSpecificItem[];
};

function parsePerks(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

const COUPON_KIND_VALUES: CouponKindValue[] = ["10", "20", "30", "free"];

function parsePartnerIds(raw: string | null | undefined): number[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is number => typeof v === "number" && Number.isInteger(v) && v > 0,
    );
  } catch {
    return [];
  }
}

function parseCouponKinds(raw: string | null | undefined): CouponKindValue[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is CouponKindValue =>
      COUPON_KIND_VALUES.includes(v as CouponKindValue),
    );
  } catch {
    return [];
  }
}

const PLAN_ITEM_KIND_VALUES: PlanItemKindValue[] = ["desconto", "beneficio"];

function parseSpecificItems(
  raw: string | null | undefined,
): PlanSpecificItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: PlanSpecificItem[] = [];
    for (const entry of parsed) {
      if (
        entry != null &&
        typeof entry === "object" &&
        "kind" in entry &&
        "text" in entry &&
        PLAN_ITEM_KIND_VALUES.includes(
          (entry as { kind: unknown }).kind as PlanItemKindValue,
        ) &&
        typeof (entry as { text: unknown }).text === "string" &&
        (entry as { text: string }).text.trim().length > 0
      ) {
        items.push({
          kind: (entry as { kind: PlanItemKindValue }).kind,
          text: (entry as { text: string }).text.trim(),
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

// Carrega os planos com o nome, o valor e os direitos salvos pela
// administração; o que ainda não foi editado usa o padrão acima.
async function loadPlans(ctx: Ctx): Promise<PlanDef[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.planSettings);
  return DEFAULT_PLANS.map((fallback) => {
    const row = rows.find((r) => r.id === fallback.id);
    return {
      id: fallback.id,
      label: row?.label?.trim() ? row.label : fallback.label,
      priceCents:
        row && row.priceCents > 0 ? row.priceCents : fallback.priceCents,
      perks: parsePerks(row?.perks),
      discounts: parsePerks(row?.discounts),
      partnerIds: parsePartnerIds(row?.partnerIds),
      couponKinds: parseCouponKinds(row?.couponKinds),
      specificItems: parseSpecificItems(row?.specificItems),
    };
  });
}

function planPriceCents(plans: PlanDef[], plan: string): number {
  return plans.find((p) => p.id === plan)?.priceCents ?? 2990;
}

const planEnum = z.enum(["essencial", "tradicional", "premium"]);
const paymentMethodEnum = z.enum(["pix", "debito", "credito"]);
const couponKindEnum = z.enum(["10", "20", "30", "free"]);
const planItemKindEnum = z.enum(["desconto", "beneficio"]);

const planSpecificItemOut = z.object({
  kind: planItemKindEnum,
  text: z.string(),
});

// Token de sessão da administração, exigido por todas as ações de gestão.
// É derivado do hash da senha de admin (nunca da senha em si) e só é
// devolvido por verifyAdminPassword quando a senha confere.
const adminTokenField = z.string().min(1).max(200);

const planOut = z.object({
  id: planEnum,
  label: z.string(),
  priceCents: z.number(),
  perks: z.array(z.string()),
  discounts: z.array(z.string()),
  partnerIds: z.array(z.number()),
  couponKinds: z.array(couponKindEnum),
  specificItems: z.array(planSpecificItemOut),
});

const memberOut = z.object({
  id: z.number(),
  name: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  plan: planEnum,
  planLabel: z.string(),
  planPriceCents: z.number(),
  planPerks: z.array(z.string()),
  planDiscounts: z.array(z.string()),
  planPartnerIds: z.array(z.number()),
  planCouponKinds: z.array(couponKindEnum),
  planSpecificItems: z.array(planSpecificItemOut),
  status: z.enum(["ativo", "cancelado"]),
  joinedAt: z.string(),
  currentMonthPaid: z.boolean(),
  hasPassword: z.boolean(),
});

const paymentOut = z.object({
  id: z.number(),
  memberId: z.number(),
  memberName: z.string(),
  memberPlan: planEnum,
  memberPlanLabel: z.string(),
  competence: z.string(),
  amountCents: z.number(),
  status: z.enum(["pago", "pendente"]),
  paymentMethod: paymentMethodEnum.nullable(),
  paidAt: z.string().nullable(),
});

const memberPaymentOut = z.object({
  id: z.number(),
  competence: z.string(),
  amountCents: z.number(),
  status: z.enum(["pago", "pendente"]),
  paymentMethod: paymentMethodEnum.nullable(),
  paidAt: z.string().nullable(),
});

const couponOut = z.object({
  id: z.number(),
  name: z.string(),
  kind: couponKindEnum,
  code: z.string().nullable(),
  active: z.boolean(),
  partnerCount: z.number(),
});

const partnerOut = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  benefit: z.string(),
  city: z.string().nullable(),
  couponId: z.number().nullable(),
  couponName: z.string().nullable(),
  couponKind: couponKindEnum.nullable(),
  couponCode: z.string().nullable(),
  couponActive: z.boolean().nullable(),
  active: z.boolean(),
});

const eventOut = z.object({
  id: z.number(),
  title: z.string(),
  venue: z.string(),
  date: z.string(),
  time: z.string().nullable(),
  memberBenefit: z.string(),
  notes: z.string().nullable(),
});

const benefitOut = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
});

const paymentSettingsOut = z.object({
  pixKey: z.string().nullable(),
  paymentLink: z.string().nullable(),
});

// Textos padrão do aplicativo, usados enquanto a administração não salva
// uma legenda própria na aba Aparência. São os textos que o aplicativo já
// exibia antes de a aparência ser editável — nada é inventado.
const APPEARANCE_DEFAULTS = {
  heroTitle: "SAMBA PASS",
  heroSubtitle:
    "O clube de associados do Laboratório do Samba: descontos, ingressos e vantagens no samba e no pagode.",
  badgeText: "Planos a partir de {preco}/mês · Pix, débito e crédito",
  cardCaption: "Laboratório do Samba · Associado",
  footerText:
    "SAMBA PASS · Laboratório do Samba — o meu, o seu, o nosso laboratório do samba.",
};

const accentColorEnum = z.enum([
  "vermelho",
  "vinho",
  "verde",
  "azul",
  "dourado",
  "preto",
]);
const heroHeightEnum = z.enum(["compacto", "normal", "grande"]);
const cardStyleEnum = z.enum(["vermelho", "preto", "dourado"]);
const appearanceSlotEnum = z.enum(["capa", "fundo", "logo"]);

const appearanceOut = z.object({
  heroTitle: z.string(),
  heroSubtitle: z.string(),
  badgeText: z.string(),
  cardCaption: z.string(),
  welcomeText: z.string().nullable(),
  footerText: z.string(),
  accentColor: accentColorEnum,
  heroHeight: heroHeightEnum,
  cardStyle: cardStyleEnum,
  showBackground: z.boolean(),
  heroImageUrl: z.string().nullable(),
  backgroundImageUrl: z.string().nullable(),
  logoImageUrl: z.string().nullable(),
});

type AppearanceRow = typeof schema.appearanceSettings.$inferSelect;

// Lê a linha única de aparência (id = 1), criando-a com os padrões quando
// ainda não existe, para as gravações seguintes serem simples updates.
async function loadAppearanceRow(ctx: Ctx): Promise<AppearanceRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.appearanceSettings)
    .where(eq(schema.appearanceSettings.id, 1))
    .limit(1);
  const existing = rows[0];
  if (existing) return existing;
  await db.insert(schema.appearanceSettings).values({ id: 1 });
  const created = await db
    .select()
    .from(schema.appearanceSettings)
    .where(eq(schema.appearanceSettings.id, 1))
    .limit(1);
  const row = created[0];
  if (!row) throw new Error("Não foi possível carregar a aparência.");
  return row;
}

// Monta a aparência completa que o cliente exibe: o que a administração
// salvou vale; o que está vazio cai no texto/foto padrão do aplicativo.
async function appearanceToOut(
  ctx: Ctx,
  row: AppearanceRow,
): Promise<z.infer<typeof appearanceOut>> {
  const text = (value: string | null, fallback: string) =>
    value != null && value.trim().length > 0 ? value : fallback;
  return {
    heroTitle: text(row.heroTitle, APPEARANCE_DEFAULTS.heroTitle),
    heroSubtitle: text(row.heroSubtitle, APPEARANCE_DEFAULTS.heroSubtitle),
    badgeText: text(row.badgeText, APPEARANCE_DEFAULTS.badgeText),
    cardCaption: text(row.cardCaption, APPEARANCE_DEFAULTS.cardCaption),
    welcomeText: row.welcomeText?.trim() ? row.welcomeText : null,
    footerText: text(row.footerText, APPEARANCE_DEFAULTS.footerText),
    accentColor: row.accentColor,
    heroHeight: row.heroHeight,
    cardStyle: row.cardStyle,
    showBackground: row.showBackground === 1,
    heroImageUrl: row.heroImageKey
      ? await ctx.blobs.getUrl(row.heroImageKey)
      : null,
    backgroundImageUrl: row.backgroundImageKey
      ? await ctx.blobs.getUrl(row.backgroundImageKey)
      : null,
    logoImageUrl: row.logoImageKey
      ? await ctx.blobs.getUrl(row.logoImageKey)
      : null,
  };
}

// Decodifica o base64 de uma foto enviada pela administração em blocos,
// sem estourar a pilha de argumentos em fotos grandes de celular.
function base64ToBytes(dataBase64: string): Uint8Array {
  const binary = atob(dataBase64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  const CHUNK = 32768;
  for (let offset = 0; offset < binary.length; offset += CHUNK) {
    const slice = binary.slice(offset, offset + CHUNK);
    for (let i = 0; i < slice.length; i++) {
      bytes[offset + i] = slice.charCodeAt(i);
    }
  }
  return bytes;
}

const okResponse = z.object({ ok: z.literal(true) });

function currentCompetence(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type MemberRow = typeof schema.members.$inferSelect;

async function memberToOut(
  ctx: Ctx,
  row: MemberRow,
  competence: string,
  plans: PlanDef[],
): Promise<z.infer<typeof memberOut>> {
  const db = ctx.db<typeof schema>();
  const paid = await db
    .select({ id: schema.payments.id })
    .from(schema.payments)
    .where(
      and(
        eq(schema.payments.memberId, row.id),
        eq(schema.payments.competence, competence),
        eq(schema.payments.status, "pago"),
      ),
    )
    .limit(1);
  const planDef = plans.find((p) => p.id === row.plan);
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    plan: row.plan,
    planLabel: planDef?.label ?? "Tradicional",
    planPriceCents: planPriceCents(plans, row.plan),
    planPerks: planDef?.perks ?? [],
    planDiscounts: planDef?.discounts ?? [],
    planPartnerIds: planDef?.partnerIds ?? [],
    planCouponKinds: planDef?.couponKinds ?? [],
    planSpecificItems: planDef?.specificItems ?? [],
    status: row.status,
    joinedAt: row.joinedAt.toISOString(),
    currentMonthPaid: paid.length > 0,
    hasPassword: row.passwordHash != null && row.passwordHash !== "",
  };
}

// SHA-256 da senha de acesso à Administração, definida pelo dono do projeto.
// Só o hash fica no servidor; a senha em si nunca é guardada nem devolvida.
const ADMIN_PASSWORD_SHA256 = requiredEnv("ADMIN_PASSWORD_SHA256");

// SHA-256 em TypeScript puro (as actions não podem importar módulos do host).
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 8) >> 6) + 1) << 6;
  const msg = new Uint8Array(paddedLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000));

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const w = new Array<number>(64).fill(0);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let block = 0; block < paddedLen; block += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(block + i * 4);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15]!, 7) ^ rotr(w[i - 15]!, 18) ^ (w[i - 15]! >>> 3);
      const s1 = rotr(w[i - 2]!, 17) ^ rotr(w[i - 2]!, 19) ^ (w[i - 2]! >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H as [
      number, number, number, number, number, number, number, number,
    ];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0]! + a) | 0;
    H[1] = (H[1]! + b) | 0;
    H[2] = (H[2]! + c) | 0;
    H[3] = (H[3]! + d) | 0;
    H[4] = (H[4]! + e) | 0;
    H[5] = (H[5]! + f) | 0;
    H[6] = (H[6]! + g) | 0;
    H[7] = (H[7]! + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

function hashesMatch(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// Token de sessão do associado: derivado do hash da senha dele, então trocar
// a senha invalida as sessões abertas. Nunca expõe a senha nem o hash puro.
function memberSessionToken(memberId: number, passwordHash: string): string {
  return sha256Hex(`sambapass-member:${memberId}:${passwordHash}`);
}

const MEMBER_SESSION_ERROR = "Sessão do associado inválida. Entre de novo no seu painel.";

const ADMIN_SESSION_TOKEN = sha256Hex(`sambapass-admin:${requiredEnv("ADMIN_SESSION_SECRET")}`);

// Exige o token de sessão da administração; sem ele, nenhuma ação de gestão
// roda — nem listagens com dados pessoais dos associados.
function requireAdmin(token: string): void {
  if (!hashesMatch(token, ADMIN_SESSION_TOKEN)) {
    throw new Error(
      "Acesso da administração não autorizado. Entre com a senha da administração.",
    );
  }
}

// Confere o token de sessão e devolve o associado; lança erro se não conferir.
async function requireMember(
  ctx: Ctx,
  memberId: number,
  token: string,
): Promise<MemberRow> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.members)
    .where(eq(schema.members.id, memberId))
    .limit(1);
  const row = rows[0];
  if (!row || !row.passwordHash) {
    throw new Error(MEMBER_SESSION_ERROR);
  }
  if (!hashesMatch(memberSessionToken(row.id, row.passwordHash), token)) {
    throw new Error(MEMBER_SESSION_ERROR);
  }
  return row;
}

const redemptionOut = z.object({
  id: z.number(),
  couponId: z.number().nullable(),
  partnerId: z.number().nullable(),
  couponName: z.string(),
  couponKind: couponKindEnum,
  couponCode: z.string().nullable(),
  partnerName: z.string(),
  redeemedAt: z.string(),
});

// Um ingresso Free liberado pela administração para um associado: enquanto
// "disponivel", ele aparece na aba Ingressos Free do painel do associado
// para resgatar; depois do resgate, fica "resgatado" com a data.
const freeTicketOut = z.object({
  id: z.number(),
  couponId: z.number().nullable(),
  partnerId: z.number().nullable(),
  couponName: z.string(),
  couponKind: couponKindEnum,
  couponCode: z.string().nullable(),
  partnerName: z.string(),
  status: z.enum(["disponivel", "resgatado"]),
  grantedAt: z.string(),
  redeemedAt: z.string().nullable(),
});

const adminFreeGrantOut = freeTicketOut.extend({
  memberId: z.number(),
  memberName: z.string(),
  memberPlan: planEnum,
  memberPlanLabel: z.string(),
});

export const Actions = {
  verifyAdminPassword: defineAction({
    description:
      "Checks the password that unlocks the SAMBA PASS Administration view; when it matches, returns the admin session token that every admin action requires.",
    request: z.object({
      password: z.string().min(1).max(100),
    }),
    response: z.object({ ok: z.boolean(), token: z.string().nullable() }),
    async handler(_ctx, args) {
      const ok = hashesMatch(sha256Hex(args.password), ADMIN_PASSWORD_SHA256);
      return { ok, token: ok ? ADMIN_SESSION_TOKEN : null };
    },
  }),

  memberLogin: defineAction({
    description:
      "Logs a SAMBA PASS member into their own panel: the login is their member number (SP-0001), phone or email, checked against the personal access password the admin set for them. Returns the member and a session token on success.",
    request: z.object({
      login: z.string().trim().min(1).max(160),
      password: z.string().min(1).max(100),
    }),
    response: z.object({
      status: z.enum(["ok", "invalid", "no_password", "cancelled"]),
      member: memberOut.nullable(),
      token: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const loginNorm = args.login.trim().toLowerCase();
      const loginDigits = args.login.replace(/\D/g, "");
      const codeMatch = /^sp-?(\d+)$/.exec(loginNorm.replace(/\s+/g, ""));
      const all = await db.select().from(schema.members);
      const candidates = all.filter((m) => {
        if (codeMatch && m.id === Number(codeMatch[1])) return true;
        if (m.email && m.email.trim().toLowerCase() === loginNorm) return true;
        if (m.phone && loginDigits.length >= 8) {
          const phoneDigits = m.phone.replace(/\D/g, "");
          if (phoneDigits === loginDigits) return true;
          if (
            phoneDigits.length >= 10 &&
            loginDigits.length >= 10 &&
            (phoneDigits.endsWith(loginDigits) || loginDigits.endsWith(phoneDigits))
          ) {
            return true;
          }
        }
        return false;
      });
      if (candidates.length === 0) {
        return { status: "invalid" as const, member: null, token: null };
      }
      const passwordHash = sha256Hex(args.password);
      const matched = candidates.find(
        (m) => m.passwordHash != null && hashesMatch(passwordHash, m.passwordHash),
      );
      if (!matched) {
        const anyWithoutPassword = candidates.some((m) => !m.passwordHash);
        return {
          status: anyWithoutPassword ? ("no_password" as const) : ("invalid" as const),
          member: null,
          token: null,
        };
      }
      if (matched.status === "cancelado") {
        return { status: "cancelled" as const, member: null, token: null };
      }
      const plans = await loadPlans(ctx);
      const member = await memberToOut(ctx, matched, currentCompetence(), plans);
      return {
        status: "ok" as const,
        member,
        token: memberSessionToken(matched.id, matched.passwordHash as string),
      };
    },
  }),

  registerMember: defineAction({
    description:
      "Self-registration for a new SAMBA PASS member, done by the visitor themselves in the member area (no admin token): name, phone, optional email, the plan they choose and their own access password. Creates the member as ativo, generates the current month's pending charge at the chosen plan's price, and returns the member plus a session token so they land straight in their own panel. If the phone or email already belongs to a registered member, returns status 'duplicate' and creates nothing.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().min(8).max(30),
      email: z.string().trim().max(160).optional(),
      plan: planEnum,
      password: z.string().min(4).max(100),
    }),
    response: z.object({
      status: z.enum(["ok", "duplicate"]),
      member: memberOut.nullable(),
      token: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const phoneDigits = args.phone.replace(/\D/g, "");
      const emailNorm = args.email?.trim().toLowerCase() ?? "";
      const all = await db.select().from(schema.members);
      const duplicate = all.some((m) => {
        if (emailNorm && m.email && m.email.trim().toLowerCase() === emailNorm) {
          return true;
        }
        if (m.phone && phoneDigits.length >= 8) {
          const existingDigits = m.phone.replace(/\D/g, "");
          if (existingDigits === phoneDigits) return true;
          if (
            existingDigits.length >= 10 &&
            phoneDigits.length >= 10 &&
            (existingDigits.endsWith(phoneDigits) ||
              phoneDigits.endsWith(existingDigits))
          ) {
            return true;
          }
        }
        return false;
      });
      if (duplicate) {
        return { status: "duplicate" as const, member: null, token: null };
      }
      const passwordHash = sha256Hex(args.password);
      const result = await db
        .insert(schema.members)
        .values({
          name: args.name,
          phone: args.phone.trim(),
          email: args.email?.trim() ? args.email.trim() : null,
          plan: args.plan,
          passwordHash,
        })
        .returning({ id: schema.members.id });
      const inserted = result[0];
      if (!inserted) throw new Error("registerMember: insert returned no rows");
      const plans = await loadPlans(ctx);
      const competence = currentCompetence();
      // A primeira mensalidade (mês atual) já nasce pendente no valor do
      // plano escolhido, para o novo associado pagar pelo painel dele.
      await db.insert(schema.payments).values({
        memberId: inserted.id,
        competence,
        amountCents: planPriceCents(plans, args.plan),
        status: "pendente",
      });
      const rows = await db
        .select()
        .from(schema.members)
        .where(eq(schema.members.id, inserted.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("registerMember: member not found after insert");
      const member = await memberToOut(ctx, row, competence, plans);
      ctx.invalidateQueries();
      return {
        status: "ok" as const,
        member,
        token: memberSessionToken(inserted.id, passwordHash),
      };
    },
  }),

  memberSession: defineAction({
    description:
      "Restores a logged-in member's panel data from their session token (member id + token from memberLogin).",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
    }),
    response: z.object({ member: memberOut }),
    async handler(ctx, args) {
      const row = await requireMember(ctx, args.memberId, args.token);
      const plans = await loadPlans(ctx);
      const member = await memberToOut(ctx, row, currentCompetence(), plans);
      return { member };
    },
  }),

  getOverview: defineAction({
    description:
      "Returns SAMBA PASS dashboard totals: member counts, current-month billing summary and upcoming events.",
    request: z.object({ adminToken: adminTokenField }),
    response: z.object({
      competence: z.string(),
      feeCents: z.number(),
      plans: z.array(planOut),
      paymentMethods: z.array(paymentMethodEnum),
      totalMembers: z.number(),
      activeMembers: z.number(),
      paidThisMonth: z.number(),
      pendingThisMonth: z.number(),
      receivedCents: z.number(),
      upcomingEvents: z.array(eventOut),
    }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const competence = currentCompetence();
      const plans = await loadPlans(ctx);
      const allMembers = await db.select().from(schema.members);
      const monthPayments = await db
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.competence, competence));
      const paid = monthPayments.filter((p) => p.status === "pago");
      const today = todayInSaoPaulo();
      const upcoming = await db
        .select()
        .from(schema.events)
        .where(gte(schema.events.date, today))
        .orderBy(asc(schema.events.date))
        .limit(5);
      return {
        competence,
        feeCents: planPriceCents(plans, "tradicional"),
        plans,
        paymentMethods: ["pix", "debito", "credito"] as ("pix" | "debito" | "credito")[],
        totalMembers: allMembers.length,
        activeMembers: allMembers.filter((m) => m.status === "ativo").length,
        paidThisMonth: paid.length,
        pendingThisMonth: monthPayments.length - paid.length,
        receivedCents: paid.reduce((sum, p) => sum + p.amountCents, 0),
        upcomingEvents: upcoming.map((e) => ({
          id: e.id,
          title: e.title,
          venue: e.venue,
          date: e.date,
          time: e.time,
          memberBenefit: e.memberBenefit,
          notes: e.notes,
        })),
      };
    },
  }),

  listPlans: defineAction({
    description:
      "Lists the three SAMBA PASS plans (Essencial, Tradicional, Premium) with the display name, monthly price, included perks (direitos), the plan's discounts written separately by the administration (one per line), partner venues, coupon kinds and specific discount/benefit items. Public: the plan cards are shown to visitors and members.",
    request: z.object({}),
    response: z.object({ plans: z.array(planOut) }),
    async handler(ctx) {
      const plans = await loadPlans(ctx);
      return { plans };
    },
  }),

  updatePlan: defineAction({
    description:
      "Edits one SAMBA PASS plan: its display name, monthly price, the list of perks/rights and accesses it includes, the plan's discounts written separately (free-text lines, e.g. a discount at a specific venue), the partner venues the plan gives access to, the coupon kinds the plan is entitled to, and the plan's specific discount and benefit items (free-text items tagged as desconto or beneficio). Admin only. The new price applies to charges generated from now on; charges already generated keep their amount.",
    request: z.object({
      adminToken: adminTokenField,
      id: planEnum,
      label: z.string().trim().min(1).max(60),
      priceCents: z.number().int().min(100).max(1000000),
      perks: z.array(z.string().trim().min(1).max(160)).max(15),
      discounts: z.array(z.string().trim().min(1).max(160)).max(15),
      partnerIds: z.array(z.number().int().positive()).max(200),
      couponKinds: z.array(couponKindEnum).max(4),
      specificItems: z
        .array(
          z.object({
            kind: planItemKindEnum,
            text: z.string().trim().min(1).max(160),
          }),
        )
        .max(20),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const values = {
        label: args.label,
        priceCents: args.priceCents,
        perks: args.perks.length > 0 ? args.perks.join("\n") : null,
        discounts:
          args.discounts.length > 0 ? args.discounts.join("\n") : null,
        partnerIds:
          args.partnerIds.length > 0
            ? JSON.stringify([...new Set(args.partnerIds)])
            : null,
        couponKinds:
          args.couponKinds.length > 0
            ? JSON.stringify([...new Set(args.couponKinds)])
            : null,
        specificItems:
          args.specificItems.length > 0
            ? JSON.stringify(args.specificItems)
            : null,
        updatedAt: new Date(),
      };
      const existing = await db
        .select({ id: schema.planSettings.id })
        .from(schema.planSettings)
        .where(eq(schema.planSettings.id, args.id))
        .limit(1);
      if (existing.length === 0) {
        await db
          .insert(schema.planSettings)
          .values({ id: args.id, ...values });
      } else {
        await db
          .update(schema.planSettings)
          .set(values)
          .where(eq(schema.planSettings.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listMembers: defineAction({
    description: "Lists all SAMBA PASS members alphabetically with their current-month payment status.",
    request: z.object({ adminToken: adminTokenField }),
    response: z.object({ members: z.array(memberOut) }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const competence = currentCompetence();
      const plans = await loadPlans(ctx);
      const rows = await db
        .select()
        .from(schema.members)
        .orderBy(asc(schema.members.name));
      const members: z.infer<typeof memberOut>[] = [];
      for (const row of rows) {
        members.push(await memberToOut(ctx, row, competence, plans));
      }
      return { members };
    },
  }),

  createMember: defineAction({
    description: "Registers a new SAMBA PASS member on one of the plans (Essencial, Tradicional or Premium), with an optional personal access password for the member's own panel.",
    request: z.object({
      adminToken: adminTokenField,
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(30).optional(),
      email: z.string().trim().max(160).optional(),
      plan: planEnum.optional(),
      password: z.string().trim().min(4).max(100).optional(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.members)
        .values({
          name: args.name,
          phone: args.phone?.trim() ? args.phone.trim() : null,
          email: args.email?.trim() ? args.email.trim() : null,
          plan: args.plan ?? "tradicional",
          passwordHash: args.password ? sha256Hex(args.password) : null,
        })
        .returning({ id: schema.members.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createMember: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateMember: defineAction({
    description: "Updates a member's name, contact info, plan or status (ativo/cancelado). When a new access password is sent, it replaces the member's panel password; when omitted, the current password is kept.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      phone: z.string().trim().max(30).nullable(),
      email: z.string().trim().max(160).nullable(),
      plan: planEnum,
      status: z.enum(["ativo", "cancelado"]),
      password: z.string().trim().min(4).max(100).optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.members)
        .set({
          name: args.name,
          phone: args.phone?.trim() ? args.phone.trim() : null,
          email: args.email?.trim() ? args.email.trim() : null,
          plan: args.plan,
          status: args.status,
          ...(args.password ? { passwordHash: sha256Hex(args.password) } : {}),
        })
        .where(eq(schema.members.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteMember: defineAction({
    description: "Deletes a member and all of their payment records and redeemed coupons.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const statements: BatchItem<"sqlite">[] = [
        db.delete(schema.payments).where(eq(schema.payments.memberId, args.id)),
        db
          .delete(schema.couponRedemptions)
          .where(eq(schema.couponRedemptions.memberId, args.id)),
        db
          .delete(schema.freeTicketGrants)
          .where(eq(schema.freeTicketGrants.memberId, args.id)),
        db.delete(schema.members).where(eq(schema.members.id, args.id)),
      ];
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listPayments: defineAction({
    description: "Lists payments for one competence (YYYY-MM), most recent first, with member names.",
    request: z.object({
      adminToken: adminTokenField,
      competence: z.string().regex(/^\d{4}-\d{2}$/),
    }),
    response: z.object({ payments: z.array(paymentOut) }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const plans = await loadPlans(ctx);
      const rows = await db
        .select({
          payment: schema.payments,
          memberName: schema.members.name,
          memberPlan: schema.members.plan,
        })
        .from(schema.payments)
        .innerJoin(schema.members, eq(schema.payments.memberId, schema.members.id))
        .where(eq(schema.payments.competence, args.competence))
        .orderBy(asc(schema.members.name));
      return {
        payments: rows.map((r) => ({
          id: r.payment.id,
          memberId: r.payment.memberId,
          memberName: r.memberName,
          memberPlan: r.memberPlan,
          memberPlanLabel:
            plans.find((p) => p.id === r.memberPlan)?.label ?? "Tradicional",
          competence: r.payment.competence,
          amountCents: r.payment.amountCents,
          status: r.payment.status,
          paymentMethod: r.payment.paymentMethod,
          paidAt: r.payment.paidAt ? r.payment.paidAt.toISOString() : null,
        })),
      };
    },
  }),

  listMemberPayments: defineAction({
    description:
      "Lists one member's own payment history across all months, most recent first. Requires the member's session token, so a member only ever sees their own history.",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
    }),
    response: z.object({ payments: z.array(memberPaymentOut) }),
    async handler(ctx, args) {
      await requireMember(ctx, args.memberId, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.memberId, args.memberId))
        .orderBy(desc(schema.payments.competence))
        .limit(24);
      return {
        payments: rows.map((p) => ({
          id: p.id,
          competence: p.competence,
          amountCents: p.amountCents,
          status: p.status,
          paymentMethod: p.paymentMethod,
          paidAt: p.paidAt ? p.paidAt.toISOString() : null,
        })),
      };
    },
  }),

  listMyCoupons: defineAction({
    description:
      "Lists the discount coupons the logged-in member has already redeemed, most recent first. Requires the member's session token.",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
    }),
    response: z.object({ redemptions: z.array(redemptionOut) }),
    async handler(ctx, args) {
      await requireMember(ctx, args.memberId, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.couponRedemptions)
        .where(eq(schema.couponRedemptions.memberId, args.memberId))
        .orderBy(desc(schema.couponRedemptions.redeemedAt))
        .limit(50);
      return {
        redemptions: rows.map((r) => ({
          id: r.id,
          couponId: r.couponId,
          partnerId: r.partnerId,
          couponName: r.couponName,
          couponKind: r.couponKind,
          couponCode: r.couponCode,
          partnerName: r.partnerName,
          redeemedAt: r.redeemedAt.toISOString(),
        })),
      };
    },
  }),

  redeemCoupon: defineAction({
    description:
      "Redeems, for the logged-in member, the discount coupon currently applied to a partner. Each member can redeem a partner's coupon only once; redeeming again returns already=true. Requires the member's session token.",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
      partnerId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.literal(true), already: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; already: boolean }> {
      const memberRow = await requireMember(ctx, args.memberId, args.token);
      const db = ctx.db<typeof schema>();
      const partnerRows = await db
        .select()
        .from(schema.partners)
        .where(eq(schema.partners.id, args.partnerId))
        .limit(1);
      const partner = partnerRows[0];
      if (!partner || partner.active !== 1) {
        throw new Error("Este parceiro não está ativo no momento.");
      }
      if (!partner.couponId) {
        throw new Error("Este parceiro não tem cupom de desconto no momento.");
      }
      const couponRows = await db
        .select()
        .from(schema.coupons)
        .where(eq(schema.coupons.id, partner.couponId))
        .limit(1);
      const coupon = couponRows[0];
      if (!coupon || coupon.active !== 1) {
        throw new Error("O cupom deste parceiro não está ativo no momento.");
      }
      // O plano do associado define a quais casas e tipos de cupom ele tem
      // direito (aba Planos da administração). Sem vínculo cadastrado no
      // plano, vale a regra geral: qualquer casa parceira e qualquer tipo.
      const plans = await loadPlans(ctx);
      const memberPlan = plans.find((p) => p.id === memberRow.plan);
      if (
        memberPlan &&
        memberPlan.partnerIds.length > 0 &&
        !memberPlan.partnerIds.includes(partner.id)
      ) {
        throw new Error(
          `O seu plano ${memberPlan.label} não dá direito a esta casa parceira. Veja as casas do seu plano na seção “Meu plano”.`,
        );
      }
      if (
        memberPlan &&
        memberPlan.couponKinds.length > 0 &&
        !memberPlan.couponKinds.includes(coupon.kind)
      ) {
        throw new Error(
          `O seu plano ${memberPlan.label} não dá direito a cupons deste tipo. Veja os tipos do seu plano na seção “Meu plano”.`,
        );
      }
      const existing = await db
        .select({ id: schema.couponRedemptions.id })
        .from(schema.couponRedemptions)
        .where(
          and(
            eq(schema.couponRedemptions.memberId, args.memberId),
            eq(schema.couponRedemptions.partnerId, partner.id),
            eq(schema.couponRedemptions.couponId, coupon.id),
          ),
        )
        .limit(1);
      if (existing.length > 0) {
        return { ok: true as const, already: true };
      }
      await db.insert(schema.couponRedemptions).values({
        memberId: args.memberId,
        couponId: coupon.id,
        partnerId: partner.id,
        couponName: coupon.name,
        couponKind: coupon.kind,
        couponCode: coupon.code,
        partnerName: partner.name,
      });
      ctx.invalidateQueries();
      return { ok: true as const, already: false };
    },
  }),

  listMyFreeTickets: defineAction({
    description:
      "Lists the free tickets the administration released to the logged-in member: the ones still available to redeem first, then the already redeemed ones. Requires the member's session token.",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
    }),
    response: z.object({ grants: z.array(freeTicketOut) }),
    async handler(ctx, args) {
      await requireMember(ctx, args.memberId, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.freeTicketGrants)
        .where(eq(schema.freeTicketGrants.memberId, args.memberId))
        .orderBy(desc(schema.freeTicketGrants.grantedAt))
        .limit(100);
      const toOut = (
        g: (typeof rows)[number],
      ): z.infer<typeof freeTicketOut> => ({
        id: g.id,
        couponId: g.couponId,
        partnerId: g.partnerId,
        couponName: g.couponName,
        couponKind: g.couponKind,
        couponCode: g.couponCode,
        partnerName: g.partnerName,
        status: g.status,
        grantedAt: g.grantedAt.toISOString(),
        redeemedAt: g.redeemedAt ? g.redeemedAt.toISOString() : null,
      });
      const available = rows.filter((g) => g.status === "disponivel");
      const redeemed = rows.filter((g) => g.status === "resgatado");
      return { grants: [...available, ...redeemed].map(toOut) };
    },
  }),

  redeemFreeTicket: defineAction({
    description:
      "Redeems one free ticket the administration released to the logged-in member: marks the grant as resgatado and records it in the member's redeemed coupons, so the ticket shows in 'Meus cupons resgatados' with its code to show at the venue. Redeeming an already redeemed grant returns already=true. Requires the member's session token.",
    request: z.object({
      memberId: z.number().int().positive(),
      token: z.string().min(1).max(200),
      grantId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.literal(true), already: z.boolean() }),
    async handler(ctx, args): Promise<{ ok: true; already: boolean }> {
      await requireMember(ctx, args.memberId, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.freeTicketGrants)
        .where(eq(schema.freeTicketGrants.id, args.grantId))
        .limit(1);
      const grant = rows[0];
      if (!grant || grant.memberId !== args.memberId) {
        throw new Error("Este ingresso não foi liberado para você.");
      }
      if (grant.status === "resgatado") {
        return { ok: true as const, already: true };
      }
      const now = new Date();
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.freeTicketGrants)
          .set({ status: "resgatado", redeemedAt: now })
          .where(eq(schema.freeTicketGrants.id, grant.id)),
        db.insert(schema.couponRedemptions).values({
          memberId: args.memberId,
          couponId: grant.couponId,
          partnerId: grant.partnerId,
          couponName: grant.couponName,
          couponKind: grant.couponKind,
          couponCode: grant.couponCode,
          partnerName: grant.partnerName,
          redeemedAt: now,
        }),
      ];
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { ok: true as const, already: false };
    },
  }),

  generateCharges: defineAction({
    description:
      "Creates a pending charge for the given competence for every active member who does not have one yet, priced by each member's plan.",
    request: z.object({
      adminToken: adminTokenField,
      competence: z.string().regex(/^\d{4}-\d{2}$/),
    }),
    response: z.object({ created: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const plans = await loadPlans(ctx);
      const active = await db
        .select()
        .from(schema.members)
        .where(eq(schema.members.status, "ativo"));
      const existing = await db
        .select()
        .from(schema.payments)
        .where(eq(schema.payments.competence, args.competence));
      const chargedIds = new Set(existing.map((p) => p.memberId));
      const statements: BatchItem<"sqlite">[] = [];
      for (const member of active) {
        if (!chargedIds.has(member.id)) {
          statements.push(
            db.insert(schema.payments).values({
              memberId: member.id,
              competence: args.competence,
              amountCents: planPriceCents(plans, member.plan),
              status: "pendente",
            }),
          );
        }
      }
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { created: statements.length };
    },
  }),

  setPaymentStatus: defineAction({
    description:
      "Marks a payment as pago (recording the date and the payment method: pix, debito or credito) or back to pendente.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      status: z.enum(["pago", "pendente"]),
      paymentMethod: paymentMethodEnum.optional(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.payments)
        .set({
          status: args.status,
          paidAt: args.status === "pago" ? new Date() : null,
          paymentMethod:
            args.status === "pago" ? (args.paymentMethod ?? "pix") : null,
        })
        .where(eq(schema.payments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  updatePaymentMethod: defineAction({
    description: "Changes the payment method (pix, debito or credito) recorded for a paid payment.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      paymentMethod: paymentMethodEnum,
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.payments)
        .set({ paymentMethod: args.paymentMethod })
        .where(eq(schema.payments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deletePayment: defineAction({
    description: "Deletes one payment/charge record.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.payments).where(eq(schema.payments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listPartners: defineAction({
    description: "Lists partner venues and businesses that give SAMBA PASS members discounts and perks, with the discount coupon applied to each one.",
    request: z.object({}),
    response: z.object({ partners: z.array(partnerOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          partner: schema.partners,
          couponName: schema.coupons.name,
          couponKind: schema.coupons.kind,
          couponCode: schema.coupons.code,
          couponActive: schema.coupons.active,
        })
        .from(schema.partners)
        .leftJoin(schema.coupons, eq(schema.partners.couponId, schema.coupons.id))
        .orderBy(asc(schema.partners.name));
      return {
        partners: rows.map((r) => ({
          id: r.partner.id,
          name: r.partner.name,
          category: r.partner.category,
          benefit: r.partner.benefit,
          city: r.partner.city,
          couponId: r.partner.couponId,
          couponName: r.couponName,
          couponKind: r.couponKind,
          couponCode: r.couponCode,
          couponActive: r.couponActive === null ? null : r.couponActive === 1,
          active: r.partner.active === 1,
        })),
      };
    },
  }),

  createPartner: defineAction({
    description: "Adds a new partner venue/business with its member benefit and an optional discount coupon.",
    request: z.object({
      adminToken: adminTokenField,
      name: z.string().trim().min(1).max(120),
      category: z.string().trim().min(1).max(60),
      benefit: z.string().trim().min(1).max(240),
      city: z.string().trim().max(80).optional(),
      couponId: z.number().int().positive().nullable().optional(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.partners)
        .values({
          name: args.name,
          category: args.category,
          benefit: args.benefit,
          city: args.city?.trim() ? args.city.trim() : null,
          couponId: args.couponId ?? null,
        })
        .returning({ id: schema.partners.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createPartner: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updatePartner: defineAction({
    description: "Updates a partner's details, its discount coupon, or activates/deactivates it.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      category: z.string().trim().min(1).max(60),
      benefit: z.string().trim().min(1).max(240),
      city: z.string().trim().max(80).nullable(),
      couponId: z.number().int().positive().nullable(),
      active: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.partners)
        .set({
          name: args.name,
          category: args.category,
          benefit: args.benefit,
          city: args.city?.trim() ? args.city.trim() : null,
          couponId: args.couponId,
          active: args.active ? 1 : 0,
        })
        .where(eq(schema.partners.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deletePartner: defineAction({
    description: "Deletes a partner. Members keep their redeemed-coupon history (it stores a snapshot of the partner's name).",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.couponRedemptions)
          .set({ partnerId: null })
          .where(eq(schema.couponRedemptions.partnerId, args.id)),
        db
          .update(schema.freeTicketGrants)
          .set({ partnerId: null })
          .where(eq(schema.freeTicketGrants.partnerId, args.id)),
        db.delete(schema.partners).where(eq(schema.partners.id, args.id)),
      ];
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setPartnerCoupon: defineAction({
    description:
      "Applies a discount coupon directly to one partner, or removes the partner's coupon when couponId is null.",
    request: z.object({
      adminToken: adminTokenField,
      partnerId: z.number().int().positive(),
      couponId: z.number().int().positive().nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.partners)
        .set({ couponId: args.couponId })
        .where(eq(schema.partners.id, args.partnerId));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  applyCouponToAllPartners: defineAction({
    description:
      "Applies one discount coupon to every partner at once (or removes the coupon from all partners when couponId is null).",
    request: z.object({
      adminToken: adminTokenField,
      couponId: z.number().int().positive().nullable(),
    }),
    response: z.object({ updated: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .update(schema.partners)
        .set({ couponId: args.couponId })
        .returning({ id: schema.partners.id });
      ctx.invalidateQueries();
      return { updated: result.length };
    },
  }),

  setAllPartnersActive: defineAction({
    description: "Activates or deactivates every partner at once.",
    request: z.object({
      adminToken: adminTokenField, active: z.boolean() }),
    response: z.object({ updated: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .update(schema.partners)
        .set({ active: args.active ? 1 : 0 })
        .returning({ id: schema.partners.id });
      ctx.invalidateQueries();
      return { updated: result.length };
    },
  }),

  listCoupons: defineAction({
    description:
      "Lists the discount coupons (10%, 20%, 30% or Free) with how many partners each one is applied to.",
    request: z.object({ adminToken: adminTokenField }),
    response: z.object({ coupons: z.array(couponOut) }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.coupons)
        .orderBy(asc(schema.coupons.id));
      const partners = await db
        .select({ couponId: schema.partners.couponId })
        .from(schema.partners);
      return {
        coupons: rows.map((c) => ({
          id: c.id,
          name: c.name,
          kind: c.kind,
          code: c.code,
          active: c.active === 1,
          partnerCount: partners.filter((p) => p.couponId === c.id).length,
        })),
      };
    },
  }),

  createCoupon: defineAction({
    description: "Creates a discount coupon of kind 10%, 20%, 30% or Free, with an optional code.",
    request: z.object({
      adminToken: adminTokenField,
      name: z.string().trim().min(1).max(120),
      kind: couponKindEnum,
      code: z.string().trim().max(40).optional(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.coupons)
        .values({
          name: args.name,
          kind: args.kind,
          code: args.code?.trim() ? args.code.trim() : null,
        })
        .returning({ id: schema.coupons.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createCoupon: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateCoupon: defineAction({
    description: "Updates a discount coupon's name, kind, code or active flag.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      kind: couponKindEnum,
      code: z.string().trim().max(40).nullable(),
      active: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.coupons)
        .set({
          name: args.name,
          kind: args.kind,
          code: args.code?.trim() ? args.code.trim() : null,
          active: args.active ? 1 : 0,
        })
        .where(eq(schema.coupons.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteCoupon: defineAction({
    description: "Deletes a discount coupon and removes it from every partner that had it.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.partners)
          .set({ couponId: null })
          .where(eq(schema.partners.couponId, args.id)),
        db
          .update(schema.couponRedemptions)
          .set({ couponId: null })
          .where(eq(schema.couponRedemptions.couponId, args.id)),
        db
          .update(schema.freeTicketGrants)
          .set({ couponId: null })
          .where(eq(schema.freeTicketGrants.couponId, args.id)),
        db.delete(schema.coupons).where(eq(schema.coupons.id, args.id)),
      ];
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  grantFreeTickets: defineAction({
    description:
      "Releases free tickets to members: for one Free coupon and one partner venue, creates one available free-ticket grant per chosen member (several members at once — all active members, all active members of one plan, or members picked one by one — and several tickets per member via quantity). Each member then sees the ticket in the 'Ingressos Free' tab of their own panel and redeems it there. Admin only.",
    request: z.object({
      adminToken: adminTokenField,
      couponId: z.number().int().positive(),
      partnerId: z.number().int().positive(),
      memberIds: z.array(z.number().int().positive()).min(1).max(500),
      quantity: z.number().int().min(1).max(20),
    }),
    response: z.object({ created: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const couponRows = await db
        .select()
        .from(schema.coupons)
        .where(eq(schema.coupons.id, args.couponId))
        .limit(1);
      const coupon = couponRows[0];
      if (!coupon) {
        throw new Error("Cupom não encontrado. Crie o cupom Free na aba Cupons.");
      }
      if (coupon.kind !== "free") {
        throw new Error(
          "Esta aba libera só ingressos Free: escolha um cupom do tipo Free (grátis).",
        );
      }
      if (coupon.active !== 1) {
        throw new Error("Este cupom Free está inativo. Ative ele na aba Cupons para liberar.");
      }
      const partnerRows = await db
        .select()
        .from(schema.partners)
        .where(eq(schema.partners.id, args.partnerId))
        .limit(1);
      const partner = partnerRows[0];
      if (!partner) {
        throw new Error("Parceiro não encontrado. Cadastre a casa na aba Parceiros.");
      }
      const memberIdSet = [...new Set(args.memberIds)];
      const memberRows = await db.select().from(schema.members);
      const validIds = new Set(
        memberRows.filter((m) => m.status === "ativo").map((m) => m.id),
      );
      const targetIds = memberIdSet.filter((id) => validIds.has(id));
      if (targetIds.length === 0) {
        throw new Error(
          "Nenhum associado ativo foi escolhido. Escolha ao menos um associado ativo para liberar os ingressos.",
        );
      }
      const statements: BatchItem<"sqlite">[] = [];
      for (const memberId of targetIds) {
        for (let i = 0; i < args.quantity; i++) {
          statements.push(
            db.insert(schema.freeTicketGrants).values({
              memberId,
              couponId: coupon.id,
              partnerId: partner.id,
              couponName: coupon.name,
              couponKind: coupon.kind,
              couponCode: coupon.code,
              partnerName: partner.name,
            }),
          );
        }
      }
      const [first, ...rest] = statements;
      if (first) {
        await db.batch([first, ...rest]);
      }
      ctx.invalidateQueries();
      return { created: statements.length };
    },
  }),

  listFreeTicketGrants: defineAction({
    description:
      "Lists every free-ticket grant the administration released, most recent first, with the member each grant belongs to and whether it was already redeemed. Admin only.",
    request: z.object({ adminToken: adminTokenField }),
    response: z.object({ grants: z.array(adminFreeGrantOut) }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const plans = await loadPlans(ctx);
      const rows = await db
        .select({
          grant: schema.freeTicketGrants,
          memberName: schema.members.name,
          memberPlan: schema.members.plan,
        })
        .from(schema.freeTicketGrants)
        .innerJoin(
          schema.members,
          eq(schema.freeTicketGrants.memberId, schema.members.id),
        )
        .orderBy(desc(schema.freeTicketGrants.grantedAt))
        .limit(300);
      return {
        grants: rows.map((r) => ({
          id: r.grant.id,
          couponId: r.grant.couponId,
          partnerId: r.grant.partnerId,
          couponName: r.grant.couponName,
          couponKind: r.grant.couponKind,
          couponCode: r.grant.couponCode,
          partnerName: r.grant.partnerName,
          status: r.grant.status,
          grantedAt: r.grant.grantedAt.toISOString(),
          redeemedAt: r.grant.redeemedAt ? r.grant.redeemedAt.toISOString() : null,
          memberId: r.grant.memberId,
          memberName: r.memberName,
          memberPlan: r.memberPlan,
          memberPlanLabel:
            plans.find((p) => p.id === r.memberPlan)?.label ?? "Tradicional",
        })),
      };
    },
  }),

  deleteFreeTicketGrant: defineAction({
    description:
      "Removes one free-ticket grant. A grant already redeemed keeps its record in the member's redeemed coupons (which stores a snapshot). Admin only.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.freeTicketGrants)
        .where(eq(schema.freeTicketGrants.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listEvents: defineAction({
    description: "Lists all samba/pagode events, upcoming first, then past ones.",
    request: z.object({}),
    response: z.object({ events: z.array(eventOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.events)
        .orderBy(desc(schema.events.date));
      const today = todayInSaoPaulo();
      const upcoming = rows.filter((e) => e.date >= today);
      const past = rows.filter((e) => e.date < today);
      const toOut = (e: (typeof rows)[number]): z.infer<typeof eventOut> => ({
        id: e.id,
        title: e.title,
        venue: e.venue,
        date: e.date,
        time: e.time,
        memberBenefit: e.memberBenefit,
        notes: e.notes,
      });
      return { events: [...upcoming.reverse(), ...past].map(toOut) };
    },
  }),

  createEvent: defineAction({
    description: "Adds a new event with the benefit SAMBA PASS members get (ticket, discount, etc.).",
    request: z.object({
      adminToken: adminTokenField,
      title: z.string().trim().min(1).max(140),
      venue: z.string().trim().min(1).max(140),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().trim().max(10).optional(),
      memberBenefit: z.string().trim().min(1).max(240),
      notes: z.string().trim().max(400).optional(),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.events)
        .values({
          title: args.title,
          venue: args.venue,
          date: args.date,
          time: args.time?.trim() ? args.time.trim() : null,
          memberBenefit: args.memberBenefit,
          notes: args.notes?.trim() ? args.notes.trim() : null,
        })
        .returning({ id: schema.events.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createEvent: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateEvent: defineAction({
    description: "Updates an event's details.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(140),
      venue: z.string().trim().min(1).max(140),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      time: z.string().trim().max(10).nullable(),
      memberBenefit: z.string().trim().min(1).max(240),
      notes: z.string().trim().max(400).nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.events)
        .set({
          title: args.title,
          venue: args.venue,
          date: args.date,
          time: args.time?.trim() ? args.time.trim() : null,
          memberBenefit: args.memberBenefit,
          notes: args.notes?.trim() ? args.notes.trim() : null,
        })
        .where(eq(schema.events.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteEvent: defineAction({
    description: "Deletes an event.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.events).where(eq(schema.events.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listBenefits: defineAction({
    description: "Lists the general perks included in the SAMBA PASS membership.",
    request: z.object({}),
    response: z.object({ benefits: z.array(benefitOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.benefits)
        .orderBy(asc(schema.benefits.id));
      return {
        benefits: rows.map((b) => ({
          id: b.id,
          title: b.title,
          description: b.description,
        })),
      };
    },
  }),

  createBenefit: defineAction({
    description: "Adds a general membership perk.",
    request: z.object({
      adminToken: adminTokenField,
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().min(1).max(400),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.benefits)
        .values({ title: args.title, description: args.description })
        .returning({ id: schema.benefits.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createBenefit: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateBenefit: defineAction({
    description: "Updates a membership perk.",
    request: z.object({
      adminToken: adminTokenField,
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().min(1).max(400),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.benefits)
        .set({ title: args.title, description: args.description })
        .where(eq(schema.benefits.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteBenefit: defineAction({
    description: "Deletes a membership perk.",
    request: z.object({
      adminToken: adminTokenField, id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await db.delete(schema.benefits).where(eq(schema.benefits.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  getPaymentSettings: defineAction({
    description:
      "Returns the SAMBA PASS payment details the member uses to pay the monthly fee: the project's Pix key and an optional card payment link. Both are null until the administration registers them.",
    request: z.object({}),
    response: z.object({ settings: paymentSettingsOut }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.paymentSettings)
        .where(eq(schema.paymentSettings.id, 1))
        .limit(1);
      const row = rows[0];
      return {
        settings: {
          pixKey: row?.pixKey ?? null,
          paymentLink: row?.paymentLink ?? null,
        },
      };
    },
  }),

  updatePaymentSettings: defineAction({
    description:
      "Saves the project's Pix key and card payment link shown to members so they can pay their SAMBA PASS monthly fee. Admin only.",
    request: z.object({
      adminToken: adminTokenField,
      pixKey: z.string().trim().max(140).nullable(),
      paymentLink: z
        .string()
        .trim()
        .max(600)
        .refine(
          (value) =>
            value === "" || /^https?:\/\/\S+$/i.test(value),
          "Informe um link válido, começando com https://",
        )
        .nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const values = {
        id: 1,
        pixKey: args.pixKey?.trim() ? args.pixKey.trim() : null,
        paymentLink: args.paymentLink?.trim() ? args.paymentLink.trim() : null,
        updatedAt: new Date(),
      };
      const existing = await db
        .select({ id: schema.paymentSettings.id })
        .from(schema.paymentSettings)
        .where(eq(schema.paymentSettings.id, 1))
        .limit(1);
      if (existing.length === 0) {
        await db.insert(schema.paymentSettings).values(values);
      } else {
        await db
          .update(schema.paymentSettings)
          .set({ pixKey: values.pixKey, paymentLink: values.paymentLink, updatedAt: values.updatedAt })
          .where(eq(schema.paymentSettings.id, 1));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  getAppearance: defineAction({
    description:
      "Returns the SAMBA PASS appearance the administration saved in the Appearance tab: the custom cover, background and logo photos (URLs, null when the built-in photo is used), the display captions and the layout choices (accent color, cover height, member card style, background art on/off). Public, because every visitor sees the app layout.",
    request: z.object({}),
    response: z.object({ appearance: appearanceOut }),
    async handler(ctx) {
      const row = await loadAppearanceRow(ctx);
      return { appearance: await appearanceToOut(ctx, row) };
    },
  }),

  updateAppearance: defineAction({
    description:
      "Saves the SAMBA PASS captions and layout choices edited in the admin Appearance tab: header title and subtitle, price badge text, member card caption, member-area welcome message, footer text, accent color, cover height, card style and whether the background art shows. Admin only.",
    request: z.object({
      adminToken: adminTokenField,
      heroTitle: z.string().trim().min(1, "Escreva o título do topo.").max(40),
      heroSubtitle: z.string().trim().min(1, "Escreva a legenda do topo.").max(200),
      badgeText: z.string().trim().min(1, "Escreva o texto do selo.").max(120),
      cardCaption: z
        .string()
        .trim()
        .min(1, "Escreva a legenda da carteirinha.")
        .max(60),
      welcomeText: z.string().trim().max(300).nullable(),
      footerText: z.string().trim().min(1, "Escreva o texto do rodapé.").max(200),
      accentColor: accentColorEnum,
      heroHeight: heroHeightEnum,
      cardStyle: cardStyleEnum,
      showBackground: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      await loadAppearanceRow(ctx);
      await db
        .update(schema.appearanceSettings)
        .set({
          heroTitle: args.heroTitle,
          heroSubtitle: args.heroSubtitle,
          badgeText: args.badgeText,
          cardCaption: args.cardCaption,
          welcomeText: args.welcomeText?.trim() ? args.welcomeText.trim() : null,
          footerText: args.footerText,
          accentColor: args.accentColor,
          heroHeight: args.heroHeight,
          cardStyle: args.cardStyle,
          showBackground: args.showBackground ? 1 : 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.appearanceSettings.id, 1));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setAppearanceImage: defineAction({
    description:
      "Replaces one of the SAMBA PASS photos from the admin Appearance tab: the header cover photo (slot capa), the background art (fundo) or the logo (logo). The uploaded image is stored as an owned blob and shown everywhere that photo appears. Admin only.",
    request: z.object({
      adminToken: adminTokenField,
      slot: appearanceSlotEnum,
      dataBase64: z.string().min(1).max(5_600_000),
      mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const bytes = base64ToBytes(args.dataBase64);
      if (bytes.length === 0 || bytes.length > 4_000_000) {
        throw new Error("A foto precisa ter até 4 MB. Escolha outra foto.");
      }
      const db = ctx.db<typeof schema>();
      const row = await loadAppearanceRow(ctx);
      const oldKey =
        args.slot === "capa"
          ? row.heroImageKey
          : args.slot === "fundo"
            ? row.backgroundImageKey
            : row.logoImageKey;
      const key = `aparencia/${args.slot}-${Date.now()}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      const patch =
        args.slot === "capa"
          ? { heroImageKey: key }
          : args.slot === "fundo"
            ? { backgroundImageKey: key }
            : { logoImageKey: key };
      await db
        .update(schema.appearanceSettings)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(schema.appearanceSettings.id, 1));
      if (oldKey && oldKey !== key) {
        try {
          await ctx.blobs.delete(oldKey);
        } catch {
          // foto antiga já removida: nada a fazer
        }
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  resetAppearanceImage: defineAction({
    description:
      "Restores the built-in SAMBA PASS photo for one slot of the admin Appearance tab (capa, fundo or logo), discarding the custom photo the administration uploaded. Admin only.",
    request: z.object({
      adminToken: adminTokenField,
      slot: appearanceSlotEnum,
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      requireAdmin(args.adminToken);
      const db = ctx.db<typeof schema>();
      const row = await loadAppearanceRow(ctx);
      const oldKey =
        args.slot === "capa"
          ? row.heroImageKey
          : args.slot === "fundo"
            ? row.backgroundImageKey
            : row.logoImageKey;
      const patch =
        args.slot === "capa"
          ? { heroImageKey: null }
          : args.slot === "fundo"
            ? { backgroundImageKey: null }
            : { logoImageKey: null };
      await db
        .update(schema.appearanceSettings)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(schema.appearanceSettings.id, 1));
      if (oldKey) {
        try {
          await ctx.blobs.delete(oldKey);
        } catch {
          // foto já removida: nada a fazer
        }
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
