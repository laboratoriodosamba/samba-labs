import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BadgePercent,
CalendarDays,
Check,
ChevronLeft,
ChevronRight,
CircleAlert,
Clock,
Copy,
CreditCard,
ExternalLink,
Gift,
History,
Home,
IdCard,
Image as ImageIcon,
KeyRound,
Layers,
ListChecks,
Lock,
LogOut,
Mail,
MapPin,
Pencil,
Palette,
Phone,
Plus,
QrCode,
RotateCcw,
Search,
ShieldCheck,
SlidersHorizontal,
Sparkles,
Store,
Ticket,
TicketPercent,
Trash2,
Type,
Upload,
UserPlus,
Users,
Wallet,
X,
} from "lucide-react";
import { fileToBase64 } from "./file-base64";
import { actionFields } from "./action-fields";
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import heroImage from "./assets/media-generation-roda-de-samba-0-c3fe8a68-b163-418a-a5aa-26bc9f88852b.webp";
import logoImage from "./assets/logo-laboratorio-do-samba.webp";

const FIELDS = actionFields<typeof Actions>();

type Member = ApiResponse<typeof api, "listMembers">["members"][number];
type Payment = ApiResponse<typeof api, "listPayments">["payments"][number];
type MemberPayment = ApiResponse<typeof api, "listMemberPayments">["payments"][number];
type MyCoupon = ApiResponse<typeof api, "listMyCoupons">["redemptions"][number];
type FreeTicket = ApiResponse<typeof api, "listMyFreeTickets">["grants"][number];
type FreeGrant = ApiResponse<typeof api, "listFreeTicketGrants">["grants"][number];
type Partner = ApiResponse<typeof api, "listPartners">["partners"][number];
type Coupon = ApiResponse<typeof api, "listCoupons">["coupons"][number];
type CouponKind = Coupon["kind"];
type EventItem = ApiResponse<typeof api, "listEvents">["events"][number];
type Benefit = ApiResponse<typeof api, "listBenefits">["benefits"][number];
type PaymentSettings = ApiResponse<typeof api, "getPaymentSettings">["settings"];
type Appearance = ApiResponse<typeof api, "getAppearance">["appearance"];
type AppearanceSlot = "capa" | "fundo" | "logo";
type AccentColorId = Appearance["accentColor"];
type HeroHeightId = Appearance["heroHeight"];
type CardStyleId = Appearance["cardStyle"];
type Plan = ApiResponse<typeof api, "listPlans">["plans"][number];
type PlanSpecificItem = Plan["specificItems"][number];
type PlanItemKind = PlanSpecificItem["kind"];
type Overview = ApiResponse<typeof api, "getOverview">;
type PlanId = Member["plan"];
type PaymentMethod = "pix" | "debito" | "credito";

const PLANS: { id: PlanId; label: string; priceCents: number }[] = [
  { id: "essencial", label: "Essencial", priceCents: 2490 },
  { id: "tradicional", label: "Tradicional", priceCents: 2990 },
  { id: "premium", label: "Premium", priceCents: 3590 },
];

const PAYMENT_METHODS: { id: PaymentMethod; label: string }[] = [
  { id: "pix", label: "Pix" },
  { id: "debito", label: "Débito" },
  { id: "credito", label: "Crédito" },
];

function paymentMethodLabel(method: string | null | undefined): string {
  return PAYMENT_METHODS.find((m) => m.id === method)?.label ?? "Pix";
}

const COUPON_KINDS: { id: CouponKind; label: string; short: string }[] = [
  { id: "10", label: "10% de desconto", short: "10% OFF" },
  { id: "20", label: "20% de desconto", short: "20% OFF" },
  { id: "30", label: "30% de desconto", short: "30% OFF" },
  { id: "free", label: "Free (grátis)", short: "FREE" },
];

function couponKindShort(kind: string | null | undefined): string {
  return COUPON_KINDS.find((k) => k.id === kind)?.short ?? "";
}

function couponKindLabel(kind: string | null | undefined): string {
  return COUPON_KINDS.find((k) => k.id === kind)?.label ?? "";
}

/* ---------- aparência (fotos, legendas e layout editáveis) ---------- */

// Aparência padrão do aplicativo — os mesmos textos e escolhas que o app
// já tinha antes de a aba Aparência existir. Vale enquanto a consulta de
// aparência não volta e para o que a administração ainda não mudou.
const DEFAULT_APPEARANCE: Appearance = {
  heroTitle: "SAMBA PASS",
  heroSubtitle:
    "O clube de associados do Laboratório do Samba: descontos, ingressos e vantagens no samba e no pagode.",
  badgeText: "Planos a partir de {preco}/mês · Pix, débito e crédito",
  cardCaption: "Laboratório do Samba · Associado",
  welcomeText: null,
  footerText:
    "SAMBA PASS · Laboratório do Samba — o meu, o seu, o nosso laboratório do samba.",
  accentColor: "vermelho",
  heroHeight: "normal",
  cardStyle: "vermelho",
  showBackground: true,
  heroImageUrl: null,
  backgroundImageUrl: null,
  logoImageUrl: null,
};

const AppearanceContext = createContext<Appearance>(DEFAULT_APPEARANCE);

function useAppearance(): Appearance {
  return useContext(AppearanceContext);
}

// Paletas da cor principal. "vermelho" é a cor que o aplicativo já usa
// (inclusive a variante do modo escuro do tema), então ela não injeta
// nenhuma variável; as outras valem para o aplicativo inteiro.
const ACCENT_PALETTES: {
  id: AccentColorId;
  label: string;
  accent: string;
  strong: string;
}[] = [
  { id: "vermelho", label: "Vermelho", accent: "#c1272d", strong: "#9c1c22" },
  { id: "vinho", label: "Vinho", accent: "#8e2a4e", strong: "#6f2140" },
  { id: "verde", label: "Verde", accent: "#1e7d46", strong: "#166638" },
  { id: "azul", label: "Azul", accent: "#1d5fa8", strong: "#174c86" },
  { id: "dourado", label: "Dourado", accent: "#b97e14", strong: "#96650e" },
  { id: "preto", label: "Preto", accent: "#3a352f", strong: "#26221f" },
];

const CARD_GRADIENTS: Record<CardStyleId, string> = {
  vermelho: "linear-gradient(135deg, #9c1c22 0%, #c1272d 55%, #7d151a 100%)",
  preto: "linear-gradient(135deg, #2b2320 0%, #171210 55%, #000000 100%)",
  dourado: "linear-gradient(135deg, #96650e 0%, #c98f1b 55%, #7d550a 100%)",
};

const CARD_STYLE_OPTIONS: { id: CardStyleId; label: string }[] = [
  { id: "vermelho", label: "Vermelho" },
  { id: "preto", label: "Preto" },
  { id: "dourado", label: "Dourado" },
];

const HERO_HEIGHTS: Record<HeroHeightId, string> = {
  compacto: "pt-20 sm:pt-24",
  normal: "pt-36 sm:pt-44",
  grande: "pt-52 sm:pt-64",
};

const HERO_HEIGHT_OPTIONS: { id: HeroHeightId; label: string }[] = [
  { id: "compacto", label: "Compacta" },
  { id: "normal", label: "Normal" },
  { id: "grande", label: "Grande" },
];

// O título do topo é exibido em duas cores: a última palavra vai em
// dourado, como já era com "SAMBA PASS".
function heroTitleParts(title: string): { head: string; tail: string } {
  const idx = title.lastIndexOf(" ");
  if (idx <= 0) return { head: title, tail: "" };
  return { head: title.slice(0, idx), tail: title.slice(idx + 1) };
}

/** Chip do cupom aplicado a um parceiro (só aparece com cupom ativo). */
function PartnerCouponChip({ partner }: { partner: Partner }) {
  if (!partner.couponId || !partner.couponKind || partner.couponActive === false) {
    return null;
  }
  return (
    <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-sm font-bold text-white">
      <TicketPercent size={15} aria-hidden /> Cupom {couponKindShort(partner.couponKind)}
      {partner.couponName ? ` · ${partner.couponName}` : ""}
      {partner.couponCode ? ` · ${partner.couponCode}` : ""}
    </p>
  );
}

/** Casas parceiras e tipos de cupom que um plano dá direito. */
function PlanEntitlements({
  partnerIds,
  couponKinds,
  partners,
  onDark = false,
}: {
  partnerIds: number[];
  couponKinds: CouponKind[];
  partners: Partner[];
  onDark?: boolean;
}) {
  if (partnerIds.length === 0 && couponKinds.length === 0) {
    return null;
  }
  const textCls = onDark ? "text-white/90" : "text-[var(--text)]";
  return (
    <div className="space-y-1.5">
      {partnerIds.length > 0 ? (
        <p className={`flex items-start gap-1.5 text-sm ${textCls}`}>
          <Store size={15} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            <strong>Casas deste plano:</strong>{" "}
            {partnerIds
              .map((id) => partners.find((p) => p.id === id)?.name ?? "Casa parceira")
              .join(", ")}
          </span>
        </p>
      ) : null}
      {couponKinds.length > 0 ? (
        <p className={`flex items-start gap-1.5 text-sm ${textCls}`}>
          <TicketPercent size={15} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            <strong>Cupons deste plano:</strong>{" "}
            {couponKinds.map((k) => couponKindShort(k)).join(" · ")}
          </span>
        </p>
      ) : null}
    </div>
  );
}

