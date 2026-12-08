import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const members = sqliteTable("members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  plan: text("plan", { enum: ["essencial", "tradicional", "premium"] })
    .notNull()
    .default("tradicional"),
  status: text("status", { enum: ["ativo", "cancelado"] })
    .notNull()
    .default("ativo"),
  // Hash SHA-256 da senha de acesso do próprio associado ao painel dele.
  // A senha em si nunca é guardada; nulo = associado ainda sem senha.
  passwordHash: text("password_hash"),
  joinedAt: integer("joined_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  memberId: integer("member_id")
    .notNull()
    .references(() => members.id),
  competence: text("competence").notNull(), // "YYYY-MM"
  amountCents: integer("amount_cents").notNull().default(2990),
  status: text("status", { enum: ["pago", "pendente"] })
    .notNull()
    .default("pendente"),
  paymentMethod: text("payment_method", {
    enum: ["pix", "debito", "credito"],
  }),
  paidAt: integer("paid_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const coupons = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind", { enum: ["10", "20", "30", "free"] })
    .notNull()
    .default("10"),
  code: text("code"),
  active: integer("active").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const partners = sqliteTable("partners", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("Casa de show"),
  benefit: text("benefit").notNull(),
  city: text("city"),
  couponId: integer("coupon_id").references(() => coupons.id),
  active: integer("active").notNull().default(1),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Cupons que cada associado já resgatou. Guarda uma cópia (snapshot) do nome,
// tipo e código do cupom e do nome do parceiro na hora do resgate, para o
// histórico continuar de pé mesmo se o cupom ou o parceiro forem excluídos.
export const couponRedemptions = sqliteTable("coupon_redemptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  memberId: integer("member_id")
    .notNull()
    .references(() => members.id),
  couponId: integer("coupon_id").references(() => coupons.id),
  partnerId: integer("partner_id").references(() => partners.id),
  couponName: text("coupon_name").notNull(),
  couponKind: text("coupon_kind", { enum: ["10", "20", "30", "free"] })
    .notNull()
    .default("10"),
  couponCode: text("coupon_code"),
  partnerName: text("partner_name").notNull(),
  redeemedAt: integer("redeemed_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Liberações de ingressos Free feitas pela administração para associados
// específicos (um a um ou em conjunto). Cada linha é UMA liberação de um
// cupom Free para um associado, com snapshot do nome/tipo/código do cupom e
// do nome do parceiro na hora da liberação — o histórico continua de pé
// mesmo se o cupom ou o parceiro forem excluídos. O associado resgata o
// ingresso no painel dele (status "disponivel" -> "resgatado", com a data
// do resgate); o resgate também entra em `coupon_redemptions`, ao lado dos
// cupons que ele resgatou direto nas casas parceiras.
export const freeTicketGrants = sqliteTable("free_ticket_grants", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  memberId: integer("member_id")
    .notNull()
    .references(() => members.id),
  couponId: integer("coupon_id").references(() => coupons.id),
  partnerId: integer("partner_id").references(() => partners.id),
  couponName: text("coupon_name").notNull(),
  couponKind: text("coupon_kind", { enum: ["10", "20", "30", "free"] })
    .notNull()
    .default("free"),
  couponCode: text("coupon_code"),
  partnerName: text("partner_name").notNull(),
  status: text("status", { enum: ["disponivel", "resgatado"] })
    .notNull()
    .default("disponivel"),
  grantedAt: integer("granted_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  redeemedAt: integer("redeemed_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  venue: text("venue").notNull(),
  date: text("date").notNull(), // "YYYY-MM-DD"
  time: text("time"),
  memberBenefit: text("member_benefit").notNull(),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const benefits = sqliteTable("benefits", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Os 3 planos do SAMBA PASS, editáveis pela administração na aba Planos:
// nome de exibição, valor mensal e a lista de direitos de cada plano
// (`perks` guarda um direito por linha; nulo/vazio = nenhum direito
// cadastrado ainda). A migração 0007 cria as três linhas com os nomes e
// valores que o dono do projeto já tinha definido (Essencial R$ 24,90,
// Tradicional R$ 29,90, Premium R$ 35,90); os direitos começam vazios e a
// equipe escreve o que cada plano dá direito.
//
// A migração 0008 acrescenta o que mais a aba Planos edita por plano:
// `partnerIds` = casas parceiras a que o plano dá direito (JSON com os ids
// de `partners`; nulo = nenhuma casa vinculada ainda) e `couponKinds` =
// tipos de cupom a que o plano dá direito (JSON com "10"/"20"/"30"/"free";
// nulo = nenhum tipo vinculado). Ela também criou `discount_kind`, o antigo
// desconto único fixo do plano.
//
// A migração 0009 acrescenta `specificItems`: os itens específicos de
// desconto e benefício de cada plano (JSON com objetos
// `{ kind: "desconto" | "beneficio", text }`; nulo = nenhum item
// cadastrado ainda). São os itens pontuais que a equipe escreve para cada
// plano — ex.: um desconto específico numa casa ou um benefício avulso —
// além dos direitos gerais (`perks`).
//
// A migração 0010 acrescenta `discounts`: os descontos de cada plano
// escritos separadamente pela equipe, um por linha (mesmo formato de
// `perks`; nulo/vazio = nenhum desconto cadastrado ainda). Eles substituem
// o antigo desconto único fixo (`discount_kind`, que deixa de ser lido e
// editado): quem tinha um desconto único definido ganha a linha
// equivalente em `discounts` na própria migração, para nada se perder.
export const planSettings = sqliteTable("plan_settings", {
  id: text("id").primaryKey(), // "essencial" | "tradicional" | "premium"
  label: text("label").notNull(),
  priceCents: integer("price_cents").notNull(),
  perks: text("perks"),
  discounts: text("discounts"),
  partnerIds: text("partner_ids"),
  couponKinds: text("coupon_kinds"),
  specificItems: text("specific_items"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Dados de recebimento definidos pela administração (linha única, id = 1):
// a chave Pix e o link de pagamento que o associado usa para pagar a
// mensalidade. Começa vazia — nada é inventado; a equipe cadastra os dados
// reais na aba Pagamento da Administração.
export const paymentSettings = sqliteTable("payment_settings", {
  id: integer("id").primaryKey(),
  pixKey: text("pix_key"),
  paymentLink: text("payment_link"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Aparência do aplicativo, editável pela administração na aba Aparência
// (linha única, id = 1): as fotos do topo, do fundo e da logo (chaves de
// blob em ctx.blobs; nulo = foto padrão embutida no aplicativo), as
// legendas/textos exibidos (nulo = texto padrão do aplicativo) e as
// escolhas de layout (cor principal, altura da foto do topo, estilo da
// carteirinha e mostrar ou não a arte de fundo). Começa sem linha: o
// aplicativo inteiro usa os padrões até a equipe salvar alguma mudança.
export const appearanceSettings = sqliteTable("appearance_settings", {
  id: integer("id").primaryKey(),
  heroImageKey: text("hero_image_key"),
  backgroundImageKey: text("background_image_key"),
  logoImageKey: text("logo_image_key"),
  heroTitle: text("hero_title"),
  heroSubtitle: text("hero_subtitle"),
  badgeText: text("badge_text"),
  cardCaption: text("card_caption"),
  welcomeText: text("welcome_text"),
  footerText: text("footer_text"),
  accentColor: text("accent_color", {
    enum: ["vermelho", "vinho", "verde", "azul", "dourado", "preto"],
  })
    .notNull()
    .default("vermelho"),
  heroHeight: text("hero_height", { enum: ["compacto", "normal", "grande"] })
    .notNull()
    .default("normal"),
  cardStyle: text("card_style", { enum: ["vermelho", "preto", "dourado"] })
    .notNull()
    .default("vermelho"),
  showBackground: integer("show_background").notNull().default(1),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