/** Itens específicos de desconto e benefício de um plano, escritos pela equipe. */
function PlanSpecificItems({
  items,
  onDark = false,
}: {
  items: PlanSpecificItem[];
  onDark?: boolean;
}) {
  if (items.length === 0) return null;
  const textCls = onDark ? "text-white/90" : "text-[var(--text)]";
  const discounts = items.filter((i) => i.kind === "desconto");
  const benefits = items.filter((i) => i.kind === "beneficio");
  return (
    <div className="space-y-2">
      {discounts.length > 0 ? (
        <div>
          <p className={`flex items-center gap-1.5 text-sm font-bold ${textCls}`}>
            <BadgePercent size={15} className="shrink-0" aria-hidden /> Descontos deste plano
          </p>
          <ul className="mt-1 space-y-1">
            {discounts.map((item, idx) => (
              <li key={`d-${idx}`} className={`flex items-start gap-1.5 text-sm ${textCls}`}>
                <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {item.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {benefits.length > 0 ? (
        <div>
          <p className={`flex items-center gap-1.5 text-sm font-bold ${textCls}`}>
            <Gift size={15} className="shrink-0" aria-hidden /> Benefícios deste plano
          </p>
          <ul className="mt-1 space-y-1">
            {benefits.map((item, idx) => (
              <li key={`b-${idx}`} className={`flex items-start gap-1.5 text-sm ${textCls}`}>
                <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {item.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Descontos de um plano, escritos separadamente pela equipe (um por linha). */
function PlanDiscounts({
  discounts,
  onDark = false,
}: {
  discounts: string[];
  onDark?: boolean;
}) {
  if (discounts.length === 0) return null;
  const textCls = onDark ? "text-white/90" : "text-[var(--text)]";
  return (
    <div>
      <p className={`flex items-center gap-1.5 text-sm font-bold ${textCls}`}>
        <BadgePercent size={15} className="shrink-0" aria-hidden /> Descontos deste plano
      </p>
      <ul className="mt-1 space-y-1">
        {discounts.map((discount) => (
          <li key={discount} className={`flex items-start gap-1.5 text-sm ${textCls}`}>
            <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {discount}
          </li>
        ))}
      </ul>
    </div>
  );
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatMoney(cents: number): string {
  return brl.format(cents / 100);
}

/** Converte o valor digitado ("29,90", "29.90" ou "35") em centavos. */
function parseMoneyInput(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

function competenceNow(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

function todaySaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function competenceLabel(competence: string): string {
  const d = new Date(`${competence}-01T12:00:00`);
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function shiftCompetence(competence: string, delta: number): string {
  const [y = 1970, m = 1] = competence.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatEventDate(date: string): string {
  const d = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

function memberCode(id: number): string {
  return `SP-${String(id).padStart(4, "0")}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.charAt(0) ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? "") : "";
  return (first + last).toUpperCase();
}

/* ---------- shared UI bits ---------- */

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-display text-2xl tracking-wide text-[var(--text)]">
      {children}
    </h2>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-[var(--radius)] border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center text-sm text-[var(--dim)]">
      {text}
    </div>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="flex items-center gap-1.5 text-sm text-[var(--accent)]">
      <CircleAlert size={16} aria-hidden /> {message}
    </p>
  );
}

const inputCls =
  "w-full rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base text-[var(--text)] placeholder:text-[var(--dim)] focus:outline-2 focus:outline-[var(--gold)]";
const labelCls = "block text-sm font-semibold text-[var(--text)] mb-1";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white transition-colors hover:bg-[var(--accent-strong)] disabled:opacity-50";
const ghostBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--text)]";

function StatusPill({ paid, cancelled }: { paid?: boolean; cancelled?: boolean }) {
  if (cancelled) {
    return (
      <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">
        Cancelado
      </span>
    );
  }
  return paid ? (
    <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-semibold text-white">
      Em dia
    </span>
  ) : (
    <span className="rounded-full bg-[var(--gold)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
      Pendente no mês
    </span>
  );
}

/* ---------- pagar a mensalidade (Pix e link) ---------- */

/**
 * Mostra ao associado como pagar: a chave Pix do projeto (com botão de
 * copiar) e/ou o link de pagamento, conforme a administração cadastrou na
 * aba Pagamento. Sem nada cadastrado, avisa para falar com a equipe —
 * nenhum dado de pagamento é inventado.
 */
function PayNow({ settings, amountCents }: { settings: PaymentSettings; amountCents?: number }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  async function copyPixKey() {
    if (!settings.pixKey) return;
    try {
      await navigator.clipboard.writeText(settings.pixKey);
      setCopied(true);
      setCopyError(null);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError("Não deu para copiar sozinho: toque e segure na chave Pix para copiar.");
    }
  }

  if (!settings.pixKey && !settings.paymentLink) {
    return (
      <p className="text-sm text-[var(--dim)]">
        A equipe ainda não cadastrou a chave Pix nem o link de pagamento aqui.
        Fale com a equipe do Laboratório do Samba para receber os dados e pagar
        a sua mensalidade.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {amountCents != null ? (
        <p className="text-sm text-[var(--dim)]">
          Valor da mensalidade:{" "}
          <strong className="text-[var(--text)]">{formatMoney(amountCents)}</strong>
        </p>
      ) : null}
      {settings.pixKey ? (
        <div>
          <p className={labelCls}>Chave Pix do Laboratório do Samba</p>
          <div className="flex items-stretch gap-2">
            <p className="min-w-0 flex-1 select-all break-all rounded-[10px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 font-mono text-sm text-[var(--text)]">
              {settings.pixKey}
            </p>
            <button
              type="button"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-strong)]"
              onClick={() => void copyPixKey()}
              aria-label="Copiar a chave Pix"
            >
              {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
              {copied ? "Copiada!" : "Copiar"}
            </button>
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Abra o app do seu banco, pague para esta chave Pix e guarde o comprovante.
          </p>
          {copyError ? <FormError message={copyError} /> : null}
        </div>
      ) : null}
      {settings.paymentLink ? (
        <div>
          <a
            href={settings.paymentLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--gold)] px-5 py-2.5 font-semibold text-[var(--ink)] transition-opacity hover:opacity-90"
          >
            <ExternalLink size={17} aria-hidden /> Pagar pelo link de pagamento
          </a>
          <p className="mt-1 text-xs text-[var(--dim)]">
            O link abre a página de pagamento (cartão de crédito, débito ou Pix)
            fora do aplicativo.
          </p>
        </div>
      ) : null}
      <p className="text-xs text-[var(--dim)]">
        Depois de pagar, a equipe confirma o recebimento e a mensalidade aparece
        como paga aqui no seu painel.
      </p>
    </div>
  );
}

/* ---------- carteirinha digital ---------- */

function MemberCard({ member, competence }: { member: Member; competence: string }) {
  const appearance = useAppearance();
  const active = member.status === "ativo";
  const ok = active && member.currentMonthPaid;
  return (
    <div
      className="relative overflow-hidden rounded-[20px] p-5 text-white shadow-lg"
      style={{
        background: CARD_GRADIENTS[appearance.cardStyle],
      }}
    >
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full opacity-25"
        style={{ background: "radial-gradient(circle, #e8a33d 0%, transparent 70%)" }}
        aria-hidden
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={appearance.logoImageUrl ?? logoImage}
            alt="Logo do Laboratório do Samba Talk Cast"
            className="h-14 w-14 shrink-0 rounded-[12px] object-cover ring-1 ring-white/30"
          />
          <div>
            <p className="font-display text-3xl leading-none tracking-wider">SAMBA PASS</p>
            <p className="mt-1 text-xs font-medium uppercase tracking-widest text-white/75">
              {appearance.cardCaption}
            </p>
          </div>
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--gold)] font-display text-lg text-[var(--ink)]">
          {initials(member.name)}
        </span>
      </div>
      <div className="relative mt-6">
        <p className="text-xs uppercase tracking-widest text-white/70">Nome</p>
        <p className="text-lg font-bold leading-tight">{member.name}</p>
      </div>
      <div className="relative mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-white/70">Nº do associado</p>
          <p className="font-display text-xl tracking-widest">{memberCode(member.id)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-widest text-white/70">Plano</p>
          <p className="font-semibold">
            {member.planLabel} · {formatMoney(member.planPriceCents)}/mês
          </p>
        </div>
      </div>
      <div className="relative mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-white/70">Pagamento</p>
          <p className="text-sm font-medium text-white/90">Pix, débito ou crédito</p>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-widest text-white/70">
            {competenceLabel(competence)}
          </p>
          <p className="font-semibold">{!active ? "Cancelado" : ok ? "Em dia" : "Pendente"}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- início ---------- */

function HomeTab({
  overview,
  members,
  onSeeMembers,
  onSeeEvents,
}: {
  overview: Overview;
  members: Member[];
  onSeeMembers: () => void;
  onSeeEvents: () => void;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const partnersQuery = useQuery({
    queryKey: ["partners"],
    queryFn: () => api.listPartners({}),
  });
  const allPartners: Partner[] = partnersQuery.data?.partners ?? [];
  const selected =
    members.find((m) => m.id === selectedId) ?? members[0] ?? null;

  return (
    <div className="space-y-8">
      <section aria-label="Carteirinha digital">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Carteirinha digital</SectionTitle>
          <IdCard className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {members.length === 0 ? (
          <EmptyState text="Nenhum associado cadastrado ainda. Cadastre o primeiro associado na aba Associados para gerar a carteirinha." />
        ) : (
          <div className="space-y-3">
            <label className="block">
              <span className="sr-only">Escolher associado</span>
              <select
                aria-label="Escolher associado para ver a carteirinha"
                className={inputCls}
                value={selected?.id ?? ""}
                onChange={(e) => setSelectedId(Number(e.target.value))}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} · {memberCode(m.id)}
                  </option>
                ))}
              </select>
            </label>
            {selected ? (
              <MemberCard member={selected} competence={overview.competence} />
            ) : null}
            <p className="text-sm text-[var(--dim)]">
              Mostre a carteirinha na entrada das casas parceiras para garantir
              seu desconto e seus ingressos de associado.
            </p>
          </div>
        )}
      </section>

      <section aria-label="Planos SAMBA PASS">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Planos SAMBA PASS</SectionTitle>
          <Wallet className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {overview.plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-[var(--radius)] p-4 shadow-sm ${
                plan.id === "tradicional"
                  ? "bg-[var(--accent)] text-white"
                  : "bg-[var(--surface)]"
              }`}
            >
              <p
                className={`text-xs font-bold uppercase tracking-widest ${
                  plan.id === "tradicional" ? "text-white/80" : "text-[var(--dim)]"
                }`}
              >
                {plan.label}
              </p>
              <p className="mt-1 font-display text-4xl leading-none">
                {formatMoney(plan.priceCents)}
                <span className="text-base">/mês</span>
              </p>
              {plan.perks.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {plan.perks.map((perk) => (
                    <li
                      key={perk}
                      className={`flex items-start gap-1.5 text-sm ${
                        plan.id === "tradicional" ? "text-white/90" : "text-[var(--text)]"
                      }`}
                    >
                      <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {perk}
                    </li>
                  ))}
                </ul>
              ) : (
                <p
                  className={`mt-2 text-sm ${
                    plan.id === "tradicional" ? "text-white/85" : "text-[var(--dim)]"
                  }`}
                >
                  Descontos, ingressos e vantagens nas casas parceiras.
                </p>
              )}
              <div className="mt-3">
                <PlanEntitlements
                  partnerIds={plan.partnerIds}
                  couponKinds={plan.couponKinds}
                  partners={allPartners}
                  onDark={plan.id === "tradicional"}
                />
                {plan.discounts.length > 0 ? (
                  <div className="mt-3">
                    <PlanDiscounts
                      discounts={plan.discounts}
                      onDark={plan.id === "tradicional"}
                    />
                  </div>
                ) : null}
                {plan.specificItems.length > 0 ? (
                  <div className="mt-3">
                    <PlanSpecificItems
                      items={plan.specificItems}
                      onDark={plan.id === "tradicional"}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
          <p className="text-sm font-bold text-[var(--text)]">Formas de pagamento aceitas</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <QrCode size={15} aria-hidden /> Pix
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <CreditCard size={15} aria-hidden /> Cartão de débito
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <CreditCard size={15} aria-hidden /> Cartão de crédito
            </span>
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            Na aba Mensalidades, ao marcar um pagamento como pago, escolha como o associado pagou.
            A chave Pix e o link de pagamento que o associado usa para pagar ficam na aba Pagamento.
          </p>
        </div>
      </section>

      <section aria-label="Resumo do mês">
        <SectionTitle>Resumo de {competenceLabel(overview.competence)}</SectionTitle>
        <div className="mt-3 grid grid-cols-3 gap-3">
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 text-center shadow-sm">
            <p className="font-display text-3xl text-[var(--accent)]">{overview.activeMembers}</p>
            <p className="text-xs font-medium text-[var(--dim)]">associados ativos</p>
          </div>
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 text-center shadow-sm">
            <p className="font-display text-3xl text-emerald-700 dark:text-emerald-400">
              {overview.paidThisMonth}
            </p>
            <p className="text-xs font-medium text-[var(--dim)]">pagaram no mês</p>
          </div>
          <div className="rounded-[var(--radius)] bg-[var(--surface)] p-3 text-center shadow-sm">
            <p className="font-display text-xl text-[var(--text)] sm:text-3xl">
              {formatMoney(overview.receivedCents)}
            </p>
            <p className="text-xs font-medium text-[var(--dim)]">recebido no mês</p>
          </div>
        </div>
        {overview.pendingThisMonth > 0 ? (
          <p className="mt-3 text-sm text-[var(--dim)]">
            {overview.pendingThisMonth}{" "}
            {overview.pendingThisMonth === 1 ? "mensalidade pendente" : "mensalidades pendentes"}{" "}
            neste mês.{" "}
            <button type="button" className="font-semibold text-[var(--accent)] underline" onClick={onSeeMembers}>
              Ver associados
            </button>
          </p>
        ) : null}
      </section>

      <section aria-label="Próximos eventos">
        <div className="mb-3 flex items-center justify-between">
          <SectionTitle>Próximos eventos</SectionTitle>
          <button type="button" className={ghostBtn} onClick={onSeeEvents}>
            <CalendarDays size={16} aria-hidden /> Todos
          </button>
        </div>
        {overview.upcomingEvents.length === 0 ? (
          <EmptyState text="Nenhum evento próximo cadastrado. Adicione rodas de samba e pagodes na aba Eventos." />
        ) : (
          <ul className="space-y-3">
            {overview.upcomingEvents.map((e) => (
              <EventRow key={e.id} event={e} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function EventRow({ event }: { event: EventItem }) {
  return (
    <li className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold leading-snug text-[var(--text)]">{event.title}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--dim)]">
            <span className="inline-flex items-center gap-1">
              <CalendarDays size={14} aria-hidden /> {formatEventDate(event.date)}
            </span>
            {event.time ? (
              <span className="inline-flex items-center gap-1">
                <Clock size={14} aria-hidden /> {event.time}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <MapPin size={14} aria-hidden /> {event.venue}
            </span>
          </p>
        </div>
      </div>
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-sm font-semibold text-[var(--text)]">
        <Ticket size={15} aria-hidden /> Associado: {event.memberBenefit}
      </p>
      {event.notes ? <p className="mt-2 text-sm text-[var(--dim)]">{event.notes}</p> : null}
    </li>
  );
}

/* ---------- associados ---------- */

function MemberForm({
  initial,
  onDone,
}: {
  initial?: Member;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [plan, setPlan] = useState<PlanId>(initial?.plan ?? "tradicional");
  const [status, setStatus] = useState<"ativo" | "cancelado">(initial?.status ?? "ativo");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Nome e valor atuais de cada plano, editáveis na aba Planos.
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.listPlans({}),
  });
  const planOptions: Plan[] =
    plansQuery.data?.plans ??
    PLANS.map((p) => ({
      ...p,
      perks: [] as string[],
      discounts: [] as string[],
      partnerIds: [] as number[],
      couponKinds: [] as CouponKind[],
      specificItems: [] as PlanSpecificItem[],
    }));

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["members"] });
    void queryClient.invalidateQueries({ queryKey: ["overview"] });
  };

  const create = useMutation({
    mutationFn: async () =>
      await api.createMember({ ...adminAuth(), 
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        plan,
        password: password.trim() || undefined,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const update = useMutation({
    mutationFn: async () =>
      await api.updateMember({ ...adminAuth(), 
        id: initial?.id ?? 0,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        plan,
        status,
        password: password.trim() || undefined,
      }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deleteMember({ ...adminAuth(),  id: initial?.id ?? 0 }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente de novo."),
  });

  const [confirmDelete, setConfirmDelete] = useState(false);
  const busy = create.isPending || update.isPending || remove.isPending;

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError("Escreva o nome do associado.");
      return;
    }
    if (password.trim() && password.trim().length < 4) {
      setError("A senha de acesso do associado precisa ter pelo menos 4 caracteres.");
      return;
    }
    setError(null);
    if (initial) update.mutate();
    else create.mutate();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <div>
        <label className={labelCls} htmlFor={initial ? "member-name-edit" : "member-name-new"}>
          Nome completo
        </label>
        <input
          id={initial ? "member-name-edit" : "member-name-new"}
          {...FIELDS.createMember.name}
          className={inputCls}
          placeholder="Ex.: Maria da Silva"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="member-phone">WhatsApp / telefone</label>
          <input
            id="member-phone"
            {...FIELDS.createMember.phone}
            className={inputCls}
            placeholder="(19) 99999-9999"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="member-email">E-mail</label>
          <input
            id="member-email"
            {...FIELDS.createMember.email}
            type="email"
            className={inputCls}
            placeholder="nome@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor={initial ? "member-plan-edit" : "member-plan-new"}>
          Plano
        </label>
        <select
          id={initial ? "member-plan-edit" : "member-plan-new"}
          className={inputCls}
          value={plan}
          onChange={(e) => setPlan(e.target.value as PlanId)}
        >
          {planOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} — {formatMoney(p.priceCents)}/mês
            </option>
          ))}
        </select>
      </div>
      {initial ? (
        <div>
          <label className={labelCls} htmlFor="member-status">Situação</label>
          <select
            id="member-status"
            className={inputCls}
            value={status}
            onChange={(e) => setStatus(e.target.value as "ativo" | "cancelado")}
          >
            <option value="ativo">Ativo</option>
            <option value="cancelado">Cancelado</option>
          </select>
        </div>
      ) : null}
      <div>
        <label className={labelCls} htmlFor={initial ? "member-password-edit" : "member-password-new"}>
          <span className="inline-flex items-center gap-1.5">
            <KeyRound size={14} aria-hidden /> Senha de acesso do associado
          </span>
        </label>
        <input
          id={initial ? "member-password-edit" : "member-password-new"}
          type="text"
          autoComplete="off"
          {...FIELDS.createMember.password}
          className={inputCls}
          placeholder={initial ? "Deixe em branco para manter a senha atual" : "Ex.: samba1234"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          {initial
            ? initial.hasPassword
              ? "Este associado já tem senha: ele entra no painel dele com o nº de associado, o telefone ou o e-mail + a senha. Preencha só se for trocar a senha."
              : "Este associado ainda não tem senha, então não consegue entrar no painel dele. Crie uma senha e passe para ele."
            : "Com a senha, o associado entra direto no painel dele (nº de associado, telefone ou e-mail + senha) e vê o plano, os benefícios e os cupons resgatados. Sem senha, ele não consegue entrar."}
        </p>
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="submit" className={primaryBtn} disabled={busy}>
          <Check size={18} aria-hidden /> {initial ? "Salvar alterações" : "Cadastrar associado"}
        </button>
        <button type="button" className={ghostBtn} onClick={onDone} disabled={busy}>
          <X size={16} aria-hidden /> Cancelar
        </button>
        {initial ? (
          confirmDelete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => remove.mutate()}
              disabled={busy}
            >
              <Trash2 size={16} aria-hidden /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
            >
              <Trash2 size={16} aria-hidden /> Excluir associado
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}

function MembersTab({ members }: { members: Member[] }) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.phone ?? "").includes(q) ||
        memberCode(m.id).toLowerCase().includes(q),
    );
  }, [members, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>Associados</SectionTitle>
        {!showForm && !editing ? (
          <button type="button" className={primaryBtn} onClick={() => setShowForm(true)}>
            <Plus size={18} aria-hidden /> Novo associado
          </button>
        ) : null}
      </div>

      {showForm ? (
        <MemberForm onDone={() => setShowForm(false)} />
      ) : null}
      {editing ? (
        <MemberForm initial={editing} onDone={() => setEditing(null)} />
      ) : null}

      <label className="relative block">
        <Search
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]"
          aria-hidden
        />
        <span className="sr-only">Buscar associado</span>
        <input
          aria-label="Buscar associado por nome, telefone ou número"
          className={`${inputCls} pl-10`}
          placeholder="Buscar por nome, telefone ou nº SP-…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      {members.length === 0 ? (
        <EmptyState text="Nenhum associado cadastrado ainda. Toque em “Novo associado” para começar o clube." />
      ) : filtered.length === 0 ? (
        <EmptyState text="Nenhum associado encontrado com essa busca." />
      ) : (
        <ul className="space-y-3">
          {filtered.map((m) => (
            <li key={m.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-display text-base text-white">
                    {initials(m.name)}
                  </span>
                  <div>
                    <p className="font-bold leading-tight text-[var(--text)]">{m.name}</p>
                    <p className="text-xs font-medium tracking-wide text-[var(--dim)]">
                      {memberCode(m.id)} · desde{" "}
                      {new Intl.DateTimeFormat("pt-BR", { month: "short", year: "numeric" }).format(
                        new Date(m.joinedAt),
                      )}
                    </p>
                    <p className="mt-0.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-xs font-bold text-[var(--text)]">
                        Plano {m.planLabel} · {formatMoney(m.planPriceCents)}/mês
                      </span>
                    </p>
                  </div>
                </div>
                <StatusPill paid={m.currentMonthPaid} cancelled={m.status === "cancelado"} />
              </div>
              {(m.phone || m.email) && (
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--dim)]">
                  {m.phone ? (
                    <span className="inline-flex items-center gap-1">
                      <Phone size={14} aria-hidden /> {m.phone}
                    </span>
                  ) : null}
                  {m.email ? (
                    <span className="inline-flex items-center gap-1">
                      <Mail size={14} aria-hidden /> {m.email}
                    </span>
                  ) : null}
                </p>
              )}
              <p className="mt-2 text-sm">
                {m.hasPassword ? (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                    <KeyRound size={14} aria-hidden /> Senha do painel definida — ele entra direto no painel dele
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--dim)]">
                    <KeyRound size={14} aria-hidden /> Sem senha do painel — edite o cadastro para criar
                  </span>
                )}
              </p>
              <div className="mt-3">
                <button type="button" className={ghostBtn} onClick={() => { setEditing(m); setShowForm(false); }}>
                  <Pencil size={15} aria-hidden /> Editar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- mensalidades ---------- */

function PaymentsTab() {
  const queryClient = useQueryClient();
  const [competence, setCompetence] = useState(competenceNow());
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [methodByPayment, setMethodByPayment] = useState<Record<number, PaymentMethod>>({});

  const payments = useQuery({
    queryKey: ["payments", competence],
    queryFn: () => api.listPayments({ ...adminAuth(), competence }),
  });
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.listPlans({}),
  });
  const planPrices = (plansQuery.data?.plans ?? PLANS).map((p) => p.priceCents);
  const minPlanPrice = Math.min(...planPrices);
  const maxPlanPrice = Math.max(...planPrices);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["payments"] });
    void queryClient.invalidateQueries({ queryKey: ["overview"] });
    void queryClient.invalidateQueries({ queryKey: ["members"] });
  };

  const generate = useMutation({
    mutationFn: async () => await api.generateCharges({ ...adminAuth(), competence }),
    onSuccess: (data) => {
      invalidate();
      setError(null);
      setNotice(
        data.created > 0
          ? `${data.created} ${data.created === 1 ? "cobrança gerada" : "cobranças geradas"} para ${competenceLabel(competence)}.`
          : "Todos os associados ativos já têm cobrança neste mês.",
      );
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível gerar as cobranças."),
  });

  const setStatus = useMutation({
    mutationFn: async (args: {
      id: number;
      status: "pago" | "pendente";
      paymentMethod?: PaymentMethod;
    }) => await api.setPaymentStatus({ ...adminAuth(), ...args }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível atualizar o pagamento."),
  });

  const changeMethod = useMutation({
    mutationFn: async (args: { id: number; paymentMethod: PaymentMethod }) =>
      await api.updatePaymentMethod({ ...adminAuth(), ...args }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível atualizar a forma de pagamento."),
  });

  const remove = useMutation({
    mutationFn: async (id: number) => await api.deletePayment({ ...adminAuth(),  id }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir a cobrança."),
  });

  const rows: Payment[] = payments.data?.payments ?? [];
  const paidCount = rows.filter((p) => p.status === "pago").length;
  const received = rows
    .filter((p) => p.status === "pago")
    .reduce((sum, p) => sum + p.amountCents, 0);

  return (
    <div className="space-y-4">
      <SectionTitle>Mensalidades</SectionTitle>

      <div className="flex items-center justify-between rounded-[var(--radius)] bg-[var(--surface)] p-3 shadow-sm">
        <button
          type="button"
          aria-label="Mês anterior"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text)]"
          onClick={() => { setCompetence(shiftCompetence(competence, -1)); setNotice(null); }}
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
        <div className="text-center">
          <p className="font-display text-2xl tracking-wide text-[var(--text)]">
            {competenceLabel(competence)}
          </p>
          <p className="text-xs text-[var(--dim)]">
            Planos de {formatMoney(minPlanPrice)} a {formatMoney(maxPlanPrice)} · Pix, débito ou crédito
          </p>
        </div>
        <button
          type="button"
          aria-label="Próximo mês"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text)]"
          onClick={() => { setCompetence(shiftCompetence(competence, 1)); setNotice(null); }}
        >
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={primaryBtn}
          disabled={generate.isPending}
          onClick={() => generate.mutate()}
        >
          <Plus size={18} aria-hidden /> Gerar cobranças do mês
        </button>
        {rows.length > 0 ? (
          <p className="text-sm text-[var(--dim)]">
            {paidCount} de {rows.length} pagas · {formatMoney(received)} recebido
          </p>
        ) : null}
      </div>

      {notice ? <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{notice}</p> : null}
      <FormError message={error} />

      {payments.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhuma cobrança neste mês. Toque em “Gerar cobranças do mês” para cobrar todos os associados ativos de uma vez." />
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold leading-tight text-[var(--text)]">{p.memberName}</p>
                  <p className="text-sm text-[var(--dim)]">
                    Plano {p.memberPlanLabel} · {formatMoney(p.amountCents)}
                    {p.status === "pago" && p.paidAt
                      ? ` · pago em ${new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" }).format(new Date(p.paidAt))} via ${paymentMethodLabel(p.paymentMethod)}`
                      : ""}
                  </p>
                </div>
                {p.status === "pago" ? (
                  <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">PAGO</span>
                ) : (
                  <span className="rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold text-[var(--ink)]">PENDENTE</span>
                )}
              </div>
              {p.status === "pendente" ? (
                <div className="mt-3">
                  <label className={labelCls} htmlFor={`pay-method-${p.id}`}>
                    Forma de pagamento
                  </label>
                  <select
                    id={`pay-method-${p.id}`}
                    aria-label={`Forma de pagamento de ${p.memberName}`}
                    className={inputCls}
                    value={methodByPayment[p.id] ?? "pix"}
                    onChange={(e) =>
                      setMethodByPayment((prev) => ({
                        ...prev,
                        [p.id]: e.target.value as PaymentMethod,
                      }))
                    }
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id === "pix" ? "Pix" : m.id === "debito" ? "Cartão de débito" : "Cartão de crédito"}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="mt-3">
                  <label className={labelCls} htmlFor={`pay-method-paid-${p.id}`}>
                    Forma de pagamento
                  </label>
                  <select
                    id={`pay-method-paid-${p.id}`}
                    aria-label={`Forma de pagamento de ${p.memberName}`}
                    className={inputCls}
                    value={p.paymentMethod ?? "pix"}
                    disabled={changeMethod.isPending}
                    onChange={(e) =>
                      changeMethod.mutate({
                        id: p.id,
                        paymentMethod: e.target.value as PaymentMethod,
                      })
                    }
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.id === "pix" ? "Pix" : m.id === "debito" ? "Cartão de débito" : "Cartão de crédito"}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {p.status === "pendente" ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white"
                    disabled={setStatus.isPending}
                    onClick={() =>
                      setStatus.mutate({
                        id: p.id,
                        status: "pago",
                        paymentMethod: methodByPayment[p.id] ?? "pix",
                      })
                    }
                  >
                    <Check size={15} aria-hidden /> Marcar como pago
                  </button>
                ) : (
                  <button
                    type="button"
                    className={ghostBtn}
                    disabled={setStatus.isPending}
                    onClick={() => setStatus.mutate({ id: p.id, status: "pendente" })}
                  >
                    Voltar para pendente
                  </button>
                )}
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(p.id)}
                >
                  <Trash2 size={15} aria-hidden /> Excluir cobrança
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- vantagens e parceiros ---------- */

const PARTNER_CATEGORIES = [
  "Casa de show",
  "Bar / Boteco",
  "Restaurante",
  "Loja",
  "Estúdio / Escola de música",
  "Outro",
];

function BenefitForm({ initial, onDone }: { initial?: Benefit; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["benefits"] });

  const save = useMutation({
    mutationFn: async () =>
      initial
        ? await api.updateBenefit({ ...adminAuth(),  id: initial.id, title: title.trim(), description: description.trim() })
        : await api.createBenefit({ ...adminAuth(),  title: title.trim(), description: description.trim() }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deleteBenefit({ ...adminAuth(),  id: initial?.id ?? 0 }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!title.trim()) {
      setError("Escreva o título da vantagem.");
      return;
    }
    if (!description.trim()) {
      setError("Descreva a vantagem.");
      return;
    }
    setError(null);
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div>
        <label className={labelCls} htmlFor="benefit-title">Vantagem</label>
        <input
          id="benefit-title"
          {...FIELDS.createBenefit.title}
          className={inputCls}
          placeholder="Ex.: Ingresso antecipado com desconto"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="benefit-description">Como funciona</label>
        <textarea
          id="benefit-description"
          {...FIELDS.createBenefit.description}
          className={`${inputCls} min-h-20`}
          placeholder="Ex.: Associado em dia compra ingresso com 20% de desconto nas casas parceiras."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={save.isPending || remove.isPending}>
          <Check size={18} aria-hidden /> {initial ? "Salvar alterações" : "Adicionar vantagem"}
        </button>
        <button type="button" className={ghostBtn} onClick={onDone}>
          <X size={16} aria-hidden /> Cancelar
        </button>
        {initial ? (
          confirmDelete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              <Trash2 size={16} aria-hidden /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} aria-hidden /> Excluir
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}

function PartnerForm({
  initial,
  coupons,
  onDone,
}: {
  initial?: Partner;
  coupons: Coupon[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState(initial?.category ?? PARTNER_CATEGORIES[0] ?? "Casa de show");
  const [benefit, setBenefit] = useState(initial?.benefit ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [couponId, setCouponId] = useState<number | null>(initial?.couponId ?? null);
  const [active, setActive] = useState(initial?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["partners"] });

  const save = useMutation({
    mutationFn: async () =>
      initial
        ? await api.updatePartner({ ...adminAuth(), 
            id: initial.id,
            name: name.trim(),
            category,
            benefit: benefit.trim(),
            city: city.trim() || null,
            couponId,
            active,
          })
        : await api.createPartner({ ...adminAuth(), 
            name: name.trim(),
            category,
            benefit: benefit.trim(),
            city: city.trim() || undefined,
            couponId,
          }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deletePartner({ ...adminAuth(),  id: initial?.id ?? 0 }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError("Escreva o nome do parceiro.");
      return;
    }
    if (!benefit.trim()) {
      setError("Descreva o benefício que o associado ganha neste parceiro.");
      return;
    }
    setError(null);
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div>
        <label className={labelCls} htmlFor="partner-name">Nome do parceiro</label>
        <input
          id="partner-name"
          {...FIELDS.createPartner.name}
          className={inputCls}
          placeholder="Ex.: Pagode do Primo"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="partner-category">Tipo</label>
          <select
            id="partner-category"
            className={inputCls}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {PARTNER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="partner-city">Cidade</label>
          <input
            id="partner-city"
            {...FIELDS.createPartner.city}
            className={inputCls}
            placeholder="Ex.: Campinas – SP"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor="partner-benefit">Benefício do associado</label>
        <input
          id="partner-benefit"
          {...FIELDS.createPartner.benefit}
          className={inputCls}
          placeholder="Ex.: 20% de desconto na entrada"
          value={benefit}
          onChange={(e) => setBenefit(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="partner-coupon">Cupom de desconto neste parceiro</label>
        <select
          id="partner-coupon"
          className={inputCls}
          value={couponId ?? ""}
          onChange={(e) => setCouponId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Sem cupom</option>
          {coupons.map((c) => (
            <option key={c.id} value={c.id}>
              {couponKindShort(c.kind)} — {c.name}
              {c.code ? ` (${c.code})` : ""}
              {c.active ? "" : " · inativo"}
            </option>
          ))}
        </select>
        {coupons.length === 0 ? (
          <p className="mt-1 text-xs text-[var(--dim)]">
            Nenhum cupom criado ainda. Crie os cupons de 10%, 20%, 30% e Free na aba Cupons.
          </p>
        ) : null}
      </div>
      {initial ? (
        <label className="flex min-h-9 items-center gap-2 text-sm font-medium text-[var(--text)]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--accent)]"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Parceria ativa
        </label>
      ) : null}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={save.isPending || remove.isPending}>
          <Check size={18} aria-hidden /> {initial ? "Salvar alterações" : "Adicionar parceiro"}
        </button>
        <button type="button" className={ghostBtn} onClick={onDone}>
          <X size={16} aria-hidden /> Cancelar
        </button>
        {initial ? (
          confirmDelete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              <Trash2 size={16} aria-hidden /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} aria-hidden /> Excluir
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}

function PerksTab() {
  const benefits = useQuery({ queryKey: ["benefits"], queryFn: () => api.listBenefits({}) });
  const [showBenefitForm, setShowBenefitForm] = useState(false);
  const [editingBenefit, setEditingBenefit] = useState<Benefit | null>(null);

  const benefitRows = benefits.data?.benefits ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>Vantagens do associado</SectionTitle>
        {!showBenefitForm && !editingBenefit ? (
          <button type="button" className={primaryBtn} onClick={() => setShowBenefitForm(true)}>
            <Plus size={18} aria-hidden /> Nova vantagem
          </button>
        ) : null}
      </div>
      {showBenefitForm ? <BenefitForm onDone={() => setShowBenefitForm(false)} /> : null}
      {editingBenefit ? (
        <BenefitForm initial={editingBenefit} onDone={() => setEditingBenefit(null)} />
      ) : null}
      <div className="space-y-3">
        {benefits.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : benefitRows.length === 0 ? (
          <EmptyState text="Nenhuma vantagem cadastrada. Adicione o que o associado ganha: descontos, ingressos, prioridade em eventos e mais." />
        ) : (
          benefitRows.map((b) => (
            <article key={b.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
              <p className="flex items-center gap-2 font-bold text-[var(--text)]">
                <Sparkles size={17} className="shrink-0 text-[var(--gold)]" aria-hidden /> {b.title}
              </p>
              <p className="mt-1 text-sm text-[var(--dim)]">{b.description}</p>
              <div className="mt-3">
                <button type="button" className={ghostBtn} onClick={() => { setEditingBenefit(b); setShowBenefitForm(false); }}>
                  <Pencil size={15} aria-hidden /> Editar
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------- parceiros (gestão individual e geral) ---------- */

function PartnersTab() {
  const queryClient = useQueryClient();
  const partners = useQuery({ queryKey: ["partners"], queryFn: () => api.listPartners({}) });
  const coupons = useQuery({ queryKey: ["coupons"], queryFn: () => api.listCoupons({ ...adminAuth() }) });
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Partner | null>(null);
  const [bulkCouponId, setBulkCouponId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmBulk, setConfirmBulk] = useState<"coupon" | "removeCoupon" | "activate" | "deactivate" | null>(null);

  const partnerRows = partners.data?.partners ?? [];
  const couponRows = coupons.data?.coupons ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return partnerRows;
    return partnerRows.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q),
    );
  }, [partnerRows, search]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["partners"] });
    void queryClient.invalidateQueries({ queryKey: ["coupons"] });
  };

  const setCoupon = useMutation({
    mutationFn: async (args: { partnerId: number; couponId: number | null }) =>
      await api.setPartnerCoupon({ ...adminAuth(), ...args }),
    onSuccess: invalidate,
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível aplicar o cupom."),
  });

  const applyAll = useMutation({
    mutationFn: async (couponId: number | null) => await api.applyCouponToAllPartners({ ...adminAuth(),  couponId }),
    onSuccess: (data, couponId) => {
      invalidate();
      setConfirmBulk(null);
      setError(null);
      setNotice(
        couponId === null
          ? `Cupom removido de ${data.updated} ${data.updated === 1 ? "parceiro" : "parceiros"}.`
          : `Cupom aplicado em ${data.updated} ${data.updated === 1 ? "parceiro" : "parceiros"}.`,
      );
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível aplicar em todos."),
  });

  const setAllActive = useMutation({
    mutationFn: async (active: boolean) => await api.setAllPartnersActive({ ...adminAuth(),  active }),
    onSuccess: (data, active) => {
      invalidate();
      setConfirmBulk(null);
      setError(null);
      setNotice(
        active
          ? `${data.updated} ${data.updated === 1 ? "parceiro ativado" : "parceiros ativados"}.`
          : `${data.updated} ${data.updated === 1 ? "parceiro desativado" : "parceiros desativados"}.`,
      );
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível atualizar os parceiros."),
  });

  const busy = applyAll.isPending || setAllActive.isPending;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>Parceiros associados</SectionTitle>
        {!showForm && !editing ? (
          <button type="button" className={primaryBtn} onClick={() => setShowForm(true)}>
            <Plus size={18} aria-hidden /> Novo parceiro
          </button>
        ) : null}
      </div>

      {showForm ? (
        <PartnerForm coupons={couponRows} onDone={() => setShowForm(false)} />
      ) : null}
      {editing ? (
        <PartnerForm initial={editing} coupons={couponRows} onDone={() => setEditing(null)} />
      ) : null}

      <section
        aria-label="Gerenciar todos os parceiros de uma vez"
        className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <p className="font-display text-xl tracking-wide text-[var(--text)]">Gerenciar no geral</p>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Aplique um cupom em todos os parceiros de uma vez, ou ative e desative a rede inteira.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-52 flex-1">
            <label className={labelCls} htmlFor="bulk-coupon">
              Cupom para todos os parceiros
            </label>
            <select
              id="bulk-coupon"
              className={inputCls}
              value={bulkCouponId ?? ""}
              onChange={(e) => {
                setBulkCouponId(e.target.value ? Number(e.target.value) : null);
                setConfirmBulk(null);
              }}
            >
              <option value="">Escolha um cupom…</option>
              {couponRows.map((c) => (
                <option key={c.id} value={c.id}>
                  {couponKindShort(c.kind)} — {c.name}
                  {c.code ? ` (${c.code})` : ""}
                </option>
              ))}
            </select>
          </div>
          {confirmBulk === "coupon" ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy || bulkCouponId === null}
              onClick={() => applyAll.mutate(bulkCouponId)}
            >
              <Check size={16} aria-hidden /> Confirmar em todos
            </button>
          ) : (
            <button
              type="button"
              className={ghostBtn}
              disabled={bulkCouponId === null || partnerRows.length === 0}
              onClick={() => setConfirmBulk("coupon")}
            >
              <TicketPercent size={15} aria-hidden /> Aplicar em todos
            </button>
          )}
          {confirmBulk === "removeCoupon" ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy}
              onClick={() => applyAll.mutate(null)}
            >
              <Check size={16} aria-hidden /> Confirmar remoção
            </button>
          ) : (
            <button
              type="button"
              className={ghostBtn}
              disabled={partnerRows.length === 0}
              onClick={() => setConfirmBulk("removeCoupon")}
            >
              <X size={15} aria-hidden /> Tirar cupom de todos
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {confirmBulk === "activate" ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy}
              onClick={() => setAllActive.mutate(true)}
            >
              <Check size={16} aria-hidden /> Confirmar ativação
            </button>
          ) : (
            <button
              type="button"
              className={ghostBtn}
              disabled={partnerRows.length === 0}
              onClick={() => setConfirmBulk("activate")}
            >
              Ativar todos
            </button>
          )}
          {confirmBulk === "deactivate" ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              disabled={busy}
              onClick={() => setAllActive.mutate(false)}
            >
              <Check size={16} aria-hidden /> Confirmar desativação
            </button>
          ) : (
            <button
              type="button"
              className={ghostBtn}
              disabled={partnerRows.length === 0}
              onClick={() => setConfirmBulk("deactivate")}
            >
              Desativar todos
            </button>
          )}
        </div>
        {couponRows.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--dim)]">
            Nenhum cupom criado ainda. Crie os cupons na aba Cupons para aplicar aqui.
          </p>
        ) : null}
      </section>

      {notice ? <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{notice}</p> : null}
      <FormError message={error} />

      <label className="relative block">
        <Search
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]"
          aria-hidden
        />
        <span className="sr-only">Buscar parceiro</span>
        <input
          aria-label="Buscar parceiro por nome, tipo ou cidade"
          className={`${inputCls} pl-10`}
          placeholder="Buscar por nome, tipo ou cidade"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      {partners.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : partnerRows.length === 0 ? (
        <EmptyState text="Nenhum parceiro cadastrado. Cadastre as casas de samba e pagode, bares e lojas que dão vantagem ao associado." />
      ) : filtered.length === 0 ? (
        <EmptyState text="Nenhum parceiro encontrado com essa busca." />
      ) : (
        <ul className="space-y-3">
          {filtered.map((p) => (
            <li
              key={p.id}
              className={`rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ${p.active ? "" : "opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold leading-tight text-[var(--text)]">{p.name}</p>
                  <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-[var(--dim)]">
                    {p.category}
                    {p.city ? ` · ${p.city}` : ""}
                  </p>
                </div>
                {!p.active ? (
                  <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">
                    Inativo
                  </span>
                ) : null}
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-sm font-semibold text-[var(--text)]">
                <BadgePercent size={15} aria-hidden /> {p.benefit}
              </p>
              <div>
                <PartnerCouponChip partner={p} />
              </div>
              <div className="mt-3">
                <label className={labelCls} htmlFor={`partner-coupon-${p.id}`}>
                  Cupom de desconto
                </label>
                <select
                  id={`partner-coupon-${p.id}`}
                  aria-label={`Cupom de desconto de ${p.name}`}
                  className={inputCls}
                  value={p.couponId ?? ""}
                  disabled={setCoupon.isPending}
                  onChange={(e) =>
                    setCoupon.mutate({
                      partnerId: p.id,
                      couponId: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                >
                  <option value="">Sem cupom</option>
                  {couponRows.map((c) => (
                    <option key={c.id} value={c.id}>
                      {couponKindShort(c.kind)} — {c.name}
                      {c.code ? ` (${c.code})` : ""}
                      {c.active ? "" : " · inativo"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-3">
                <button type="button" className={ghostBtn} onClick={() => { setEditing(p); setShowForm(false); }}>
                  <Pencil size={15} aria-hidden /> Editar parceiro
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- cupons de desconto ---------- */

function CouponForm({ initial, onDone }: { initial?: Coupon; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<CouponKind>(initial?.kind ?? "10");
  const [code, setCode] = useState(initial?.code ?? "");
  const [active, setActive] = useState(initial?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["coupons"] });
    void queryClient.invalidateQueries({ queryKey: ["partners"] });
  };

  const save = useMutation({
    mutationFn: async () =>
      initial
        ? await api.updateCoupon({ ...adminAuth(), 
            id: initial.id,
            name: name.trim(),
            kind,
            code: code.trim() || null,
            active,
          })
        : await api.createCoupon({ ...adminAuth(), 
            name: name.trim(),
            kind,
            code: code.trim() || undefined,
          }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deleteCoupon({ ...adminAuth(),  id: initial?.id ?? 0 }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!name.trim()) {
      setError("Dê um nome ao cupom, ex.: Entrada com desconto.");
      return;
    }
    setError(null);
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div>
        <label className={labelCls} htmlFor="coupon-kind">Tipo de desconto</label>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Tipo de desconto do cupom">
          {COUPON_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              className={`rounded-[10px] border px-2 py-2.5 font-display text-xl tracking-wide transition-colors ${
                kind === k.id
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              {k.short}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor="coupon-name">Nome do cupom</label>
        <input
          id="coupon-name"
          {...FIELDS.createCoupon.name}
          className={inputCls}
          placeholder="Ex.: Desconto na entrada"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="coupon-code">Código do cupom (opcional)</label>
        <input
          id="coupon-code"
          {...FIELDS.createCoupon.code}
          className={inputCls}
          placeholder="Ex.: SAMBA10"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
      {initial ? (
        <label className="flex min-h-9 items-center gap-2 text-sm font-medium text-[var(--text)]">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[var(--accent)]"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          Cupom ativo
        </label>
      ) : null}
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={save.isPending || remove.isPending}>
          <Check size={18} aria-hidden /> {initial ? "Salvar alterações" : "Criar cupom"}
        </button>
        <button type="button" className={ghostBtn} onClick={onDone}>
          <X size={16} aria-hidden /> Cancelar
        </button>
        {initial ? (
          confirmDelete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              <Trash2 size={16} aria-hidden /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} aria-hidden /> Excluir
            </button>
          )
        ) : null}
      </div>
      {initial && initial.partnerCount > 0 ? (
        <p className="text-xs text-[var(--dim)]">
          Excluir o cupom também tira ele dos {initial.partnerCount}{" "}
          {initial.partnerCount === 1 ? "parceiro que usa" : "parceiros que usam"} ele.
        </p>
      ) : null}
    </form>
  );
}

function CouponsTab({ onSeePartners }: { onSeePartners: () => void }) {
  const coupons = useQuery({ queryKey: ["coupons"], queryFn: () => api.listCoupons({ ...adminAuth() }) });
  const partners = useQuery({ queryKey: ["partners"], queryFn: () => api.listPartners({}) });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);

  const couponRows = coupons.data?.coupons ?? [];
  const partnerRows = partners.data?.partners ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>Cupons de desconto</SectionTitle>
        {!showForm && !editing ? (
          <button type="button" className={primaryBtn} onClick={() => setShowForm(true)}>
            <Plus size={18} aria-hidden /> Novo cupom
          </button>
        ) : null}
      </div>
      <p className="text-sm text-[var(--dim)]">
        Crie cupons de 10%, 20%, 30% ou Free e aplique direto no parceiro: na aba{" "}
        <button type="button" className="font-semibold text-[var(--accent)] underline" onClick={onSeePartners}>
          Parceiros
        </button>{" "}
        você escolhe o cupom de cada casa, um por um ou em todos de uma vez.
      </p>

      {showForm ? <CouponForm onDone={() => setShowForm(false)} /> : null}
      {editing ? <CouponForm initial={editing} onDone={() => setEditing(null)} /> : null}

      {coupons.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : couponRows.length === 0 ? (
        <EmptyState text="Nenhum cupom criado ainda. Toque em “Novo cupom” e crie os descontos de 10%, 20%, 30% e Free para aplicar nos parceiros." />
      ) : (
        <div className="space-y-3">
          {couponRows.map((c) => {
            const applied = partnerRows.filter((p) => p.couponId === c.id);
            return (
              <article
                key={c.id}
                className={`rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ${c.active ? "" : "opacity-60"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-14 min-w-14 items-center justify-center rounded-[12px] bg-[var(--accent)] px-2 font-display text-xl tracking-wide text-white">
                      {couponKindShort(c.kind)}
                    </span>
                    <div>
                      <p className="font-bold leading-tight text-[var(--text)]">{c.name}</p>
                      <p className="text-sm text-[var(--dim)]">
                        {couponKindLabel(c.kind)}
                        {c.code ? ` · código ${c.code}` : ""}
                      </p>
                    </div>
                  </div>
                  {!c.active ? (
                    <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--dim)]">
                      Inativo
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-sm text-[var(--dim)]">
                  {applied.length === 0
                    ? "Ainda não aplicado a nenhum parceiro."
                    : `Aplicado em ${applied.length} ${applied.length === 1 ? "parceiro" : "parceiros"}: ${applied.map((p) => p.name).join(", ")}`}
                </p>
                <div className="mt-3">
                  <button type="button" className={ghostBtn} onClick={() => { setEditing(c); setShowForm(false); }}>
                    <Pencil size={15} aria-hidden /> Editar cupom
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- ingressos free (liberação pela administração) ---------- */

/**
 * Aba "Ingressos Free" da administração: libera cupons do tipo Free para
 * os associados — para todos os ativos de uma vez, para todos os ativos de
 * um plano, ou escolhendo um a um —
 * com a casa parceira e a quantidade de ingressos por associado. Cada
 * liberação aparece na aba Ingressos Free do painel do associado, para ele
 * resgatar. A lista embaixo mostra tudo o que já foi liberado e o que já
 * foi resgatado, e permite remover uma liberação.
 */
function FreeTicketsTab() {
  const queryClient = useQueryClient();
  const coupons = useQuery({ queryKey: ["coupons"], queryFn: () => api.listCoupons({ ...adminAuth() }) });
  const partners = useQuery({ queryKey: ["partners"], queryFn: () => api.listPartners({}) });
  const members = useQuery({ queryKey: ["members"], queryFn: () => api.listMembers({ ...adminAuth() }) });
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.listPlans({}) });
  const grants = useQuery({ queryKey: ["freeGrants"], queryFn: () => api.listFreeTicketGrants({ ...adminAuth() }) });

  const [couponId, setCouponId] = useState<number | "">("");
  const [partnerId, setPartnerId] = useState<number | "">("");
  const [quantity, setQuantity] = useState(1);
  const [scope, setScope] = useState<"all" | "plan" | "pick">("all");
  const [planId, setPlanId] = useState("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const freeCoupons = (coupons.data?.coupons ?? []).filter((c) => c.kind === "free");
  const activePartners = (partners.data?.partners ?? []).filter((p) => p.active);
  const activeMembers = (members.data?.members ?? []).filter((m) => m.status === "ativo");
  const planOptions: Plan[] = plans.data?.plans ?? [];
  const effectivePlanId = planId !== "" ? planId : (planOptions[0]?.id ?? "");
  const planMembers = activeMembers.filter((m) => m.plan === effectivePlanId);
  const grantRows: FreeGrant[] = grants.data?.grants ?? [];

  const effectiveCouponId =
    couponId !== ""
      ? couponId
      : (freeCoupons.find((c) => c.active)?.id ?? freeCoupons[0]?.id ?? "");
  const effectivePartnerId =
    partnerId !== "" ? partnerId : (activePartners[0]?.id ?? "");

  const filteredMembers = activeMembers.filter((m) =>
    m.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["freeGrants"] });
  };

  const grant = useMutation({
    mutationFn: async (memberIds: number[]) =>
      await api.grantFreeTickets({
        ...adminAuth(),
        couponId: Number(effectiveCouponId),
        partnerId: Number(effectivePartnerId),
        memberIds,
        quantity,
      }),
    onSuccess: (data) => {
      invalidate();
      setError(null);
      setNotice(
        `${data.created} ${data.created === 1 ? "ingresso Free liberado" : "ingressos Free liberados"}! Eles já aparecem na aba “Ingressos Free” do painel de cada associado.`,
      );
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível liberar os ingressos agora."),
  });

  const remove = useMutation({
    mutationFn: async (id: number) =>
      await api.deleteFreeTicketGrant({ ...adminAuth(), id }),
    onSuccess: () => {
      invalidate();
      setConfirmDeleteId(null);
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível remover a liberação agora."),
  });

  function toggleMember(id: number, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    setNotice(null);
    if (effectiveCouponId === "") {
      setError("Nenhum cupom Free encontrado. Crie um cupom do tipo Free (grátis) na aba Cupons.");
      return;
    }
    if (effectivePartnerId === "") {
      setError("Nenhuma casa parceira ativa. Cadastre e ative uma casa na aba Parceiros.");
      return;
    }
    const memberIds =
      scope === "all"
        ? activeMembers.map((m) => m.id)
        : scope === "plan"
          ? planMembers.map((m) => m.id)
          : [...selected];
    if (memberIds.length === 0) {
      setError(
        scope === "all"
          ? "Nenhum associado ativo cadastrado ainda."
          : scope === "plan"
            ? "Nenhum associado ativo neste plano ainda."
            : "Marque ao menos um associado para liberar os ingressos.",
      );
      return;
    }
    setError(null);
    grant.mutate(memberIds);
  }

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));

  const availableCount = grantRows.filter((g) => g.status === "disponivel").length;
  const redeemedCount = grantRows.length - availableCount;

  return (
    <div className="space-y-4">
      <SectionTitle>Ingressos Free</SectionTitle>
      <p className="text-sm text-[var(--dim)]">
        Libere ingressos grátis (cupons do tipo Free) para os associados: para
        todos os ativos de uma vez, para todos de um plano ou escolhendo um a
        um. O associado resgata na aba <strong>Ingressos Free</strong> do
        painel dele.
      </p>

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <p className="font-bold text-[var(--text)]">Liberar ingressos</p>
        <div>
          <label className={labelCls} htmlFor="free-coupon">Cupom Free</label>
          {freeCoupons.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">
              Nenhum cupom do tipo Free criado ainda. Crie um na aba Cupons —
              por exemplo, “Entrada Free” — e volte aqui para liberar.
            </p>
          ) : (
            <select
              id="free-coupon"
              className={inputCls}
              value={effectiveCouponId}
              onChange={(e) => setCouponId(Number(e.target.value))}
            >
              {freeCoupons.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — FREE{c.code ? ` · código ${c.code}` : ""}
                  {c.active ? "" : " (inativo)"}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label className={labelCls} htmlFor="free-partner">Casa parceira do ingresso</label>
          {activePartners.length === 0 ? (
            <p className="text-sm text-[var(--dim)]">
              Nenhuma casa parceira ativa. Cadastre e ative uma casa na aba
              Parceiros para liberar ingressos dela.
            </p>
          ) : (
            <select
              id="free-partner"
              className={inputCls}
              value={effectivePartnerId}
              onChange={(e) => setPartnerId(Number(e.target.value))}
            >
              {activePartners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.city ? ` · ${p.city}` : ""}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label className={labelCls} htmlFor="free-quantity">Ingressos por associado</label>
          <input
            id="free-quantity"
            {...FIELDS.grantFreeTickets.quantity}
            type="number"
            className={inputCls}
            value={quantity}
            onChange={(e) => {
              const n = Number(e.target.value);
              setQuantity(Number.isFinite(n) ? Math.min(20, Math.max(1, Math.trunc(n))) : 1);
            }}
          />
        </div>
        <div>
          <span className={labelCls}>Para quem liberar</span>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Associados que recebem os ingressos">
            <button
              type="button"
              aria-pressed={scope === "all"}
              onClick={() => setScope("all")}
              className={`rounded-[10px] border px-3 py-2.5 text-sm font-semibold transition-colors ${
                scope === "all"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              Todos os ativos ({activeMembers.length})
            </button>
            <button
              type="button"
              aria-pressed={scope === "plan"}
              onClick={() => setScope("plan")}
              className={`rounded-[10px] border px-3 py-2.5 text-sm font-semibold transition-colors ${
                scope === "plan"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              Por plano
            </button>
            <button
              type="button"
              aria-pressed={scope === "pick"}
              onClick={() => setScope("pick")}
              className={`rounded-[10px] border px-3 py-2.5 text-sm font-semibold transition-colors ${
                scope === "pick"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              Escolher associados
            </button>
          </div>
        </div>
        {scope === "plan" ? (
          <div className="space-y-2">
            <div>
              <label className={labelCls} htmlFor="free-plan">Plano que recebe os ingressos</label>
              {planOptions.length === 0 ? (
                <p className="text-sm text-[var(--dim)]">Carregando os planos…</p>
              ) : (
                <select
                  id="free-plan"
                  className={inputCls}
                  value={effectivePlanId}
                  onChange={(e) => setPlanId(e.target.value)}
                >
                  {planOptions.map((p) => {
                    const count = activeMembers.filter((m) => m.plan === p.id).length;
                    return (
                      <option key={p.id} value={p.id}>
                        {p.label} — {count}{" "}
                        {count === 1 ? "associado ativo" : "associados ativos"}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
            <p className="text-sm text-[var(--dim)]">
              {planMembers.length === 0
                ? "Nenhum associado ativo neste plano ainda."
                : `${planMembers.length} ${planMembers.length === 1 ? "associado ativo recebe" : "associados ativos recebem"} os ingressos deste plano.`}
            </p>
          </div>
        ) : null}
        {scope === "pick" ? (
          <div className="space-y-2">
            <div className="relative">
              <Search
                size={16}
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]"
              />
              <input
                aria-label="Buscar associado pelo nome"
                className={`${inputCls} pl-9`}
                placeholder="Buscar associado pelo nome"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {activeMembers.length === 0 ? (
              <p className="text-sm text-[var(--dim)]">
                Nenhum associado ativo cadastrado ainda.
              </p>
            ) : filteredMembers.length === 0 ? (
              <p className="text-sm text-[var(--dim)]">
                Nenhum associado ativo com esse nome.
              </p>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto pr-1">
                {filteredMembers.map((m) => (
                  <li key={m.id}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-[10px] px-2 py-1.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)]">
                      <input
                        type="checkbox"
                        className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                        checked={selected.has(m.id)}
                        onChange={(e) => toggleMember(m.id, e.target.checked)}
                      />
                      <span className="flex-1">
                        {m.name}{" "}
                        <span className="text-[var(--dim)]">
                          · {memberCode(m.id)} · {m.planLabel}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-[var(--dim)]">
              {selected.size}{" "}
              {selected.size === 1 ? "associado marcado" : "associados marcados"}
            </p>
          </div>
        ) : null}
        {notice ? (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>
        ) : null}
        <FormError message={error} />
        <button
          type="submit"
          className={primaryBtn}
          disabled={grant.isPending || freeCoupons.length === 0 || activePartners.length === 0}
        >
          <Ticket size={18} aria-hidden /> Liberar ingressos Free
        </button>
      </form>

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Liberações</SectionTitle>
          <Ticket className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {grants.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : grantRows.length === 0 ? (
          <EmptyState text="Nenhum ingresso Free liberado ainda. Use o formulário aqui em cima para liberar para um associado, para um plano ou para todos de uma vez." />
        ) : (
          <>
            <p className="mb-3 text-sm text-[var(--dim)]">
              {grantRows.length}{" "}
              {grantRows.length === 1 ? "ingresso liberado" : "ingressos liberados"} ·{" "}
              {availableCount} aguardando resgate · {redeemedCount} já resgatados
            </p>
            <div className="space-y-3">
              {grantRows.map((g) => (
                <article
                  key={g.id}
                  className={`rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm ${g.status === "resgatado" ? "opacity-75" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-14 min-w-14 items-center justify-center rounded-[12px] px-2 font-display text-xl tracking-wide ${
                        g.status === "resgatado"
                          ? "bg-[var(--surface-2)] text-[var(--dim)]"
                          : "bg-[var(--accent)] text-white"
                      }`}
                    >
                      FREE
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-tight text-[var(--text)]">
                        {g.memberName}{" "}
                        <span className="text-sm font-medium text-[var(--dim)]">
                          · {memberCode(g.memberId)} · {g.memberPlanLabel}
                        </span>
                      </p>
                      <p className="text-sm text-[var(--dim)]">
                        {g.couponName} · {g.partnerName}
                        {g.couponCode ? ` · código ${g.couponCode}` : ""}
                      </p>
                      <p className="text-sm text-[var(--dim)]">
                        Liberado em {formatDate(g.grantedAt)}
                        {g.redeemedAt ? ` · resgatado em ${formatDate(g.redeemedAt)}` : ""}
                      </p>
                    </div>
                    {g.status === "resgatado" ? (
                      <span className="shrink-0 rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-bold text-white">
                        RESGATADO
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[var(--gold)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink)]">
                        DISPONÍVEL
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    {confirmDeleteId === g.id ? (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
                        onClick={() => remove.mutate(g.id)}
                        disabled={remove.isPending}
                      >
                        <Trash2 size={16} aria-hidden /> Confirmar remoção
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
                        onClick={() => setConfirmDeleteId(g.id)}
                      >
                        <Trash2 size={16} aria-hidden /> Remover liberação
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- eventos ---------- */

function EventForm({ initial, onDone }: { initial?: EventItem; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [venue, setVenue] = useState(initial?.venue ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
  const [memberBenefit, setMemberBenefit] = useState(initial?.memberBenefit ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["events"] });
    void queryClient.invalidateQueries({ queryKey: ["overview"] });
  };

  const save = useMutation({
    mutationFn: async () =>
      initial
        ? await api.updateEvent({ ...adminAuth(), 
            id: initial.id,
            title: title.trim(),
            venue: venue.trim(),
            date,
            time: time.trim() || null,
            memberBenefit: memberBenefit.trim(),
            notes: notes.trim() || null,
          })
        : await api.createEvent({ ...adminAuth(), 
            title: title.trim(),
            venue: venue.trim(),
            date,
            time: time.trim() || undefined,
            memberBenefit: memberBenefit.trim(),
            notes: notes.trim() || undefined,
          }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  const remove = useMutation({
    mutationFn: async () => await api.deleteEvent({ ...adminAuth(),  id: initial?.id ?? 0 }),
    onSuccess: () => {
      invalidate();
      onDone();
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Não foi possível excluir. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!title.trim()) {
      setError("Escreva o nome do evento.");
      return;
    }
    if (!venue.trim()) {
      setError("Escreva a casa ou local do evento.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Escolha a data do evento.");
      return;
    }
    if (!memberBenefit.trim()) {
      setError("Descreva a vantagem do associado neste evento (ingresso, desconto, etc.).");
      return;
    }
    setError(null);
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div>
        <label className={labelCls} htmlFor="event-title">Evento</label>
        <input
          id="event-title"
          {...FIELDS.createEvent.title}
          className={inputCls}
          placeholder="Ex.: Pagode do Primo com Miltinho"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="event-venue">Casa / local</label>
        <input
          id="event-venue"
          {...FIELDS.createEvent.venue}
          className={inputCls}
          placeholder="Ex.: Casa do Pagode — Campinas"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls} htmlFor="event-date">Data</label>
          <input
            id="event-date"
            type="date"
            className={inputCls}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className={labelCls} htmlFor="event-time">Horário</label>
          <input
            id="event-time"
            {...FIELDS.createEvent.time}
            className={inputCls}
            placeholder="Ex.: 20h"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor="event-benefit">Vantagem do associado</label>
        <input
          id="event-benefit"
          {...FIELDS.createEvent.memberBenefit}
          className={inputCls}
          placeholder="Ex.: Ingresso grátis / 50% de desconto na entrada"
          value={memberBenefit}
          onChange={(e) => setMemberBenefit(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor="event-notes">Observações</label>
        <textarea
          id="event-notes"
          {...FIELDS.createEvent.notes}
          className={`${inputCls} min-h-16`}
          placeholder="Ex.: Apresentar a carteirinha SAMBA PASS na portaria."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={save.isPending || remove.isPending}>
          <Check size={18} aria-hidden /> {initial ? "Salvar alterações" : "Adicionar evento"}
        </button>
        <button type="button" className={ghostBtn} onClick={onDone}>
          <X size={16} aria-hidden /> Cancelar
        </button>
        {initial ? (
          confirmDelete ? (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-semibold text-white"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              <Trash2 size={16} aria-hidden /> Confirmar exclusão
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} aria-hidden /> Excluir
            </button>
          )
        ) : null}
      </div>
    </form>
  );
}

function EventsTab() {
  const events = useQuery({ queryKey: ["events"], queryFn: () => api.listEvents({}) });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<EventItem | null>(null);
  const rows = events.data?.events ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>Eventos</SectionTitle>
        {!showForm && !editing ? (
          <button type="button" className={primaryBtn} onClick={() => setShowForm(true)}>
            <Plus size={18} aria-hidden /> Novo evento
          </button>
        ) : null}
      </div>
      {showForm ? <EventForm onDone={() => setShowForm(false)} /> : null}
      {editing ? <EventForm initial={editing} onDone={() => setEditing(null)} /> : null}
      {events.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : rows.length === 0 ? (
        <EmptyState text="Nenhum evento cadastrado. Adicione as rodas de samba e pagodes com a vantagem que o associado tem em cada um." />
      ) : (
        <ul className="space-y-3">
          {rows.map((e) => (
            <li key={e.id}>
              <EventRow event={e} />
              <div className="mt-2 px-1">
                <button type="button" className={ghostBtn} onClick={() => { setEditing(e); setShowForm(false); }}>
                  <Pencil size={15} aria-hidden /> Editar evento
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- entrada do associado: entrar ou fazer o próprio cadastro ---------- */

function MemberRegisterForm({
  onRegistered,
  onGoLogin,
}: {
  onRegistered: (member: Member, token: string) => void;
  onGoLogin: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [plan, setPlan] = useState<PlanId>("tradicional");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Nome e valor atuais de cada plano, editáveis na aba Planos da administração.
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.listPlans({}),
  });
  const planOptions: Plan[] =
    plansQuery.data?.plans ??
    PLANS.map((p) => ({
      ...p,
      perks: [] as string[],
      discounts: [] as string[],
      partnerIds: [] as number[],
      couponKinds: [] as CouponKind[],
      specificItems: [] as PlanSpecificItem[],
    }));

  const register = useMutation({
    mutationFn: async () =>
      await api.registerMember({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        plan,
        password,
      }),
    onSuccess: (data) => {
      if (data.status === "ok" && data.member && data.token) {
        onRegistered(data.member, data.token);
        return;
      }
      setError(
        "Já existe um cadastro com este telefone ou e-mail. Se você já é associado, toque em “Entrar”; se não lembrar a senha, fale com a equipe do Laboratório do Samba.",
      );
    },
    onError: () => {
      setError("Não foi possível concluir o cadastro agora. Tente de novo.");
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Escreva o seu nome completo.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 8) {
      setError("Digite um telefone válido, com DDD — é com ele que você entra no painel depois.");
      return;
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Confira o e-mail digitado, por favor.");
      return;
    }
    if (password.length < 4) {
      setError("Crie uma senha com pelo menos 4 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("A confirmação da senha não confere com a senha criada.");
      return;
    }
    setError(null);
    register.mutate();
  }

  return (
    <div>
      <p className="mt-1 text-center text-sm text-[var(--dim)]">
        Ainda não é associado? Faça o seu cadastro aqui: preencha seus dados,
        escolha o plano e crie a sua senha. Você entra direto no seu painel, e
        a mensalidade deste mês já fica lá para pagar por Pix, débito ou crédito.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-3">
        <div>
          <label htmlFor="member-register-name" className={labelCls}>
            Nome completo
          </label>
          <input
            id="member-register-name"
            type="text"
            autoComplete="name"
            {...FIELDS.registerMember.name}
            className={inputCls}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Maria da Silva"
          />
        </div>
        <div>
          <label htmlFor="member-register-phone" className={labelCls}>
            WhatsApp / telefone
          </label>
          <input
            id="member-register-phone"
            type="tel"
            autoComplete="tel"
            {...FIELDS.registerMember.phone}
            className={inputCls}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(19) 99999-9999"
          />
        </div>
        <div>
          <label htmlFor="member-register-email" className={labelCls}>
            E-mail (opcional)
          </label>
          <input
            id="member-register-email"
            type="email"
            autoComplete="email"
            {...FIELDS.registerMember.email}
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@email.com"
          />
        </div>
        <div>
          <label htmlFor="member-register-plan" className={labelCls}>
            Escolha o seu plano
          </label>
          <select
            id="member-register-plan"
            className={inputCls}
            value={plan}
            onChange={(e) => setPlan(e.target.value as PlanId)}
          >
            {planOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} — {formatMoney(p.priceCents)}/mês
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="member-register-password" className={labelCls}>
            Crie a sua senha de acesso
          </label>
          <input
            id="member-register-password"
            type="password"
            autoComplete="new-password"
            {...FIELDS.registerMember.password}
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo de 4 caracteres"
          />
        </div>
        <div>
          <label htmlFor="member-register-confirm" className={labelCls}>
            Confirme a sua senha
          </label>
          <input
            id="member-register-confirm"
            type="password"
            autoComplete="new-password"
            className={inputCls}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Digite a senha de novo"
          />
        </div>
        <FormError message={error} />
        <button type="submit" className={`${primaryBtn} w-full`} disabled={register.isPending}>
          {register.isPending ? "Criando o seu cadastro…" : "Concluir cadastro e entrar no meu painel"}
        </button>
        <p className="text-center text-xs text-[var(--dim)]">
          Depois do cadastro, a equipe confirma o pagamento da mensalidade e o
          seu acesso fica em dia. Já é associado?{" "}
          <button
            type="button"
            onClick={onGoLogin}
            className="font-semibold text-[var(--text)] underline underline-offset-2"
          >
            Toque em Entrar
          </button>
          .
        </p>
      </form>
    </div>
  );
}

function MemberLogin({
  onLogin,
  onAdminAccess,
}: {
  onLogin: (member: Member, token: string) => void;
  onAdminAccess: () => void;
}) {
  const appearance = useAppearance();
  const [mode, setMode] = useState<"entrar" | "cadastro">("entrar");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const signIn = useMutation({
    mutationFn: async () => await api.memberLogin({ login: login.trim(), password }),
    onSuccess: (data) => {
      if (data.status === "ok" && data.member && data.token) {
        onLogin(data.member, data.token);
        return;
      }
      if (data.status === "no_password") {
        setError(
          "Seu acesso ainda não tem senha cadastrada. Fale com a equipe do Laboratório do Samba para liberar o seu painel.",
        );
      } else if (data.status === "cancelled") {
        setError(
          "Este cadastro de associado está cancelado. Fale com a equipe do Laboratório do Samba.",
        );
      } else {
        setError("Dados ou senha não conferem. Confira e tente de novo.");
      }
    },
    onError: () => {
      setError("Não foi possível entrar agora. Tente de novo.");
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!login.trim()) {
      setError("Digite seu nº de associado, telefone ou e-mail.");
      return;
    }
    if (!password) {
      setError("Digite a sua senha de acesso.");
      return;
    }
    setError(null);
    signIn.mutate();
  }

  return (
    <div className="mx-auto max-w-sm rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <img
        src={appearance.logoImageUrl ?? logoImage}
        alt="Logo do Laboratório do Samba Talk Cast"
        className="mx-auto h-28 w-28 rounded-[18px] object-cover shadow ring-1 ring-black/10"
      />
      <h2 className="mt-4 flex items-center justify-center gap-2 text-center font-display text-2xl tracking-wide text-[var(--text)]">
        <IdCard size={20} aria-hidden /> Área do associado
      </h2>
      {appearance.welcomeText ? (
        <p className="mt-2 text-center text-sm text-[var(--dim)]">
          {appearance.welcomeText}
        </p>
      ) : null}
      <div
        role="tablist"
        aria-label="Entrar ou fazer cadastro de associado"
        className="mt-5 grid grid-cols-2 gap-1 rounded-full bg-[var(--surface-2)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "entrar"}
          onClick={() => setMode("entrar")}
          className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
            mode === "entrar"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--dim)] hover:text-[var(--text)]"
          }`}
        >
          <IdCard size={15} aria-hidden /> Entrar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "cadastro"}
          onClick={() => setMode("cadastro")}
          className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition-colors ${
            mode === "cadastro"
              ? "bg-[var(--accent)] text-white"
              : "text-[var(--dim)] hover:text-[var(--text)]"
          }`}
        >
          <UserPlus size={15} aria-hidden /> Fazer meu cadastro
        </button>
      </div>
      {mode === "cadastro" ? (
        <MemberRegisterForm
          onRegistered={onLogin}
          onGoLogin={() => setMode("entrar")}
        />
      ) : (
        <>
      <p className="mt-4 text-center text-sm text-[var(--dim)]">
        Entre com seu nº de associado (SP-0001), seu telefone ou seu e-mail, e a
        sua senha de acesso — a que você criou no cadastro ou a que a equipe do
        Laboratório do Samba cadastrou para você. Você cai direto no seu
        painel: seu plano, seus benefícios e seus cupons.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-3">
        <div>
          <label htmlFor="member-login-id" className={labelCls}>
            Nº de associado, telefone ou e-mail
          </label>
          <input
            id="member-login-id"
            type="text"
            autoComplete="username"
            {...FIELDS.memberLogin.login}
            className={inputCls}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            placeholder="Ex.: SP-0001 ou (19) 99999-9999"
          />
        </div>
        <div>
          <label htmlFor="member-login-password" className={labelCls}>
            Sua senha
          </label>
          <input
            id="member-login-password"
            type="password"
            autoComplete="current-password"
            {...FIELDS.memberLogin.password}
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Digite a sua senha"
          />
        </div>
        <FormError message={error} />
        <button type="submit" className={`${primaryBtn} w-full`} disabled={signIn.isPending}>
          {signIn.isPending ? "Entrando…" : "Entrar no meu painel"}
        </button>
      </form>
        </>
      )}
      <div className="mt-6 border-t border-[var(--border)] pt-4 text-center">
        <button
          type="button"
          onClick={onAdminAccess}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--dim)] underline-offset-2 hover:text-[var(--text)] hover:underline"
        >
          <ShieldCheck size={15} aria-hidden /> Acesso da administração (equipe)
        </button>
      </div>
    </div>
  );
}

/* ---------- painel do associado (após o login, só os dados dele) ---------- */

function MemberPanel({
  member,
  token,
  competence,
  onLogout,
}: {
  member: Member;
  token: string;
  competence: string;
  onLogout: () => void;
}) {
  const queryClient = useQueryClient();
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemNotice, setRedeemNotice] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<"painel" | "ingressos">("painel");

  const history = useQuery({
    queryKey: ["memberPayments", member.id],
    queryFn: () => api.listMemberPayments({ memberId: member.id, token }),
  });
  const myFreeTickets = useQuery({
    queryKey: ["myFreeTickets", member.id],
    queryFn: () => api.listMyFreeTickets({ memberId: member.id, token }),
  });
  const freeAvailableCount = (myFreeTickets.data?.grants ?? []).filter(
    (g) => g.status === "disponivel",
  ).length;
  const paymentSettings = useQuery({
    queryKey: ["paymentSettings"],
    queryFn: () => api.getPaymentSettings({}),
  });
  const paySettings: PaymentSettings = paymentSettings.data?.settings ?? {
    pixKey: null,
    paymentLink: null,
  };
  const myCoupons = useQuery({
    queryKey: ["myCoupons", member.id],
    queryFn: () => api.listMyCoupons({ memberId: member.id, token }),
  });
  const benefits = useQuery({ queryKey: ["benefits"], queryFn: () => api.listBenefits({}) });
  const partners = useQuery({ queryKey: ["partners"], queryFn: () => api.listPartners({}) });
  const events = useQuery({ queryKey: ["events"], queryFn: () => api.listEvents({}) });

  const historyRows: MemberPayment[] = history.data?.payments ?? [];
  const redeemedRows: MyCoupon[] = myCoupons.data?.redemptions ?? [];
  const benefitRows = benefits.data?.benefits ?? [];
  const partnerRows = (partners.data?.partners ?? []).filter((p) => p.active);
  const today = todaySaoPaulo();
  const eventRows = (events.data?.events ?? []).filter((e) => e.date >= today);

  const redeemedKeys = useMemo(
    () =>
      new Set(
        redeemedRows
          .filter((r) => r.partnerId != null)
          .map((r) => `${r.partnerId}:${r.couponId ?? 0}`),
      ),
    [redeemedRows],
  );

  const redeem = useMutation({
    mutationFn: async (partnerId: number) =>
      await api.redeemCoupon({ memberId: member.id, token, partnerId }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["myCoupons", member.id] });
      setRedeemError(null);
      setRedeemNotice(
        data.already
          ? "Você já tinha resgatado este cupom — ele está em “Meus cupons resgatados”."
          : "Cupom resgatado! Ele já aparece em “Meus cupons resgatados”, é só mostrar na casa parceira.",
      );
    },
    onError: (e) =>
      setRedeemError(e instanceof Error ? e.message : "Não foi possível resgatar o cupom agora."),
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[var(--dim)]">
          Olá, <span className="font-bold text-[var(--text)]">{member.name}</span> ·{" "}
          {memberCode(member.id)}
        </p>
        <button type="button" className={ghostBtn} onClick={onLogout}>
          <LogOut size={15} aria-hidden /> Sair
        </button>
      </div>

      <nav aria-label="Seções do meu painel" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-current={panelTab === "painel" ? "page" : undefined}
          onClick={() => setPanelTab("painel")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            panelTab === "painel"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
          }`}
        >
          <IdCard size={16} aria-hidden /> Meu painel
        </button>
        <button
          type="button"
          aria-current={panelTab === "ingressos" ? "page" : undefined}
          onClick={() => setPanelTab("ingressos")}
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            panelTab === "ingressos"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
          }`}
        >
          <Ticket size={16} aria-hidden /> Ingressos Free
          {freeAvailableCount > 0 ? (
            <span className="rounded-full bg-[var(--gold)] px-2 py-0.5 text-xs font-bold text-[var(--ink)]">
              {freeAvailableCount}
            </span>
          ) : null}
        </button>
      </nav>

      {panelTab === "ingressos" ? (
        <MemberFreeTickets member={member} token={token} />
      ) : (
      <>
      <section aria-label="Minha carteirinha">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Minha carteirinha</SectionTitle>
          <IdCard className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        <div className="space-y-3">
          <MemberCard member={member} competence={competence} />
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              paid={member.currentMonthPaid}
              cancelled={member.status === "cancelado"}
            />
            <span className="text-sm text-[var(--dim)]">
              associado desde{" "}
              {new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(
                new Date(member.joinedAt),
              )}
            </span>
          </div>
          <p className="text-sm text-[var(--dim)]">
            Mostre a carteirinha na entrada das casas parceiras para garantir
            seu desconto e seus ingressos de associado.
          </p>
        </div>
      </section>

      <section aria-label="Meu plano">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Meu plano</SectionTitle>
          <Wallet className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        <div className="rounded-[var(--radius)] bg-[var(--accent)] p-5 text-white shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-white/80">
            Plano {member.planLabel}
          </p>
          <p className="mt-1 font-display text-5xl leading-none">
            {formatMoney(member.planPriceCents)}
            <span className="text-lg">/mês</span>
          </p>
          <p className="mt-2 text-sm text-white/85">
            Descontos, ingressos e vantagens nas casas parceiras do Laboratório
            do Samba. Situação em {competenceLabel(competence)}:{" "}
            <strong>
              {member.status === "cancelado"
                ? "cadastro cancelado"
                : member.currentMonthPaid
                  ? "mensalidade em dia"
                  : "mensalidade pendente"}
            </strong>
            .
          </p>
          {member.planPerks.length > 0 ? (
            <div className="mt-4 border-t border-white/25 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-white/80">
                <ListChecks size={15} aria-hidden /> O que o seu plano inclui
              </p>
              <ul className="mt-2 space-y-1.5">
                {member.planPerks.map((perk) => (
                  <li key={perk} className="flex items-start gap-1.5 text-sm text-white/90">
                    <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {perk}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {member.planDiscounts.length > 0 ? (
            <div className="mt-4 border-t border-white/25 pt-3">
              <PlanDiscounts discounts={member.planDiscounts} onDark />
            </div>
          ) : null}
          {member.planPartnerIds.length > 0 ||
          member.planCouponKinds.length > 0 ? (
            <div className="mt-4 border-t border-white/25 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-white/80">
                <Store size={15} aria-hidden /> Casas e cupons do seu plano
              </p>
              <div className="mt-2">
                <PlanEntitlements
                  partnerIds={member.planPartnerIds}
                  couponKinds={member.planCouponKinds}
                  partners={partnerRows}
                  onDark
                />
              </div>
            </div>
          ) : null}
          {member.planSpecificItems.length > 0 ? (
            <div className="mt-4 border-t border-white/25 pt-3">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-white/80">
                <Sparkles size={15} aria-hidden /> Itens do seu plano
              </p>
              <div className="mt-2">
                <PlanSpecificItems items={member.planSpecificItems} onDark />
              </div>
            </div>
          ) : null}
        </div>
        {member.status === "ativo" && !member.currentMonthPaid ? (
          <div className="mt-3 rounded-[var(--radius)] border border-[var(--gold)] bg-[var(--surface)] p-4 shadow-sm">
            <p className="flex items-center gap-2 text-sm font-bold text-[var(--text)]">
              <QrCode size={17} className="shrink-0 text-[var(--gold)]" aria-hidden /> Pagar a mensalidade de{" "}
              {competenceLabel(competence)}
            </p>
            <div className="mt-3">
              <PayNow settings={paySettings} amountCents={member.planPriceCents} />
            </div>
          </div>
        ) : null}
        <div className="mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
          <p className="text-sm font-bold text-[var(--text)]">Formas de pagamento aceitas</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <QrCode size={15} aria-hidden /> Pix
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <CreditCard size={15} aria-hidden /> Cartão de débito
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--text)]">
              <CreditCard size={15} aria-hidden /> Cartão de crédito
            </span>
          </div>
          <p className="mt-2 text-sm text-[var(--dim)]">
            Para trocar de plano ou acertar a mensalidade, fale com a equipe do
            Laboratório do Samba.
          </p>
        </div>
      </section>

      <section aria-label="Minhas mensalidades">
          <div className="mb-3 flex items-center justify-between gap-3">
            <SectionTitle>Minhas mensalidades</SectionTitle>
            <History className="text-[var(--gold)]" size={22} aria-hidden />
          </div>
          {history.isPending ? (
            <p className="text-sm text-[var(--dim)]">Carregando…</p>
          ) : historyRows.length === 0 ? (
            <EmptyState text="Nenhuma mensalidade lançada para você ainda. Quando a equipe gerar a cobrança do mês, ela aparece aqui." />
          ) : (
            <ul className="space-y-3">
              {historyRows.map((p) => (
                <li
                  key={p.id}
                  className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold leading-tight text-[var(--text)]">
                        {competenceLabel(p.competence)}
                      </p>
                      <p className="text-sm text-[var(--dim)]">
                        {formatMoney(p.amountCents)}
                        {p.status === "pago" && p.paidAt
                          ? ` · pago em ${new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(p.paidAt))} via ${paymentMethodLabel(p.paymentMethod)}`
                          : ""}
                      </p>
                    </div>
                    {p.status === "pago" ? (
                      <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                        PAGO
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--gold)] px-3 py-1 text-xs font-bold text-[var(--ink)]">
                        PENDENTE
                      </span>
                    )}
                  </div>
                  {p.status === "pendente" ? (
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <PayNow settings={paySettings} />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm text-[var(--dim)]">
            Mensalidade pendente? Pague na hora pela chave Pix ou pelo link de
            pagamento, direto no cartão da mensalidade aqui em cima.
          </p>
      </section>

      <section aria-label="Meus cupons resgatados">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Meus cupons resgatados</SectionTitle>
          <TicketPercent className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {redeemNotice ? (
          <p className="mb-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">{redeemNotice}</p>
        ) : null}
        <FormError message={redeemError} />
        {myCoupons.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : redeemedRows.length === 0 ? (
          <EmptyState text="Você ainda não resgatou nenhum cupom. Nas casas parceiras aqui embaixo, toque em “Resgatar cupom” no parceiro que tem desconto e ele aparece aqui para você mostrar na casa." />
        ) : (
          <div className="space-y-3">
            {redeemedRows.map((r) => (
              <article key={r.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="flex h-14 min-w-14 items-center justify-center rounded-[12px] bg-[var(--accent)] px-2 font-display text-xl tracking-wide text-white">
                    {couponKindShort(r.couponKind)}
                  </span>
                  <div>
                    <p className="font-bold leading-tight text-[var(--text)]">{r.couponName}</p>
                    <p className="text-sm text-[var(--dim)]">
                      {couponKindLabel(r.couponKind)} · {r.partnerName}
                    </p>
                    <p className="text-sm text-[var(--dim)]">
                      Resgatado em{" "}
                      {new Intl.DateTimeFormat("pt-BR", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      }).format(new Date(r.redeemedAt))}
                    </p>
                  </div>
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-sm font-semibold text-[var(--text)]">
                  <TicketPercent size={15} aria-hidden />{" "}
                  {r.couponCode
                    ? `Mostre o código ${r.couponCode} na casa`
                    : "Mostre sua carteirinha SAMBA PASS na casa"}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Minhas vantagens">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Minhas vantagens</SectionTitle>
          <Sparkles className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {benefits.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : benefitRows.length === 0 ? (
          <EmptyState text="As vantagens do associado aparecem aqui assim que a equipe cadastrar." />
        ) : (
          <div className="space-y-3">
            {benefitRows.map((b) => (
              <article key={b.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
                <p className="flex items-center gap-2 font-bold text-[var(--text)]">
                  <Sparkles size={17} className="shrink-0 text-[var(--gold)]" aria-hidden /> {b.title}
                </p>
                <p className="mt-1 text-sm text-[var(--dim)]">{b.description}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Casas parceiras">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Casas parceiras</SectionTitle>
          <BadgePercent className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {partners.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : partnerRows.length === 0 ? (
          <EmptyState text="Nenhuma casa parceira no momento. Em breve, os descontos das casas de samba e pagode aparecem aqui." />
        ) : (
          <div className="space-y-3">
            {partnerRows.map((p) => {
              const planRestrictsPartners = member.planPartnerIds.length > 0;
              const inPlan = !planRestrictsPartners || member.planPartnerIds.includes(p.id);
              const planRestrictsKinds = member.planCouponKinds.length > 0;
              const kindAllowed =
                !p.couponKind || !planRestrictsKinds || member.planCouponKinds.includes(p.couponKind);
              return (
              <article key={p.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
                <p className="font-bold leading-tight text-[var(--text)]">{p.name}</p>
                <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-[var(--dim)]">
                  {p.category}
                  {p.city ? ` · ${p.city}` : ""}
                </p>
                {planRestrictsPartners ? (
                  <p
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      inPlan
                        ? "bg-emerald-700 text-white"
                        : "bg-[var(--surface-2)] text-[var(--dim)]"
                    }`}
                  >
                    <Store size={13} aria-hidden />{" "}
                    {inPlan ? "Incluída no seu plano" : "Fora das casas do seu plano"}
                  </p>
                ) : null}
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-sm font-semibold text-[var(--text)]">
                  <BadgePercent size={15} aria-hidden /> {p.benefit}
                </p>
                <div>
                  <PartnerCouponChip partner={p} />
                </div>
                {p.couponId && p.couponKind && p.couponActive !== false ? (
                  !inPlan ? (
                    <p className="mt-3 text-sm text-[var(--dim)]">
                      O seu plano {member.planLabel} não dá direito a esta casa.
                      As casas do seu plano estão na seção “Meu plano”.
                    </p>
                  ) : !kindAllowed ? (
                    <p className="mt-3 text-sm text-[var(--dim)]">
                      O seu plano {member.planLabel} não dá direito a cupons{" "}
                      {couponKindShort(p.couponKind)}. Os tipos do seu plano estão
                      na seção “Meu plano”.
                    </p>
                  ) : redeemedKeys.has(`${p.id}:${p.couponId}`) ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      <Check size={15} aria-hidden /> Cupom resgatado — ele está em “Meus cupons resgatados”
                    </p>
                  ) : (
                    <div className="mt-3">
                      <button
                        type="button"
                        className={primaryBtn}
                        disabled={redeem.isPending}
                        onClick={() => {
                          setRedeemNotice(null);
                          setRedeemError(null);
                          redeem.mutate(p.id);
                        }}
                      >
                        <TicketPercent size={16} aria-hidden /> Resgatar cupom {couponKindShort(p.couponKind)}
                      </button>
                    </div>
                  )
                ) : null}
              </article>
              );
            })}
          </div>
        )}
      </section>

      <section aria-label="Próximos eventos para mim">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Próximos eventos</SectionTitle>
          <CalendarDays className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        {events.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : eventRows.length === 0 ? (
          <EmptyState text="Nenhum evento próximo. Fique de olho: as próximas rodas de samba e pagodes aparecem aqui com a sua vantagem de associado." />
        ) : (
          <ul className="space-y-3">
            {eventRows.map((e) => (
              <EventRow key={e.id} event={e} />
            ))}
          </ul>
        )}
      </section>
      </>
      )}
    </div>
  );
}

/* ---------- ingressos free do associado ---------- */

/**
 * Aba "Ingressos Free" do painel do associado: os ingressos que a
 * administração liberou para ele, com botão de resgate. Ao resgatar, o
 * ingresso fica marcado como resgatado aqui e também entra em "Meus
 * cupons resgatados", com o código para mostrar na casa parceira.
 */
function MemberFreeTickets({ member, token }: { member: Member; token: string }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const tickets = useQuery({
    queryKey: ["myFreeTickets", member.id],
    queryFn: () => api.listMyFreeTickets({ memberId: member.id, token }),
  });
  const rows: FreeTicket[] = tickets.data?.grants ?? [];
  const available = rows.filter((g) => g.status === "disponivel");
  const redeemed = rows.filter((g) => g.status === "resgatado");

  const redeem = useMutation({
    mutationFn: async (grantId: number) =>
      await api.redeemFreeTicket({ memberId: member.id, token, grantId }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["myFreeTickets", member.id] });
      void queryClient.invalidateQueries({ queryKey: ["myCoupons", member.id] });
      setError(null);
      setNotice(
        data.already
          ? "Este ingresso já tinha sido resgatado — ele está nos resgatados aqui embaixo."
          : "Ingresso resgatado! Mostre o código na casa parceira. Ele também aparece em “Meus cupons resgatados”, no seu painel.",
      );
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível resgatar o ingresso agora."),
  });

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));

  return (
    <div className="space-y-6">
      <section aria-label="Ingressos free para resgatar">
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Ingressos Free</SectionTitle>
          <Ticket className="text-[var(--gold)]" size={22} aria-hidden />
        </div>
        <p className="mb-3 text-sm text-[var(--dim)]">
          Estes são os ingressos grátis que a equipe do Laboratório do Samba
          liberou para você. Resgate aqui e mostre o código na casa parceira.
        </p>
        {notice ? (
          <p className="mb-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>
        ) : null}
        <FormError message={error} />
        {tickets.isPending ? (
          <p className="text-sm text-[var(--dim)]">Carregando…</p>
        ) : available.length === 0 ? (
          <EmptyState text="Nenhum ingresso Free liberado para você no momento. Quando a equipe liberar um ingresso para o seu cadastro, ele aparece aqui para resgatar." />
        ) : (
          <div className="space-y-3">
            {available.map((g) => (
              <article key={g.id} className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="flex h-14 min-w-14 items-center justify-center rounded-[12px] bg-[var(--accent)] px-2 font-display text-xl tracking-wide text-white">
                    FREE
                  </span>
                  <div>
                    <p className="font-bold leading-tight text-[var(--text)]">{g.couponName}</p>
                    <p className="text-sm text-[var(--dim)]">
                      Ingresso grátis · {g.partnerName}
                    </p>
                    <p className="text-sm text-[var(--dim)]">
                      Liberado em {formatDate(g.grantedAt)}
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <button
                    type="button"
                    className={primaryBtn}
                    disabled={redeem.isPending}
                    onClick={() => {
                      setNotice(null);
                      setError(null);
                      redeem.mutate(g.id);
                    }}
                  >
                    <Ticket size={16} aria-hidden /> Resgatar ingresso
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {redeemed.length > 0 ? (
        <section aria-label="Ingressos free já resgatados">
          <div className="mb-3 flex items-center justify-between gap-3">
            <SectionTitle>Já resgatados</SectionTitle>
            <Check className="text-[var(--gold)]" size={22} aria-hidden />
          </div>
          <div className="space-y-3">
            {redeemed.map((g) => (
              <article
                key={g.id}
                className="rounded-[var(--radius)] bg-[var(--surface)] p-4 opacity-75 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-14 min-w-14 items-center justify-center rounded-[12px] bg-[var(--surface-2)] px-2 font-display text-xl tracking-wide text-[var(--dim)]">
                    FREE
                  </span>
                  <div>
                    <p className="font-bold leading-tight text-[var(--text)]">{g.couponName}</p>
                    <p className="text-sm text-[var(--dim)]">
                      Ingresso grátis · {g.partnerName}
                    </p>
                    <p className="text-sm text-[var(--dim)]">
                      {g.redeemedAt ? `Resgatado em ${formatDate(g.redeemedAt)}` : "Resgatado"}
                    </p>
                  </div>
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--gold-soft)] px-3 py-1 text-sm font-semibold text-[var(--text)]">
                  <Ticket size={15} aria-hidden />{" "}
                  {g.couponCode
                    ? `Mostre o código ${g.couponCode} na casa`
                    : "Mostre sua carteirinha SAMBA PASS na casa"}
                </p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ---------- pagamento (chave Pix e link para o associado) ---------- */

function PaymentSettingsForm({ initial }: { initial: PaymentSettings }) {
  const queryClient = useQueryClient();
  const [pixKey, setPixKey] = useState(initial.pixKey ?? "");
  const [paymentLink, setPaymentLink] = useState(initial.paymentLink ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.updatePaymentSettings({
        ...adminAuth(),
        pixKey: pixKey.trim() || null,
        paymentLink: paymentLink.trim() || null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["paymentSettings"] });
      setError(null);
      setNotice("Dados de pagamento salvos. O associado já vê a chave Pix e o link no painel dele.");
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    const link = paymentLink.trim();
    if (link && !/^https?:\/\/\S+$/i.test(link)) {
      setError("O link de pagamento precisa começar com https:// (ex.: https://link-da-maquininha.com/...).");
      return;
    }
    setError(null);
    setNotice(null);
    save.mutate();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <div>
        <label className={labelCls} htmlFor="pay-pix-key">
          <span className="inline-flex items-center gap-1.5">
            <QrCode size={14} aria-hidden /> Chave Pix do projeto
          </span>
        </label>
        <input
          id="pay-pix-key"
          {...FIELDS.updatePaymentSettings.pixKey}
          className={inputCls}
          placeholder="Ex.: pix@laboratoriodosamba.com.br, CNPJ ou telefone"
          value={pixKey}
          onChange={(e) => setPixKey(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          A chave que recebe as mensalidades. O associado copia a chave no painel
          dele e paga no app do banco.
        </p>
      </div>
      <div>
        <label className={labelCls} htmlFor="pay-link">
          <span className="inline-flex items-center gap-1.5">
            <ExternalLink size={14} aria-hidden /> Link de pagamento (cartão e Pix)
          </span>
        </label>
        <input
          id="pay-link"
          type="url"
          inputMode="url"
          {...FIELDS.updatePaymentSettings.paymentLink}
          className={inputCls}
          placeholder="Ex.: https://link-de-pagamento-da-sua-maquininha"
          value={paymentLink}
          onChange={(e) => setPaymentLink(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          Cole o link de pagamento da sua maquininha ou gateway (Mercado Pago,
          PagBank, InfinitePay, etc.). O associado toca no botão e paga na página
          do link. Deixe em branco para não mostrar o botão.
        </p>
      </div>
      <FormError message={error} />
      {notice ? (
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="submit" className={primaryBtn} disabled={save.isPending}>
          <Check size={18} aria-hidden /> Salvar dados de pagamento
        </button>
      </div>
    </form>
  );
}

function PaymentSettingsTab() {
  const settings = useQuery({
    queryKey: ["paymentSettings"],
    queryFn: () => api.getPaymentSettings({}),
  });
  const saved: PaymentSettings = settings.data?.settings ?? { pixKey: null, paymentLink: null };

  return (
    <div className="space-y-4">
      <SectionTitle>Pagamento do associado</SectionTitle>
      <p className="text-sm text-[var(--dim)]">
        Cadastre aqui a chave Pix e o link de pagamento do projeto. Eles aparecem
        no painel do associado, na mensalidade pendente, para ele pagar na hora.
        O pagamento acontece fora do aplicativo (no banco ou na página do link) e
        você confirma o recebimento na aba Mensalidades.
      </p>
      {settings.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : settings.data ? (
        <PaymentSettingsForm
          key={`${saved.pixKey ?? ""}|${saved.paymentLink ?? ""}`}
          initial={saved}
        />
      ) : (
        <EmptyState text="Não foi possível carregar os dados de pagamento agora. Feche e abra o aplicativo de novo." />
      )}
      <section
        aria-label="Como o associado vê"
        className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <p className="font-display text-xl tracking-wide text-[var(--text)]">
          Assim o associado vê no painel dele
        </p>
        <div className="mt-3">
          <PayNow settings={saved} />
        </div>
      </section>
    </div>
  );
}

/* ---------- aparência (fotos, legendas e layout) ---------- */

const secondaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)] disabled:opacity-60";

const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ImageMimeType = (typeof IMAGE_MIME_TYPES)[number];

function isImageMimeType(value: string): value is ImageMimeType {
  return (IMAGE_MIME_TYPES as readonly string[]).includes(value);
}

function AppearanceImageSlot({
  slot,
  title,
  description,
  currentUrl,
  defaultSrc,
  previewClassName,
}: {
  slot: AppearanceSlot;
  title: string;
  description: string;
  currentUrl: string | null;
  defaultSrc: string;
  previewClassName: string;
}) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 4_000_000) {
        throw new Error("A foto precisa ter até 4 MB. Escolha outra foto.");
      }
      const { dataBase64, mimeType } = await fileToBase64(file);
      if (!isImageMimeType(mimeType)) {
        throw new Error("Use uma foto JPG, PNG ou WebP.");
      }
      return await api.setAppearanceImage({
        ...adminAuth(),
        slot,
        dataBase64,
        mimeType,
      });
    },
    onSuccess: () => {
      setError(null);
      setNotice("Foto atualizada em todo o aplicativo.");
      void queryClient.invalidateQueries({ queryKey: ["appearance"] });
    },
    onError: (err) => {
      setNotice(null);
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar a foto agora. Tente de novo.",
      );
    },
  });

  const reset = useMutation({
    mutationFn: async () => await api.resetAppearanceImage({ ...adminAuth(), slot }),
    onSuccess: () => {
      setError(null);
      setNotice("Foto padrão restaurada.");
      void queryClient.invalidateQueries({ queryKey: ["appearance"] });
    },
    onError: () => {
      setNotice(null);
      setError("Não foi possível restaurar a foto agora. Tente de novo.");
    },
  });

  return (
    <div className="rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <img
          src={currentUrl ?? defaultSrc}
          alt={`Prévia atual: ${title}`}
          className={`shrink-0 object-cover ring-1 ring-black/10 ${previewClassName}`}
        />
        <div className="min-w-0">
          <p className="font-semibold text-[var(--text)]">{title}</p>
          <p className="mt-0.5 text-sm text-[var(--dim)]">{description}</p>
          <p className="mt-1 text-xs font-medium text-[var(--dim)]">
            {currentUrl ? "Foto personalizada" : "Foto padrão do aplicativo"}
          </p>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label={`Escolher nova foto para ${title}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload.mutate(file);
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={primaryBtn}
          disabled={upload.isPending || reset.isPending}
          onClick={() => fileRef.current?.click()}
        >
          <Upload size={16} aria-hidden />
          {upload.isPending ? "Enviando…" : "Trocar foto"}
        </button>
        {currentUrl ? (
          <button
            type="button"
            className={secondaryBtn}
            disabled={upload.isPending || reset.isPending}
            onClick={() => reset.mutate()}
          >
            <RotateCcw size={16} aria-hidden />
            {reset.isPending ? "Restaurando…" : "Voltar à foto padrão"}
          </button>
        ) : null}
      </div>
      <FormError message={error} />
      {notice ? (
        <p className="mt-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      ) : null}
    </div>
  );
}

function AppearanceForm({ initial }: { initial: Appearance }) {
  const queryClient = useQueryClient();
  const [heroTitle, setHeroTitle] = useState(initial.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(initial.heroSubtitle);
  const [badgeText, setBadgeText] = useState(initial.badgeText);
  const [cardCaption, setCardCaption] = useState(initial.cardCaption);
  const [welcomeText, setWelcomeText] = useState(initial.welcomeText ?? "");
  const [footerText, setFooterText] = useState(initial.footerText);
  const [accentColor, setAccentColor] = useState<AccentColorId>(initial.accentColor);
  const [heroHeight, setHeroHeight] = useState<HeroHeightId>(initial.heroHeight);
  const [cardStyle, setCardStyle] = useState<CardStyleId>(initial.cardStyle);
  const [showBackground, setShowBackground] = useState(initial.showBackground);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.updateAppearance({
        ...adminAuth(),
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        badgeText: badgeText.trim(),
        cardCaption: cardCaption.trim(),
        welcomeText: welcomeText.trim() ? welcomeText.trim() : null,
        footerText: footerText.trim(),
        accentColor,
        heroHeight,
        cardStyle,
        showBackground,
      }),
    onSuccess: () => {
      setError(null);
      setNotice("Legendas e layout salvos — já valem em todo o aplicativo.");
      void queryClient.invalidateQueries({ queryKey: ["appearance"] });
    },
    onError: (err) => {
      setNotice(null);
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar agora. Tente de novo.",
      );
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!heroTitle.trim()) {
      setError("Escreva o título do topo.");
      return;
    }
    if (!heroSubtitle.trim()) {
      setError("Escreva a legenda do topo.");
      return;
    }
    if (!badgeText.trim()) {
      setError("Escreva o texto do selo de planos.");
      return;
    }
    if (!cardCaption.trim()) {
      setError("Escreva a legenda da carteirinha.");
      return;
    }
    if (!footerText.trim()) {
      setError("Escreva o texto do rodapé.");
      return;
    }
    setError(null);
    setNotice(null);
    save.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section
        aria-label="Legendas e textos do aplicativo"
        className="space-y-4 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <p className="flex items-center gap-2 font-display text-xl tracking-wide text-[var(--text)]">
          <Type size={18} aria-hidden className="text-[var(--gold)]" /> Legendas e
          textos
        </p>
        <div>
          <label className={labelCls} htmlFor="app-hero-title">
            Título do topo
          </label>
          <input
            id="app-hero-title"
            {...FIELDS.updateAppearance.heroTitle}
            className={inputCls}
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            O nome grande no topo do aplicativo. A última palavra aparece em
            dourado.
          </p>
        </div>
        <div>
          <label className={labelCls} htmlFor="app-hero-subtitle">
            Legenda do topo
          </label>
          <textarea
            id="app-hero-subtitle"
            {...FIELDS.updateAppearance.heroSubtitle}
            className={`${inputCls} min-h-20`}
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            A frase que aparece logo abaixo do título, descrevendo o clube.
          </p>
        </div>
        <div>
          <label className={labelCls} htmlFor="app-badge">
            Texto do selo de planos
          </label>
          <input
            id="app-badge"
            {...FIELDS.updateAppearance.badgeText}
            className={inputCls}
            value={badgeText}
            onChange={(e) => setBadgeText(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            O selo colorido abaixo da legenda. Escreva {"{preco}"} no lugar do
            valor: ele vira automaticamente o menor valor dos planos (ex.: R$
            24,90).
          </p>
        </div>
        <div>
          <label className={labelCls} htmlFor="app-card-caption">
            Legenda da carteirinha
          </label>
          <input
            id="app-card-caption"
            {...FIELDS.updateAppearance.cardCaption}
            className={inputCls}
            value={cardCaption}
            onChange={(e) => setCardCaption(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            A frase pequena que aparece na carteirinha digital, abaixo do nome
            do clube.
          </p>
        </div>
        <div>
          <label className={labelCls} htmlFor="app-welcome">
            Mensagem de boas-vindas da área do associado (opcional)
          </label>
          <textarea
            id="app-welcome"
            {...FIELDS.updateAppearance.welcomeText}
            className={`${inputCls} min-h-20`}
            value={welcomeText}
            onChange={(e) => setWelcomeText(e.target.value)}
            placeholder="Ex.: Bem-vindo de volta à casa do samba!"
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            Aparece na tela de entrada do associado, abaixo de “Área do
            associado”. Deixe em branco para não mostrar nenhuma mensagem.
          </p>
        </div>
        <div>
          <label className={labelCls} htmlFor="app-footer">
            Texto do rodapé
          </label>
          <textarea
            id="app-footer"
            {...FIELDS.updateAppearance.footerText}
            className={`${inputCls} min-h-16`}
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
          />
          <p className="mt-1 text-xs text-[var(--dim)]">
            A frase no fim da página, exibida para todo mundo.
          </p>
        </div>
      </section>

      <section
        aria-label="Layout do aplicativo"
        className="space-y-5 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
      >
        <p className="flex items-center gap-2 font-display text-xl tracking-wide text-[var(--text)]">
          <SlidersHorizontal size={18} aria-hidden className="text-[var(--gold)]" />{" "}
          Layout
        </p>
        <fieldset>
          <legend className={labelCls}>Cor principal</legend>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PALETTES.map((palette) => (
              <label
                key={palette.id}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${
                  accentColor === palette.id
                    ? "border-[var(--text)] bg-[var(--surface-2)] text-[var(--text)]"
                    : "border-[var(--border)] text-[var(--dim)]"
                }`}
              >
                <input
                  type="radio"
                  name="accent-color"
                  value={palette.id}
                  checked={accentColor === palette.id}
                  onChange={() => setAccentColor(palette.id)}
                  className="sr-only"
                />
                <span
                  className="h-4 w-4 shrink-0 rounded-full ring-1 ring-black/15"
                  style={{ background: palette.accent }}
                  aria-hidden
                />
                {palette.label}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Vale para os botões, selos e destaques do aplicativo inteiro.
          </p>
        </fieldset>
        <fieldset>
          <legend className={labelCls}>Altura da foto do topo</legend>
          <div className="flex flex-wrap gap-2">
            {HERO_HEIGHT_OPTIONS.map((option) => (
              <label
                key={option.id}
                className={`flex cursor-pointer items-center rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                  heroHeight === option.id
                    ? "border-[var(--text)] bg-[var(--surface-2)] text-[var(--text)]"
                    : "border-[var(--border)] text-[var(--dim)]"
                }`}
              >
                <input
                  type="radio"
                  name="hero-height"
                  value={option.id}
                  checked={heroHeight === option.id}
                  onChange={() => setHeroHeight(option.id)}
                  className="sr-only"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className={labelCls}>Estilo da carteirinha</legend>
          <div className="flex flex-wrap gap-2">
            {CARD_STYLE_OPTIONS.map((option) => (
              <label
                key={option.id}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${
                  cardStyle === option.id
                    ? "border-[var(--text)] bg-[var(--surface-2)] text-[var(--text)]"
                    : "border-[var(--border)] text-[var(--dim)]"
                }`}
              >
                <input
                  type="radio"
                  name="card-style"
                  value={option.id}
                  checked={cardStyle === option.id}
                  onChange={() => setCardStyle(option.id)}
                  className="sr-only"
                />
                <span
                  className="h-4 w-7 shrink-0 rounded-[4px] ring-1 ring-black/15"
                  style={{ background: CARD_GRADIENTS[option.id] }}
                  aria-hidden
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[var(--text)]">
            <input
              type="checkbox"
              checked={showBackground}
              onChange={(e) => setShowBackground(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[var(--accent)]"
            />
            Mostrar a arte de fundo atrás do conteúdo
          </label>
          <p className="mt-1 text-xs text-[var(--dim)]">
            Desmarque para deixar o fundo liso, sem a arte atrás das telas.
          </p>
        </div>
      </section>

      <FormError message={error} />
      {notice ? (
        <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className={primaryBtn} disabled={save.isPending}>
          <Check size={18} aria-hidden />
          {save.isPending ? "Salvando…" : "Salvar legendas e layout"}
        </button>
      </div>
    </form>
  );
}

function AppearanceTab() {
  const appearanceQuery = useQuery({
    queryKey: ["appearance"],
    queryFn: () => api.getAppearance({}),
  });
  const appearance = appearanceQuery.data?.appearance ?? DEFAULT_APPEARANCE;

  return (
    <div className="space-y-6">
      <div>
        <SectionTitle>Aparência do aplicativo</SectionTitle>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Aqui você muda as fotos, as legendas e o layout do SAMBA PASS inteiro:
          o que você salvar aparece na hora para você e para os associados, no
          topo, na carteirinha, na área do associado e no rodapé.
        </p>
      </div>

      <section aria-label="Fotos do aplicativo" className="space-y-3">
        <p className="flex items-center gap-2 font-display text-xl tracking-wide text-[var(--text)]">
          <ImageIcon size={18} aria-hidden className="text-[var(--gold)]" /> Fotos
        </p>
        <AppearanceImageSlot
          slot="capa"
          title="Foto do topo"
          description="A foto grande atrás do título, no topo do aplicativo."
          currentUrl={appearance.heroImageUrl}
          defaultSrc={heroImage}
          previewClassName="h-20 w-28 rounded-[10px]"
        />
        <AppearanceImageSlot
          slot="fundo"
          title="Arte de fundo"
          description="A arte bem suave que fica atrás de todo o conteúdo do aplicativo."
          currentUrl={appearance.backgroundImageUrl}
          defaultSrc={logoImage}
          previewClassName="h-20 w-20 rounded-[10px]"
        />
        <AppearanceImageSlot
          slot="logo"
          title="Logo"
          description="Aparece no topo, na carteirinha digital e nas telas de entrada."
          currentUrl={appearance.logoImageUrl}
          defaultSrc={logoImage}
          previewClassName="h-20 w-20 rounded-[10px]"
        />
        <p className="text-xs text-[var(--dim)]">
          Envie fotos JPG, PNG ou WebP de até 4 MB. A foto nova entra no lugar
          na hora; “Voltar à foto padrão” desfaz a troca.
        </p>
      </section>

      {appearanceQuery.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : appearanceQuery.data ? (
        <AppearanceForm
          key={[
            appearance.heroTitle,
            appearance.heroSubtitle,
            appearance.badgeText,
            appearance.cardCaption,
            appearance.welcomeText ?? "",
            appearance.footerText,
            appearance.accentColor,
            appearance.heroHeight,
            appearance.cardStyle,
            String(appearance.showBackground),
          ].join("|")}
          initial={appearance}
        />
      ) : (
        <EmptyState text="Não foi possível carregar a aparência agora. Feche e abra o aplicativo de novo." />
      )}
    </div>
  );
}

/* ---------- planos (edição pela administração) ---------- */

function PlanForm({
  plan,
  partners,
  onDone,
}: {
  plan: Plan;
  partners: Partner[];
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [label, setLabel] = useState(plan.label);
  const [price, setPrice] = useState(
    (plan.priceCents / 100).toFixed(2).replace(".", ","),
  );
  const [perksText, setPerksText] = useState(plan.perks.join("\n"));
  const [discountsText, setDiscountsText] = useState(plan.discounts.join("\n"));
  const [partnerIds, setPartnerIds] = useState<number[]>(plan.partnerIds);
  const [couponKinds, setCouponKinds] = useState<CouponKind[]>(plan.couponKinds);
  const [items, setItems] = useState<PlanSpecificItem[]>(plan.specificItems);
  const [newItemKind, setNewItemKind] = useState<PlanItemKind>("desconto");
  const [newItemText, setNewItemText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (payload: {
      label: string;
      priceCents: number;
      perks: string[];
      discounts: string[];
      partnerIds: number[];
      couponKinds: CouponKind[];
      specificItems: PlanSpecificItem[];
    }) => await api.updatePlan({ ...adminAuth(), id: plan.id, ...payload }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["plans"] });
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
      void queryClient.invalidateQueries({ queryKey: ["members"] });
      void queryClient.invalidateQueries({ queryKey: ["memberSession"] });
      onDone();
    },
    onError: (e) =>
      setError(e instanceof Error ? e.message : "Não foi possível salvar o plano. Tente de novo."),
  });

  function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (!label.trim()) {
      setError("Escreva o nome do plano.");
      return;
    }
    const priceCents = parseMoneyInput(price);
    if (priceCents == null || priceCents < 100) {
      setError("Informe o valor mensal do plano, ex.: 29,90 (mínimo R$ 1,00).");
      return;
    }
    const perks = perksText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (perks.length > 15) {
      setError("São no máximo 15 direitos por plano — junte os parecidos em uma linha só.");
      return;
    }
    if (perks.some((perk) => perk.length > 160)) {
      setError("Cada direito precisa ser curto (até 160 caracteres). Encurte as linhas mais longas.");
      return;
    }
    const discounts = discountsText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (discounts.length > 15) {
      setError("São no máximo 15 descontos por plano — junte os parecidos em uma linha só.");
      return;
    }
    if (discounts.some((discount) => discount.length > 160)) {
      setError("Cada desconto precisa ser curto (até 160 caracteres). Encurte as linhas mais longas.");
      return;
    }
    const specificItems = items
      .map((item) => ({ kind: item.kind, text: item.text.trim() }))
      .filter((item) => item.text.length > 0);
    if (specificItems.length > 20) {
      setError("São no máximo 20 itens específicos por plano.");
      return;
    }
    if (specificItems.some((item) => item.text.length > 160)) {
      setError("Cada item específico precisa ser curto (até 160 caracteres). Encurte os itens mais longos.");
      return;
    }
    setError(null);
    save.mutate({
      label: label.trim(),
      priceCents,
      perks,
      discounts,
      partnerIds,
      couponKinds,
      specificItems,
    });
  }

  function addSpecificItem() {
    const text = newItemText.trim();
    if (!text) {
      setError("Escreva o texto do item antes de adicionar.");
      return;
    }
    if (text.length > 160) {
      setError("Cada item específico precisa ser curto (até 160 caracteres).");
      return;
    }
    if (items.length >= 20) {
      setError("São no máximo 20 itens específicos por plano.");
      return;
    }
    setError(null);
    setItems((prev) => [...prev, { kind: newItemKind, text }]);
    setNewItemText("");
  }

  function updateSpecificItem(index: number, patch: Partial<PlanSpecificItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function removeSpecificItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function togglePartner(partnerId: number, checked: boolean) {
    setPartnerIds((prev) =>
      checked ? [...prev, partnerId] : prev.filter((id) => id !== partnerId),
    );
  }

  function toggleCouponKind(kind: CouponKind, checked: boolean) {
    setCouponKinds((prev) =>
      checked ? [...prev, kind] : prev.filter((k) => k !== kind),
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-sm"
    >
      <div>
        <label className={labelCls} htmlFor={`plan-label-${plan.id}`}>
          Nome do plano
        </label>
        <input
          id={`plan-label-${plan.id}`}
          {...FIELDS.updatePlan.label}
          className={inputCls}
          placeholder="Ex.: Tradicional"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      <div>
        <label className={labelCls} htmlFor={`plan-price-${plan.id}`}>
          Valor mensal (R$)
        </label>
        <input
          id={`plan-price-${plan.id}`}
          type="text"
          inputMode="decimal"
          className={inputCls}
          placeholder="Ex.: 29,90"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          O novo valor vale para as cobranças geradas daqui para frente.
          Cobranças que já foram geradas continuam com o valor antigo.
        </p>
      </div>
      <div>
        <label className={labelCls} htmlFor={`plan-perks-${plan.id}`}>
          <span className="inline-flex items-center gap-1.5">
            <ListChecks size={14} aria-hidden /> O que este plano tem acesso e dá direito
          </span>
        </label>
        <textarea
          id={`plan-perks-${plan.id}`}
          className={`${inputCls} min-h-32`}
          placeholder={
            "Escreva um direito por linha, por exemplo:\nDesconto nas casas parceiras\n1 ingresso por mês para eventos selecionados\nAcesso às coberturas do Laboratório do Samba"
          }
          value={perksText}
          onChange={(e) => setPerksText(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          Um direito por linha (até 15). Eles aparecem no cartão do plano e no
          painel do associado, na seção “Meu plano”. Deixe em branco para o
          plano ficar sem direitos listados.
        </p>
      </div>
      <div>
        <label className={labelCls} htmlFor={`plan-discounts-${plan.id}`}>
          <span className="inline-flex items-center gap-1.5">
            <BadgePercent size={14} aria-hidden /> Descontos deste plano (à parte)
          </span>
        </label>
        <textarea
          id={`plan-discounts-${plan.id}`}
          className={`${inputCls} min-h-24`}
          placeholder={
            "Escreva um desconto por linha, por exemplo:\n10% de desconto nas casas parceiras\n20% de desconto no bar da casa parceira"
          }
          value={discountsText}
          onChange={(e) => setDiscountsText(e.target.value)}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">
          Os descontos ficam separados dos direitos do plano: um desconto
          por linha (até 15). Eles aparecem em “Descontos deste plano” no
          cartão do plano e no painel do associado. Deixe em branco para o
          plano ficar sem descontos listados.
        </p>
      </div>
      <fieldset>
        <legend className={labelCls}>
          <span className="inline-flex items-center gap-1.5">
            <Store size={14} aria-hidden /> Casas que este plano dá direito
          </span>
        </legend>
        {partners.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">
            Nenhuma casa parceira cadastrada ainda. Cadastre as casas na aba
            Parceiros e volte aqui para ligar as casas a este plano.
          </p>
        ) : (
          <div className="space-y-2">
            {partners.map((partner) => (
              <label
                key={partner.id}
                className="flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--text)]"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  checked={partnerIds.includes(partner.id)}
                  onChange={(e) => togglePartner(partner.id, e.target.checked)}
                  aria-label={`Plano ${plan.label} dá direito à casa ${partner.name}`}
                />
                <span>
                  {partner.name}
                  {partner.city ? (
                    <span className="text-[var(--dim)]"> · {partner.city}</span>
                  ) : null}
                  {!partner.active ? (
                    <span className="text-[var(--dim)]"> (inativa no momento)</span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="mt-1 text-xs text-[var(--dim)]">
          Com casas marcadas, o associado deste plano só resgata cupom nas
          casas marcadas. Sem nenhuma marcada, ele pode usar todas as casas
          parceiras.
        </p>
      </fieldset>
      <fieldset>
        <legend className={labelCls}>
          <span className="inline-flex items-center gap-1.5">
            <TicketPercent size={14} aria-hidden /> Tipos de cupom que este plano dá direito
          </span>
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {COUPON_KINDS.map((k) => (
            <label
              key={k.id}
              className="flex min-h-8 cursor-pointer items-center gap-2 text-sm text-[var(--text)]"
            >
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                checked={couponKinds.includes(k.id)}
                onChange={(e) => toggleCouponKind(k.id, e.target.checked)}
                aria-label={`Plano ${plan.label} dá direito a cupom ${k.label}`}
              />
              <span>{k.label}</span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-[var(--dim)]">
          Com tipos marcados, o associado deste plano só resgata cupons
          desses tipos. Sem nenhum marcado, ele pode resgatar qualquer tipo.
        </p>
      </fieldset>
      <fieldset>
        <legend className={labelCls}>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={14} aria-hidden /> Itens específicos de desconto e benefícios
          </span>
        </legend>
        <p className="text-sm text-[var(--dim)]">
          Os itens pontuais só deste plano: um desconto específico numa casa,
          um benefício avulso, uma condição especial. Eles aparecem no cartão
          do plano e no painel do associado, na seção “Meu plano”.
        </p>
        {items.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {items.map((item, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2">
                <select
                  className={`${inputCls} w-auto shrink-0`}
                  value={item.kind}
                  onChange={(e) =>
                    updateSpecificItem(index, {
                      kind: e.target.value as PlanItemKind,
                    })
                  }
                  aria-label={`Tipo do item ${index + 1} do plano ${plan.label}`}
                >
                  <option value="desconto">Desconto</option>
                  <option value="beneficio">Benefício</option>
                </select>
                <input
                  {...FIELDS.updatePlan.specificItems.text}
                  className={`${inputCls} min-w-40 flex-1`}
                  value={item.text}
                  onChange={(e) =>
                    updateSpecificItem(index, { text: e.target.value })
                  }
                  aria-label={`Texto do item ${index + 1} do plano ${plan.label}`}
                />
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => removeSpecificItem(index)}
                  aria-label={`Remover o item “${item.text}” do plano ${plan.label}`}
                >
                  <Trash2 size={16} aria-hidden /> Remover
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-[var(--dim)]">
            Nenhum item específico cadastrado para este plano ainda.
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            id={`plan-item-kind-${plan.id}`}
            className={`${inputCls} w-auto shrink-0`}
            value={newItemKind}
            onChange={(e) => setNewItemKind(e.target.value as PlanItemKind)}
            aria-label={`Tipo do novo item do plano ${plan.label}`}
          >
            <option value="desconto">Desconto</option>
            <option value="beneficio">Benefício</option>
          </select>
          <label className="sr-only" htmlFor={`plan-item-text-${plan.id}`}>
            Texto do novo item do plano {plan.label}
          </label>
          <input
            id={`plan-item-text-${plan.id}`}
            {...FIELDS.updatePlan.specificItems.text}
            className={`${inputCls} min-w-40 flex-1`}
            placeholder="Ex.: 15% de desconto no bar da casa parceira"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
          />
          <button type="button" className={ghostBtn} onClick={addSpecificItem}>
            <Plus size={16} aria-hidden /> Adicionar item
          </button>
        </div>
        <p className="mt-1 text-xs text-[var(--dim)]">
          Até 20 itens por plano, cada um com até 160 caracteres. Não esqueça
          de tocar em “Salvar plano” para guardar os itens junto com o plano.
        </p>
      </fieldset>
      <FormError message={error} />
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button type="submit" className={primaryBtn} disabled={save.isPending}>
          <Check size={18} aria-hidden /> Salvar plano
        </button>
        <button type="button" className={ghostBtn} onClick={onDone} disabled={save.isPending}>
          <X size={16} aria-hidden /> Cancelar
        </button>
      </div>
    </form>
  );
}

function PlansTab() {
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.listPlans({}),
  });
  const membersQuery = useQuery({
    queryKey: ["members"],
    queryFn: () => api.listMembers({ ...adminAuth() }),
  });
  const partnersQuery = useQuery({
    queryKey: ["partners"],
    queryFn: () => api.listPartners({}),
  });
  const [editingId, setEditingId] = useState<PlanId | null>(null);

  const plans: Plan[] =
    plansQuery.data?.plans ?? PLANS.map((p) => ({
      ...p,
      perks: [] as string[],
      discounts: [] as string[],
      partnerIds: [] as number[],
      couponKinds: [] as CouponKind[],
      specificItems: [] as PlanSpecificItem[],
    }));
  const members = membersQuery.data?.members ?? [];
  const allPartners: Partner[] = partnersQuery.data?.partners ?? [];

  return (
    <div className="space-y-4">
      <SectionTitle>Planos SAMBA PASS</SectionTitle>
      <p className="text-sm text-[var(--dim)]">
        Edite os três planos do clube: o nome, o valor da mensalidade, o que
        cada um tem acesso e dá direito, os descontos de cada plano
        (colocados à parte, um por linha), as casas parceiras que ele
        libera, os tipos de cupom a que ele dá direito e os itens
        específicos de desconto e benefícios de cada plano. As mudanças
        aparecem na hora nos cartões de plano e no painel do associado — e
        o valor novo é o que entra nas próximas cobranças geradas na aba
        Mensalidades.
      </p>
      {plansQuery.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando…</p>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => {
            const count = members.filter((m) => m.plan === plan.id).length;
            const highlighted = plan.id === "tradicional";
            return editingId === plan.id ? (
              <PlanForm
                key={plan.id}
                plan={plan}
                partners={allPartners}
                onDone={() => setEditingId(null)}
              />
            ) : (
              <article
                key={plan.id}
                className={`rounded-[var(--radius)] p-4 shadow-sm ${
                  highlighted ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-xs font-bold uppercase tracking-widest ${
                        highlighted ? "text-white/80" : "text-[var(--dim)]"
                      }`}
                    >
                      Plano {plan.label}
                    </p>
                    <p className="mt-1 font-display text-4xl leading-none">
                      {formatMoney(plan.priceCents)}
                      <span className="text-base">/mês</span>
                    </p>
                    <p className={`mt-1 text-sm ${highlighted ? "text-white/85" : "text-[var(--dim)]"}`}>
                      {count}{" "}
                      {count === 1 ? "associado neste plano" : "associados neste plano"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={
                      highlighted
                        ? "inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-[var(--accent)]"
                        : ghostBtn
                    }
                    onClick={() => setEditingId(plan.id)}
                    aria-label={`Editar o plano ${plan.label}`}
                  >
                    <Pencil size={15} aria-hidden /> Editar plano
                  </button>
                </div>
                {plan.perks.length > 0 ? (
                  <ul
                    className={`mt-3 space-y-1.5 border-t pt-3 ${
                      highlighted ? "border-white/25" : "border-[var(--border)]"
                    }`}
                  >
                    {plan.perks.map((perk) => (
                      <li
                        key={perk}
                        className={`flex items-start gap-1.5 text-sm ${
                          highlighted ? "text-white/90" : "text-[var(--text)]"
                        }`}
                      >
                        <Check size={15} className="mt-0.5 shrink-0" aria-hidden /> {perk}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={`mt-3 text-sm ${highlighted ? "text-white/85" : "text-[var(--dim)]"}`}>
                    Nenhum direito cadastrado ainda. Toque em “Editar plano” e
                    escreva o que este plano dá direito.
                  </p>
                )}
                <div
                  className={`mt-3 border-t pt-3 ${
                    highlighted ? "border-white/25" : "border-[var(--border)]"
                  }`}
                >
                  {plan.discounts.length > 0 ? (
                    <div className="mb-3">
                      <PlanDiscounts
                        discounts={plan.discounts}
                        onDark={highlighted}
                      />
                    </div>
                  ) : (
                    <p className={`mb-3 text-sm ${highlighted ? "text-white/85" : "text-[var(--dim)]"}`}>
                      Nenhum desconto cadastrado para este plano. Toque em
                      “Editar plano” para colocar os descontos à parte.
                    </p>
                  )}
                  <PlanEntitlements
                    partnerIds={plan.partnerIds}
                    couponKinds={plan.couponKinds}
                    partners={allPartners}
                    onDark={highlighted}
                  />
                  {plan.partnerIds.length === 0 &&
                  plan.couponKinds.length === 0 ? (
                    <p className={`text-sm ${highlighted ? "text-white/85" : "text-[var(--dim)]"}`}>
                      Sem casas ou tipos de cupom definidos para este plano.
                      Toque em “Editar plano” para definir.
                    </p>
                  ) : null}
                  {plan.specificItems.length > 0 ? (
                    <div className="mt-3">
                      <PlanSpecificItems
                        items={plan.specificItems}
                        onDark={highlighted}
                      />
                    </div>
                  ) : (
                    <p className={`mt-3 text-sm ${highlighted ? "text-white/85" : "text-[var(--dim)]"}`}>
                      Nenhum item específico de desconto ou benefício
                      cadastrado para este plano. Toque em “Editar plano” para
                      adicionar.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- login da administração ---------- */

const ADMIN_TOKEN_KEY = "sambapass-admin-token";

function storedAdminToken(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Argumento de autorização que toda ação de gestão exige no servidor. */
function adminAuth(): { adminToken: string } {
  return { adminToken: storedAdminToken() };
}

function AdminLogin({
  onUnlock,
  onBack,
}: {
  onUnlock: (token: string) => void;
  onBack: () => void;
}) {
  const appearance = useAppearance();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const verify = useMutation({
    mutationFn: async () => await api.verifyAdminPassword({ password }),
    onSuccess: (data) => {
      if (data.ok && data.token) {
        onUnlock(data.token);
      } else {
        setError("Senha incorreta. Confira e tente de novo.");
      }
    },
    onError: () => {
      setError("Não foi possível verificar a senha agora. Tente de novo.");
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) {
      setError("Digite a senha da administração.");
      return;
    }
    setError(null);
    verify.mutate();
  }

  return (
    <div className="mx-auto max-w-sm rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
      <img
        src={appearance.logoImageUrl ?? logoImage}
        alt="Logo do Laboratório do Samba Talk Cast"
        className="mx-auto h-28 w-28 rounded-[18px] object-cover shadow ring-1 ring-black/10"
      />
      <h2 className="mt-4 flex items-center justify-center gap-2 text-center font-display text-2xl tracking-wide text-[var(--text)]">
        <Lock size={20} aria-hidden /> Área da administração
      </h2>
      <p className="mt-1 text-center text-sm text-[var(--dim)]">
        Esta área é só para a equipe do Laboratório do Samba. Digite a senha para
        entrar.
      </p>
      <form onSubmit={handleSubmit} className="mt-5 space-y-3">
        <div>
          <label htmlFor="admin-password" className={labelCls}>
            Senha da administração
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            {...FIELDS.verifyAdminPassword.password}
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Digite a senha"
          />
        </div>
        <FormError message={error} />
        <button type="submit" className={`${primaryBtn} w-full`} disabled={verify.isPending}>
          {verify.isPending ? "Verificando…" : "Entrar na administração"}
        </button>
      </form>
      <div className="mt-6 border-t border-[var(--border)] pt-4 text-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--dim)] underline-offset-2 hover:text-[var(--text)] hover:underline"
        >
          <ChevronLeft size={15} aria-hidden /> Voltar para a área do associado
        </button>
      </div>
    </div>
  );
}

/* ---------- app shell ---------- */

type Tab =
  | "inicio"
  | "associados"
  | "mensalidades"
  | "planos"
  | "pagamento"
  | "parceiros"
  | "cupons"
  | "ingressos"
  | "vantagens"
  | "eventos"
  | "aparencia";

const TABS: { key: Tab; label: string; icon: typeof Home }[] = [
  { key: "inicio", label: "Início", icon: Home },
  { key: "associados", label: "Associados", icon: Users },
  { key: "mensalidades", label: "Mensalidades", icon: Wallet },
  { key: "planos", label: "Planos", icon: Layers },
  { key: "pagamento", label: "Pagamento", icon: QrCode },
  { key: "parceiros", label: "Parceiros", icon: Store },
  { key: "cupons", label: "Cupons", icon: TicketPercent },
  { key: "ingressos", label: "Ingressos Free", icon: Ticket },
  { key: "vantagens", label: "Vantagens", icon: BadgePercent },
  { key: "eventos", label: "Eventos", icon: CalendarDays },
  { key: "aparencia", label: "Aparência", icon: Palette },
];

const MEMBER_SESSION_KEY = "sambapass-member-session";

type MemberSession = { memberId: number; token: string };

function loadMemberSession(): MemberSession | null {
  try {
    const raw = window.sessionStorage.getItem(MEMBER_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MemberSession>;
    if (typeof parsed.memberId === "number" && typeof parsed.token === "string") {
      return { memberId: parsed.memberId, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const [view, setView] = useState<"associado" | "admin">("associado");
  const [tab, setTab] = useState<Tab>("inicio");
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) != null;
    } catch {
      return false;
    }
  });
  const [memberSession, setMemberSession] = useState<MemberSession | null>(() =>
    loadMemberSession(),
  );

  function unlockAdmin(token: string) {
    try {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } catch {
      // sem armazenamento de sessão: vale só enquanto a tela estiver aberta
    }
    setAdminUnlocked(true);
  }

  function lockAdmin() {
    try {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {
      // idem
    }
    setAdminUnlocked(false);
    setView("associado");
  }

  function loginMember(member: Member, token: string) {
    try {
      window.sessionStorage.setItem(
        MEMBER_SESSION_KEY,
        JSON.stringify({ memberId: member.id, token }),
      );
    } catch {
      // sem armazenamento de sessão: vale só enquanto a tela estiver aberta
    }
    setMemberSession({ memberId: member.id, token });
  }

  function logoutMember() {
    try {
      window.sessionStorage.removeItem(MEMBER_SESSION_KEY);
    } catch {
      // idem
    }
    setMemberSession(null);
  }

  // Restaura o painel do associado a partir da sessão salva e mantém os dados
  // dele atualizados; se o token não conferir mais, a sessão cai.
  const memberRestore = useQuery({
    queryKey: ["memberSession", memberSession?.memberId ?? 0, memberSession?.token ?? ""],
    queryFn: () =>
      api.memberSession({
        memberId: memberSession?.memberId ?? 0,
        token: memberSession?.token ?? "",
      }),
    enabled: memberSession != null,
  });
  const memberProfile = memberRestore.data?.member ?? null;

  useEffect(() => {
    if (memberSession != null && memberRestore.isError) {
      logoutMember();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberRestore.isError, memberSession]);

  // Dados de gestão (totais e dados pessoais dos associados) só são buscados
  // com a administração desbloqueada — e o servidor exige o token de admin.
  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => api.getOverview({ ...adminAuth() }),
    enabled: view === "admin" && adminUnlocked,
  });
  const members = useQuery({
    queryKey: ["members"],
    queryFn: () => api.listMembers({ ...adminAuth() }),
    enabled: view === "admin" && adminUnlocked,
  });

  const memberRows = members.data?.members ?? [];

  // Planos são informação pública (nome, valor e direitos de cada um).
  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: () => api.listPlans({}),
  });
  const minPlanPrice = Math.min(
    ...(plansQuery.data?.plans ?? PLANS).map((p) => p.priceCents),
  );

  // Aparência do aplicativo (fotos, legendas e layout da aba Aparência):
  // pública, porque todo mundo que abre o app vê o resultado. Enquanto a
  // consulta não volta, valem os padrões — os mesmos de antes da aba existir.
  const appearanceQuery = useQuery({
    queryKey: ["appearance"],
    queryFn: () => api.getAppearance({}),
  });
  const appearance = appearanceQuery.data?.appearance ?? DEFAULT_APPEARANCE;
  const palette = ACCENT_PALETTES.find((p) => p.id === appearance.accentColor);
  const rootStyle: CSSProperties | undefined =
    appearance.accentColor !== "vermelho" && palette
      ? ({
          "--accent": palette.accent,
          "--accent-strong": palette.strong,
        } as CSSProperties)
      : undefined;
  const titleParts = heroTitleParts(appearance.heroTitle);
  const badgeLabel = appearance.badgeText.replace(
    /\{preco\}/g,
    formatMoney(minPlanPrice),
  );

  return (
    <AppearanceContext.Provider value={appearance}>
    <div
      className="relative min-h-screen bg-[var(--bg)] pb-28"
      style={rootStyle}
    >
      {appearance.showBackground ? (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
          <img
            src={appearance.backgroundImageUrl ?? logoImage}
            alt=""
            className="app-bg-art h-full w-full object-cover object-top"
          />
        </div>
      ) : null}
      <header className="relative z-10 overflow-hidden bg-[var(--ink)]">
        <img
          src={appearance.heroImageUrl ?? heroImage}
          alt="Ilustração de uma roda de samba com pandeiro, cavaquinho e surdo sob luzes de festa"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#171210] via-[#171210]/35 to-transparent" />
        <div className={`relative px-4 pb-5 ${HERO_HEIGHTS[appearance.heroHeight]}`}>
          <div className="flex items-center gap-4">
            <img
              src={appearance.logoImageUrl ?? logoImage}
              alt="Logo do Laboratório do Samba Talk Cast"
              className="h-24 w-24 shrink-0 rounded-[18px] object-cover shadow-lg ring-1 ring-white/25 sm:h-28 sm:w-28"
            />
            <div>
              <p className="font-display text-6xl leading-none tracking-wider text-white drop-shadow">
                {titleParts.tail ? (
                  <>
                    {titleParts.head}{" "}
                    <span className="text-[var(--gold)]">{titleParts.tail}</span>
                  </>
                ) : (
                  titleParts.head
                )}
              </p>
              <p className="mt-1 max-w-md text-sm font-medium text-white/85">
                {appearance.heroSubtitle}
              </p>
            </div>
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-sm font-bold text-white">
            <Wallet size={15} aria-hidden /> {badgeLabel}
          </p>
        </div>
      </header>

      {view === "admin" && adminUnlocked ? (
        <nav
          aria-label="Seções da administração do SAMBA PASS"
          className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur"
        >
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-1 px-2 py-2">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                aria-current={tab === key ? "page" : undefined}
                onClick={() => setTab(key)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${
                  tab === key
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--dim)] hover:text-[var(--text)]"
                }`}
              >
                <Icon size={16} aria-hidden /> {label}
              </button>
            ))}
            <button
              type="button"
              onClick={lockAdmin}
              className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold text-[var(--text)]"
            >
              <LogOut size={16} aria-hidden /> Bloquear
            </button>
          </div>
        </nav>
      ) : null}

      <main className="relative z-10 mx-auto max-w-3xl px-4 pt-5">
        {view === "associado" ? (
          memberSession == null ? (
            <MemberLogin
              onLogin={loginMember}
              onAdminAccess={() => setView("admin")}
            />
          ) : memberRestore.isPending || !memberProfile ? (
            <p className="text-sm text-[var(--dim)]">Carregando o seu painel…</p>
          ) : (
            <MemberPanel
              member={memberProfile}
              token={memberSession.token}
              competence={overview.data?.competence ?? competenceNow()}
              onLogout={logoutMember}
            />
          )
        ) : null}

        {view === "admin" && !adminUnlocked ? (
          <AdminLogin onUnlock={unlockAdmin} onBack={() => setView("associado")} />
        ) : null}

        {view === "admin" && adminUnlocked && tab === "inicio" ? (
          overview.isPending || members.isPending ? (
            <p className="text-sm text-[var(--dim)]">Carregando o SAMBA PASS…</p>
          ) : overview.error || members.error ? (
            <EmptyState text="Não foi possível carregar os dados agora. Feche e abra o aplicativo de novo." />
          ) : overview.data ? (
            <HomeTab
              overview={overview.data}
              members={memberRows}
              onSeeMembers={() => setTab("associados")}
              onSeeEvents={() => setTab("eventos")}
            />
          ) : null
        ) : null}

        {view === "admin" && adminUnlocked && tab === "associados" ? (
          members.isPending ? (
            <p className="text-sm text-[var(--dim)]">Carregando…</p>
          ) : (
            <MembersTab members={memberRows} />
          )
        ) : null}

        {view === "admin" && adminUnlocked && tab === "mensalidades" ? <PaymentsTab /> : null}
        {view === "admin" && adminUnlocked && tab === "planos" ? <PlansTab /> : null}
        {view === "admin" && adminUnlocked && tab === "pagamento" ? <PaymentSettingsTab /> : null}
        {view === "admin" && adminUnlocked && tab === "parceiros" ? <PartnersTab /> : null}
        {view === "admin" && adminUnlocked && tab === "cupons" ? (
          <CouponsTab onSeePartners={() => setTab("parceiros")} />
        ) : null}
        {view === "admin" && adminUnlocked && tab === "ingressos" ? <FreeTicketsTab /> : null}
        {view === "admin" && adminUnlocked && tab === "vantagens" ? <PerksTab /> : null}
        {view === "admin" && adminUnlocked && tab === "eventos" ? <EventsTab /> : null}
        {view === "admin" && adminUnlocked && tab === "aparencia" ? (
          <AppearanceTab />
        ) : null}

        <footer className="mt-12 border-t border-[var(--border)] pt-4 text-center text-xs text-[var(--dim)]">
          {appearance.footerText}
        </footer>
      </main>
    </div>
    </AppearanceContext.Provider>
  );
}
