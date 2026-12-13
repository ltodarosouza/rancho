"use client";

import {
  AlertTriangle,
  BarChart3,
  Bot,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Database,
  Droplets,
  Home,
  MessageSquareReply,
  Minus,
  PackageOpen,
  PawPrint,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  INITIAL_DEMO_STORE
} from "@/lib/marketing/demo-store";
import { runDemoBot, type DemoBotAction, type DemoBotCard } from "@/lib/marketing/demo-bot-mock";

/* ═══════════════════════════════════════════════════════
   DEMO DATA
   ═══════════════════════════════════════════════════════ */

type DemoAnimal = { name: string; code: string; category: string; phase: string; sex?: string; weight?: number; lot?: string };
type DemoTransaction = { id: number; label: string; date: string; value: number; positive: boolean; category?: string; method?: string };
type DemoStock = { name: string; qty: number; unit: string; min: number; category?: string; supplier?: string };
type DemoProduction = { id: number; animal: string; liters: number; date: string; shift?: string; destination?: string };
type DemoStore = { animals: DemoAnimal[]; transactions: DemoTransaction[]; stock: DemoStock[]; production: DemoProduction[] };

const INITIAL_ANIMALS: DemoAnimal[] = [
  { name: "Mimosa", code: "B-001", category: "Vaca", phase: "Lactação", sex: "femea", weight: 480, lot: "Lote A" },
  { name: "Branquinha", code: "V-403", category: "Vaca", phase: "Pré-parto", sex: "femea", weight: 510, lot: "Lote A" },
  { name: "Imperador", code: "T-007", category: "Touro", phase: "Reprodução", sex: "macho", weight: 720, lot: "Lote B" },
  { name: "Aurora", code: "C-396", category: "Bezerra", phase: "Crescimento", sex: "femea", weight: 85, lot: "Lote C" },
  { name: "Estrela", code: "B-012", category: "Vaca", phase: "Lactação", sex: "femea", weight: 465, lot: "Lote A" },
  { name: "Luna", code: "N-401", category: "Novilha", phase: "Recria", sex: "femea", weight: 280, lot: "Lote C" }
];

const INITIAL_TRANSACTIONS: DemoTransaction[] = [
  { id: 1, label: "Venda de leite", date: "Hoje", value: 1280, positive: true, category: "Venda de leite", method: "Pix" },
  { id: 2, label: "Compra de ração", date: "Ontem", value: 960, positive: false, category: "Alimentação", method: "Boleto" },
  { id: 3, label: "Vacina clostridial", date: "28/07", value: 180, positive: false, category: "Medicamento", method: "Cartão" },
  { id: 4, label: "Venda de bezerro", date: "25/07", value: 3200, positive: true, category: "Venda de animal", method: "Pix" },
  { id: 5, label: "Sal mineral", date: "22/07", value: 240, positive: false, category: "Alimentação", method: "Dinheiro" }
];

const INITIAL_STOCK: DemoStock[] = [
  { name: "Ração bovina", qty: 45, unit: "sacos", min: 10, category: "Ração", supplier: "Agro Sul" },
  { name: "Sal mineral", qty: 12, unit: "pacotes", min: 5, category: "Ração", supplier: "Nutrimais" },
  { name: "Vacina clostridial", qty: 8, unit: "doses", min: 3, category: "Medicamento", supplier: "Vetbrás" },
  { name: "Vermífugo", qty: 15, unit: "doses", min: 5, category: "Medicamento", supplier: "Vetbrás" }
];

const PRODUCTION_DATA = [
  { animal: "Mimosa (B-001)", liters: 28 },
  { animal: "Estrela (B-012)", liters: 31 }
];

const CATEGORIES = ["Todos", "Vaca", "Touro", "Bezerra", "Novilha", "Bezerro"];

/* ═══════════════════════════════════════════════════════
   BOT DEMO — mensagens sugeridas (respondidas pelo bot simulado)
   ═══════════════════════════════════════════════════════ */

type BotExample = { label: string; emoji: string; text: string };

const BOT_EXAMPLES: BotExample[] = [
  { label: "Produção", emoji: "🥛", text: "Mimosa deu 28 litros hoje" },
  { label: "Compra", emoji: "📦", text: "Comprei 10 sacos de ração por 800 reais" },
  { label: "Parto", emoji: "🐄", text: "A Branquinha pariu uma bezerra" },
  { label: "Saldo", emoji: "💰", text: "Qual o saldo do mês?" },
  { label: "Vacina", emoji: "💉", text: "Vacinei a Mimosa e a Estrela" },
  { label: "Consulta", emoji: "📊", text: "Quantos litros produziram hoje?" },
  { label: "Uso", emoji: "📉", text: "Usei 3 sacos de ração" },
  { label: "Venda", emoji: "🧾", text: "Vendi 300 litros de leite por 750" },
  { label: "Pesagem", emoji: "⚖️", text: "Aurora pesou 92 kg" },
  { label: "Despesa", emoji: "🩺", text: "Paguei 350 de veterinário" },
  { label: "Estoque", emoji: "🗂️", text: "Como está o estoque?" },
  { label: "Ficha", emoji: "🔎", text: "Me mostra a ficha da Luna" }
];

/* ═══════════════════════════════════════════════════════
   BOT LANDING DEMO
   ═══════════════════════════════════════════════════════ */

const SUGGESTIONS_PER_PAGE = 4;

type ChatMessage = { id: number; role: "user" | "bot"; text: string; time: string; card?: DemoBotCard; quickReplies?: string[]; saved?: boolean };
type StoreSection = "animals" | "stock" | "production" | "transactions";

const CARD_TONES: Record<DemoBotCard["tone"], { bar: string; title: string }> = {
  green: { bar: "bg-emerald-400", title: "text-emerald-300" },
  blue: { bar: "bg-sky-400", title: "text-sky-300" },
  amber: { bar: "bg-amber-400", title: "text-amber-300" },
  red: { bar: "bg-rose-400", title: "text-rose-300" },
  slate: { bar: "bg-slate-400", title: "text-slate-200" }
};

function nowTime() {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

const WELCOME_TEXT =
  "Olá! 👋 Sou o Rancho Bot da Fazenda Modelo.\n\nMe mande mensagens como você mandaria no WhatsApp: produção, compras, partos, vacinas, financeiro… Eu entendo, peço confirmação e salvo no sistema.\n\nEscolha uma mensagem pronta logo abaixo. 👇";

function BotCard({ card }: { card: DemoBotCard }) {
  const tone = CARD_TONES[card.tone];
  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-white/10 bg-black/20">
      <div className="flex">
        <span className={`w-1 shrink-0 ${tone.bar}`} />
        <div className="min-w-0 flex-1 px-3 py-2">
          <p className={`text-[11px] font-semibold uppercase tracking-wide ${tone.title}`}>{card.title}</p>
          <dl className="mt-1.5 space-y-1">
            {card.rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 text-[12px]">
                <dt className="shrink-0 text-slate-400">{label}</dt>
                <dd className="text-right font-medium tabular-nums text-slate-100">{value}</dd>
              </div>
            ))}
          </dl>
          {card.footer ? <p className="mt-2 border-t border-white/10 pt-1.5 text-[11px] text-slate-400">{card.footer}</p> : null}
        </div>
      </div>
    </div>
  );
}

function DatabasePanel({ expanded, onToggle, store, flash }: { expanded: boolean; onToggle: () => void; store: DemoStore; flash: StoreSection[] }) {
  const sectionClass = (key: StoreSection) =>
    `-mx-2 rounded-lg px-2 py-1.5 transition-colors duration-700 ${flash.includes(key) ? "bg-emerald-400/15 ring-1 ring-emerald-400/40" : ""}`;
  const balance = store.transactions.reduce((sum, item) => sum + (item.positive ? item.value : -item.value), 0);
  const today = store.production.filter((p) => p.date === "Hoje" || p.date === "Agora");
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04]">
      <button type="button" onClick={onToggle} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-slate-300 lg:cursor-default">
        <span className="flex items-center gap-2">
          <Database className="h-3.5 w-3.5 text-emerald-400" /> Dados da fazenda demonstrativa
          {flash.length ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> : null}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 transition lg:hidden ${expanded ? "rotate-180" : ""}`} />
      </button>
      <div className={`overflow-hidden transition-all duration-300 ${expanded ? "max-h-[640px]" : "max-h-0 lg:max-h-[640px]"}`}>
        <div className="space-y-1.5 border-t border-white/10 px-4 py-3 text-[11px]">
          <div className={sectionClass("animals")}>
            <p className="mb-1 font-semibold text-emerald-300">Animais ({store.animals.length})</p>
            <div className="space-y-0.5 text-slate-400">
              {store.animals.slice(0, 7).map((a) => (
                <p key={a.code}><span className="text-slate-200">{a.name}</span> ({a.code}) · {a.phase}{a.weight ? ` · ${a.weight} kg` : ""}</p>
              ))}
              {store.animals.length > 7 ? <p className="text-slate-500">+ {store.animals.length - 7} animais</p> : null}
            </div>
          </div>
          <div className={sectionClass("stock")}>
            <p className="mb-1 font-semibold text-emerald-300">Estoque</p>
            <div className="space-y-0.5 text-slate-400">
              {store.stock.map((s) => (
                <p key={s.name} className="flex justify-between gap-2">
                  <span className="text-slate-200">{s.name}</span>
                  <span className={`tabular-nums ${s.qty <= s.min ? "text-amber-300" : ""}`}>{s.qty} {s.unit}</span>
                </p>
              ))}
            </div>
          </div>
          <div className={sectionClass("production")}>
            <p className="mb-1 font-semibold text-emerald-300">Produção de hoje</p>
            <p className="text-slate-400">
              {today.slice(0, 4).map((item) => `${item.animal.replace(/ \(.*\)/, "")} ${item.liters}L`).join(" · ")}
              {" · "}<span className="text-slate-200">Total {today.reduce((sum, item) => sum + item.liters, 0).toLocaleString("pt-BR")}L</span>
            </p>
          </div>
          <div className={sectionClass("transactions")}>
            <p className="mb-1 font-semibold text-emerald-300">Financeiro</p>
            <p className="text-slate-400">
              Saldo: <span className={balance >= 0 ? "text-slate-200" : "text-rose-300"}>R$ {balance.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              {" · "}{store.transactions.length} lançamentos
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

type BotLandingDemoProps = { store: DemoStore; onStoreChange: (store: DemoStore) => void };

export function BotLandingDemo({ store, onStoreChange }: BotLandingDemoProps) {
  const idRef = useRef(1);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [{ id: 0, role: "bot", text: WELCOME_TEXT, time: "" }]);
  const [suggestionPage, setSuggestionPage] = useState(0);
  const [dismissedReplies, setDismissedReplies] = useState<number | null>(null);
  const [typing, setTyping] = useState(false);
  const [dbExpanded, setDbExpanded] = useState(false);
  const [pending, setPending] = useState<DemoBotAction | null>(null);
  const [flash, setFlash] = useState<StoreSection[]>([]);
  const [activity, setActivity] = useState<string[]>([]);
  const [usedExamples, setUsedExamples] = useState<string[]>([]);
  const storeRef = useRef(store);
  const pendingRef = useRef(pending);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  storeRef.current = store;
  pendingRef.current = pending;

  useEffect(() => {
    setMessages((prev) => prev.map((m) => (m.id === 0 && !m.time ? { ...m, time: nowTime() } : m)));
    const pendingTimers = timers.current;
    return () => pendingTimers.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const suggestions = useMemo(() => {
    const fresh = BOT_EXAMPLES.filter((ex) => !usedExamples.includes(ex.text));
    const pool = fresh.length >= SUGGESTIONS_PER_PAGE ? fresh : BOT_EXAMPLES;
    const start = (suggestionPage * SUGGESTIONS_PER_PAGE) % pool.length;
    return Array.from({ length: Math.min(SUGGESTIONS_PER_PAGE, pool.length) }, (_, i) => pool[(start + i) % pool.length]);
  }, [usedExamples, suggestionPage]);

  const lastMessage = messages[messages.length - 1];
  const quickReplies =
    !typing && lastMessage?.role === "bot" && dismissedReplies !== lastMessage.id ? lastMessage.quickReplies ?? [] : [];
  const awaitingConfirm = Boolean(pending) && quickReplies.length > 0;

  function later(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function send(raw: string) {
    const text = raw.trim().slice(0, 300);
    if (!text || typing) return;
    setMessages((prev) => [...prev, { id: idRef.current++, role: "user", text, time: nowTime() }]);
    setTyping(true);

    const reply = runDemoBot(text, storeRef.current, pendingRef.current);
    const delay = Math.min(1500, 650 + reply.text.length * 4 + (reply.card ? 250 : 0));

    later(() => {
      setPending(reply.pending);
      if (reply.store) onStoreChange(reply.store);
      if (reply.changed?.length) {
        setFlash(reply.changed);
        later(() => setFlash([]), 2200);
      }
      if (reply.activity) setActivity((prev) => [reply.activity!, ...prev].slice(0, 4));
      setMessages((prev) => [
        ...prev,
        { id: idRef.current++, role: "bot", text: reply.text, time: nowTime(), card: reply.card, quickReplies: reply.quickReplies, saved: Boolean(reply.store) }
      ]);
      setTyping(false);
    }, delay);
  }

  function sendSuggested(example: BotExample) {
    setUsedExamples((prev) => (prev.length >= BOT_EXAMPLES.length - SUGGESTIONS_PER_PAGE ? [] : [...prev, example.text]));
    setSuggestionPage(0);
    send(example.text);
  }

  function reset() {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setTyping(false);
    setMessages([{ id: idRef.current++, role: "bot", text: "Demonstração reiniciada! 🔄 A fazenda voltou aos dados originais. Escolha uma mensagem abaixo.", time: nowTime() }]);
    setSuggestionPage(0);
    setDismissedReplies(null);
    setPending(null);
    setFlash([]);
    setActivity([]);
    setUsedExamples([]);
    onStoreChange(JSON.parse(JSON.stringify(INITIAL_DEMO_STORE)) as DemoStore);
  }

  return (
    <section className="bg-[#0f1a14] px-4 py-14 text-white sm:px-8 sm:py-20" data-marketing-section="demo-bot" data-section-label="Demo do bot">
      <div className="mx-auto max-w-6xl">
        <div className="reveal-on-scroll mx-auto mb-8 max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-300">
            <Bot className="h-3.5 w-3.5" /> Teste o bot
          </span>
          <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">
            Envie uma mensagem e veja o que o bot faria.
          </h2>
          <p className="mt-3 text-base text-slate-300">
            Toque numa mensagem pronta e acompanhe o bot registrando tudo. Teste quantas vezes quiser: dados fictícios, sem cadastro.
          </p>
        </div>

        <div className="reveal-on-scroll grid gap-4 lg:grid-cols-[0.38fr_0.62fr] lg:items-start">
          {/* Database panel + activity */}
          <div className="order-2 space-y-3 lg:order-1">
            <DatabasePanel expanded={dbExpanded} onToggle={() => setDbExpanded(!dbExpanded)} store={store} flash={flash} />
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <p className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" /> O que o bot já salvou
              </p>
              {activity.length ? (
                <ul className="mt-2.5 space-y-1.5">
                  {activity.map((item, i) => (
                    <li key={`${item}-${i}`} className="animate-fade-in flex items-center gap-2 text-[12px] text-slate-300">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300"><Check className="h-2.5 w-2.5" /></span>
                      <span className="truncate">{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-[12px] leading-relaxed text-slate-500">
                  Confirme uma ação no chat e ela aparece aqui, nos dados acima e no sistema logo abaixo.
                </p>
              )}
            </div>
          </div>

          {/* Chat */}
          <div className="order-1 overflow-hidden rounded-2xl border border-white/10 bg-[#111b17] shadow-2xl shadow-black/40 lg:order-2">
            {/* Chat header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#1b2822] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Bot className="h-4 w-4" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#1b2822] bg-emerald-400" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Rancho Bot</p>
                  <p className="text-[11px] text-emerald-300">{typing ? "digitando…" : "online · Fazenda Modelo"}</p>
                </div>
              </div>
              <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-400 transition hover:bg-white/10 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex h-[380px] flex-col gap-2 overflow-y-auto px-3 py-4 sm:h-[420px] sm:px-4 [scrollbar-width:thin]"
              style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
              aria-live="polite"
            >
              {messages.map((msg) => (
                <div key={msg.id} className={`animate-fade-in flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`relative max-w-[86%] rounded-2xl px-3 pb-1.5 pt-2 text-[13px] leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "rounded-br-sm bg-emerald-700 text-white"
                      : "rounded-bl-sm bg-[#22302a] text-slate-100"
                  }`}>
                    <p className="whitespace-pre-line">{msg.text}</p>
                    {msg.card ? <BotCard card={msg.card} /> : null}
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-white/50">
                      {msg.saved ? <span className="mr-auto rounded bg-emerald-400/15 px-1.5 py-0.5 font-semibold text-emerald-300">Salvo no sistema</span> : null}
                      <span>{msg.time}</span>
                      {msg.role === "user" ? <CheckCheck className="h-3 w-3 text-sky-300" /> : null}
                    </div>
                  </div>
                </div>
              ))}

              {typing ? (
                <div className="animate-fade-in flex justify-start">
                  <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm bg-[#22302a] px-4 py-3">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                </div>
              ) : null}

            </div>

            {/* Mensagens prontas (única forma de conversar na demo) */}
            <div className="border-t border-white/10 bg-[#16221d] p-3 sm:p-4">
              {quickReplies.length ? (
                <div key={`qr-${lastMessage.id}`} className="animate-fade-in">
                  <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                    <MessageSquareReply className="h-3.5 w-3.5 text-emerald-400" />
                    {awaitingConfirm ? "O bot está esperando sua resposta" : "Responda ao bot"}
                  </p>
                  <div className={`grid gap-2 ${quickReplies.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
                    {quickReplies.map((qr, i) => {
                      const isConfirm = /confirmar/i.test(qr);
                      const isFix = /corrigir/i.test(qr);
                      const primary = i === 0;
                      return (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => send(qr)}
                          className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-[13px] font-semibold transition active:scale-[0.98] ${
                            primary
                              ? "bg-emerald-500 text-white shadow-lg shadow-emerald-950/50 hover:bg-emerald-400"
                              : "border border-white/10 bg-white/[0.04] text-slate-200 hover:border-white/20 hover:bg-white/[0.08]"
                          }`}
                        >
                          {isConfirm ? <Check className="h-4 w-4" /> : isFix ? <Pencil className="h-3.5 w-3.5" /> : null}
                          {isConfirm ? "Confirmar" : isFix ? "Corrigir" : qr}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedReplies(lastMessage.id)}
                    className="mx-auto mt-2.5 block text-[11px] text-slate-500 transition hover:text-slate-300"
                  >
                    Escolher outra mensagem
                  </button>
                </div>
              ) : (
                <div className="animate-fade-in">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-slate-400">Toque numa mensagem para enviar</p>
                    <button
                      type="button"
                      onClick={() => setSuggestionPage((p) => p + 1)}
                      disabled={typing}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-400/10 disabled:opacity-40"
                    >
                      <Shuffle className="h-3 w-3" /> Outras
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {suggestions.map((ex) => (
                      <button
                        key={ex.text}
                        type="button"
                        onClick={() => sendSuggested(ex)}
                        disabled={typing}
                        className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-left transition hover:border-emerald-400/30 hover:bg-emerald-400/[0.06] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-base transition group-hover:bg-emerald-400/15">
                          {ex.emoji}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 group-hover:text-emerald-300/80">{ex.label}</span>
                          <span className="mt-0.5 block text-[13px] leading-snug text-slate-100">{ex.text}</span>
                        </span>
                        <Send className="h-3.5 w-3.5 shrink-0 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-emerald-300" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="mt-3 text-center text-[10px] text-slate-600">
                Simulação com dados fictícios · No sistema real, você escreve livremente pelo WhatsApp
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════
   INTERACTIVE PRODUCT SHOWCASE
   ═══════════════════════════════════════════════════════ */

type ShowcaseTab = "dashboard" | "rebanho" | "producao" | "financeiro" | "estoque";

const TABS: { key: ShowcaseTab; label: string; icon: typeof Home }[] = [
  { key: "dashboard", label: "Dashboard", icon: Home },
  { key: "rebanho", label: "Rebanho", icon: PawPrint },
  { key: "producao", label: "Produção", icon: Droplets },
  { key: "financeiro", label: "Financeiro", icon: Wallet },
  { key: "estoque", label: "Estoque", icon: PackageOpen }
];

function Sidebar({ active, onNavigate }: { active: ShowcaseTab; onNavigate: (tab: ShowcaseTab) => void }) {
  return (
    <aside className="hidden w-48 shrink-0 flex-col border-r border-[#1e2620] bg-[#141C17] sm:flex">
      {/* Logo */}
      <div className="flex items-center gap-2 px-3 pb-4 pt-4">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#16803C] text-white"><PawPrint className="h-3.5 w-3.5" /></span>
        <div>
          <p className="text-[12px] font-semibold text-[#E8EDE9]">Rancho</p>
          <p className="text-[9px] text-[#A3B0A7]">Gestão agropecuária</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-2">
        <p className="px-2 pb-1 pt-3 text-[9px] font-semibold uppercase tracking-wider text-[#A3B0A7]/50">Principal</p>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onNavigate(tab.key)}
              className={`relative flex w-full items-center gap-2 rounded-[5px] px-2 py-[7px] text-[12px] font-medium transition ${
                isActive
                  ? "bg-[#16803C]/[0.15] text-emerald-300"
                  : "text-[#A3B0A7] hover:bg-white/[0.06] hover:text-[#D0D7D2]"
              }`}
            >
              {isActive ? <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r bg-[#16803C]" /> : null}
              <Icon className={`h-3.5 w-3.5 ${isActive ? "opacity-100" : "opacity-70"}`} />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* User */}
      <div className="flex items-center gap-2 border-t border-[#1e2620] px-3 py-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#16803C]/30 text-[10px] font-semibold text-emerald-300">A</span>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-medium text-[#D0D7D2]">Administrador</p>
          <p className="truncate text-[9px] text-[#A3B0A7]">Fazenda Modelo</p>
        </div>
      </div>
    </aside>
  );
}

function ShowcaseHeader({ tab }: { tab: ShowcaseTab }) {
  const labels: Record<ShowcaseTab, [string, string]> = {
    dashboard: ["Principal", "Dashboard"],
    rebanho: ["Rebanho", "Animais"],
    producao: ["Produção", "Registros de leite"],
    financeiro: ["Financeiro", "Transações"],
    estoque: ["Estoque", "Visão do estoque"]
  };
  const [group, page] = labels[tab];
  return (
    <div className="flex h-[42px] items-center justify-between border-b border-[#E2E4EA] bg-white px-3 sm:px-4">
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="text-[#9CA3AF]">{group}</span>
        <ChevronRight className="h-3 w-3 text-[#9CA3AF]" />
        <span className="font-semibold text-[#111318]">{page}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="hidden rounded-md border border-[#E2E4EA] px-2 py-1 text-[10px] text-[#9CA3AF] sm:inline-flex"><Search className="mr-1 inline h-3 w-3" /> Buscar</span>
        <span className="h-6 w-6 rounded-md border border-[#E2E4EA] bg-white" />
      </div>
    </div>
  );
}

function MetricCard({ label, value, badge, tone = "green" }: { label: string; value: string; badge: string; tone?: "green" | "blue" | "amber" | "red" }) {
  const colors = { green: "bg-emerald-50 text-emerald-700", blue: "bg-blue-50 text-blue-700", amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-700" };
  return (
    <div className="rounded-lg border border-[#E2E4EA] bg-white p-3">
      <p className="text-[10px] font-medium text-[#9CA3AF]">{label}</p>
      <p className="mt-1.5 text-base font-bold tabular-nums text-[#111318] sm:text-lg">{value}</p>
      <span className={`mt-1.5 inline-flex rounded px-1.5 py-0.5 text-[9px] font-semibold ${colors[tone]}`}>{badge}</span>
    </div>
  );
}

/* ── Dashboard ── */

function StatCard({ icon: Icon, label, value, color, suffix }: { icon: typeof PawPrint; label: string; value: string; color: "green" | "blue" | "red" | "slate"; suffix?: string }) {
  const colors = { green: "text-emerald-600", blue: "text-blue-600", red: "text-red-600", slate: "text-slate-600" };
  return (
    <div className="rounded-lg border border-[#E2E4EA] bg-white p-3">
      <Icon className={`h-4 w-4 ${colors[color]}`} />
      <p className="mt-2 text-[10px] font-medium text-[#9CA3AF]">{label}</p>
      <p className="mt-0.5 text-base font-bold tabular-nums text-[#111318] sm:text-lg">{value}{suffix ? <span className="text-[11px] font-normal text-[#9CA3AF]"> {suffix}</span> : null}</p>
    </div>
  );
}

function DashboardView({ animalCount, totalIncome, totalExpense, stock, production }: { animalCount: number; totalIncome: number; totalExpense: number; stock: DemoStock[]; production: DemoProduction[] }) {
  const balance = totalIncome - totalExpense;
  const totalProduction = production.reduce((sum, item) => sum + item.liters, 0);
  const criticalStock = stock.filter((s) => s.qty <= s.min * 1.5);
  function fmt(v: number) { return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`; }

  const animalRanking = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of production) map[p.animal] = (map[p.animal] || 0) + p.liters;
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [production]);
  const maxLiters = animalRanking.length ? Math.max(...animalRanking.map(([, v]) => v)) : 1;

  return (
    <div className="space-y-3 p-3 sm:p-4">
      {/* Summary strip */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E2E4EA] bg-white px-4 py-3 text-[11px]">
        <div className="min-w-0">
          <p className="text-[9px] text-[#9CA3AF]">Resultado do mês</p>
          <p className={`font-bold tabular-nums ${balance >= 0 ? "text-emerald-700" : "text-red-600"}`}>{fmt(balance)}</p>
        </div>
        <span className="hidden h-6 w-px bg-[#E2E4EA] sm:block" />
        <div className="min-w-0">
          <p className="text-[9px] text-[#9CA3AF]">Entradas</p>
          <p className="font-bold tabular-nums text-[#111318]">{fmt(totalIncome)}</p>
        </div>
        <span className="hidden h-6 w-px bg-[#E2E4EA] sm:block" />
        <div className="min-w-0">
          <p className="text-[9px] text-[#9CA3AF]">Saídas</p>
          <p className="font-bold tabular-nums text-[#111318]">{fmt(totalExpense)}</p>
        </div>
        <span className="hidden h-6 w-px bg-[#E2E4EA] sm:block" />
        <div className="min-w-0">
          <p className="text-[9px] text-[#9CA3AF]">Produção hoje</p>
          <p className="font-bold tabular-nums text-[#111318]">{totalProduction} L</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatCard icon={PawPrint} label="Animais ativos" value={String(animalCount)} color="green" />
        <StatCard icon={Droplets} label="Produção diária" value={String(totalProduction)} color="blue" suffix="L" />
        <StatCard icon={PackageOpen} label="Estoque crítico" value={String(criticalStock.length)} color={criticalStock.length ? "red" : "green"} />
        <StatCard icon={Users} label="Funcionários" value="3" color="slate" />
      </div>

      {/* Charts */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-[#E2E4EA] bg-white p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-[#111318]">Produção por dia</p>
            <Droplets className="h-3.5 w-3.5 text-blue-500" />
          </div>
          <div className="mt-4 flex h-20 items-end gap-1.5">
            {[42, 58, 49, 68, 57, 78, 59].map((h, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t bg-emerald-400 transition-all duration-500" style={{ height: `${h}%` }} />
                <span className="text-[8px] text-[#9CA3AF]">{["S", "T", "Q", "Q", "S", "S", "D"][i]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E4EA] bg-white p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-[#111318]">Top produção por animal</p>
            <BarChart3 className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="mt-3 space-y-2">
            {animalRanking.map(([name, liters]) => (
              <div key={name} className="flex items-center gap-2">
                <span className="w-24 truncate text-[9px] text-[#5F6577]">{name}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-[#F3F4F6]">
                  <div className="h-full rounded-full bg-emerald-400" style={{ width: `${(liters / maxLiters) * 100}%` }} />
                </div>
                <span className="w-8 text-right text-[9px] font-bold tabular-nums text-[#111318]">{liters}L</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Stock alerts */}
      {criticalStock.length > 0 ? (
        <div className="rounded-lg border border-[#E2E4EA] bg-white p-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            <p className="text-[11px] font-bold text-[#111318]">Estoque crítico</p>
          </div>
          <div className="mt-2 space-y-1.5">
            {criticalStock.map((item) => {
              const pct = item.min > 0 ? item.qty / item.min : 1;
              return (
                <div key={item.name} className="flex items-center gap-2 text-[10px]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${pct <= 0.5 ? "bg-red-500" : "bg-amber-500"}`} />
                  <span className="flex-1 text-[#5F6577]">{item.name}</span>
                  <span className="font-bold tabular-nums text-[#111318]">{item.qty} / {item.min} {item.unit}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ── Rebanho ── */

const PHASE_COLORS: Record<string, string> = {
  "Lactação": "bg-blue-100 text-blue-800",
  "Gestante": "bg-purple-100 text-purple-800",
  "Pré-parto": "bg-purple-100 text-purple-800",
  "Vazia": "bg-amber-100 text-amber-800",
  "Seca": "bg-gray-100 text-gray-700",
  "Reprodução": "bg-blue-100 text-blue-800",
  "Crescimento": "bg-emerald-100 text-emerald-800",
  "Recria": "bg-emerald-100 text-emerald-800",
  "Engorda": "bg-amber-100 text-amber-800"
};

function RebanhoView({ animals, onAdd, onRemove }: { animals: DemoAnimal[]; onAdd: (a: DemoAnimal) => void; onRemove: (code: string) => void }) {
  const [filter, setFilter] = useState("Todos");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", category: "Vaca", sex: "femea" });
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let list = filter === "Todos" ? animals : animals.filter((a) => a.category === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q));
    }
    return list;
  }, [animals, filter, search]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { Todos: animals.length };
    for (const a of animals) map[a.category] = (map[a.category] || 0) + 1;
    return map;
  }, [animals]);

  function handleAdd() {
    if (!form.name.trim() || !form.code.trim()) return;
    onAdd({ name: form.name.trim(), code: form.code.trim(), category: form.category, phase: "Crescimento", sex: form.sex, weight: 0, lot: "Sem lote" });
    setJustAdded(form.code.trim());
    setForm({ name: "", code: "", category: "Vaca", sex: "femea" });
    setAdding(false);
    setTimeout(() => setJustAdded(null), 2000);
  }

  return (
    <div className="p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#111318]">Gestão de Rebanho</h2>
          <p className="mt-0.5 text-[10px] text-[#9CA3AF]">Animais, lotes, fases e ficha individual.</p>
        </div>
        <button type="button" onClick={() => setAdding(!adding)} className="inline-flex items-center gap-1 rounded-md bg-[#16803C] px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-emerald-600">
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancelar" : "Adicionar"}
        </button>
      </div>

      {/* Stat cards */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <StatCard icon={PawPrint} label="Animais" value={String(animals.length)} color="green" />
        <StatCard icon={PawPrint} label="Ativos" value={String(animals.length)} color="green" />
        <StatCard icon={Scale} label="Peso médio" value={animals.length ? `${Math.round(animals.reduce((s, a) => s + (a.weight || 0), 0) / animals.length)}` : "0"} color="blue" suffix="kg" />
      </div>

      {/* Add form */}
      {adding ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-[10px] font-semibold text-emerald-800">Novo animal</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nome" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Brinco (ex: B-050)" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              {CATEGORIES.slice(1).map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              <option value="femea">Fêmea</option><option value="macho">Macho</option>
            </select>
            <button type="button" onClick={handleAdd} disabled={!form.name.trim() || !form.code.trim()} className="rounded-md bg-[#16803C] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">Salvar</button>
          </div>
        </div>
      ) : null}

      {/* Search + filter bar */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-[#9CA3AF]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar animal..." className="w-full rounded-md border border-[#E2E4EA] bg-white py-1.5 pl-7 pr-2 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
        </div>
        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {CATEGORIES.filter((c) => c === "Todos" || (counts[c] || 0) > 0).map((cat) => (
            <button key={cat} type="button" onClick={() => setFilter(cat)} className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${filter === cat ? "bg-emerald-100 text-emerald-800" : "bg-[#F3F4F6] text-[#9CA3AF] hover:text-[#5F6577]"}`}>
              {cat} {counts[cat] ? `· ${counts[cat]}` : ""}
            </button>
          ))}
        </div>
      </div>

      {/* Card grid */}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="col-span-2 rounded-lg border border-dashed border-[#E2E4EA] px-3 py-6 text-center text-[11px] text-[#9CA3AF]">Nenhum animal encontrado.</div>
        ) : filtered.map((animal) => {
          const sexColor = animal.sex === "macho" ? "bg-blue-500" : animal.sex === "femea" ? "bg-pink-400" : "bg-gray-400";
          const phaseClass = PHASE_COLORS[animal.phase] || "bg-gray-100 text-gray-700";
          return (
            <div key={animal.code} className={`relative flex overflow-hidden rounded-lg border bg-white transition-colors ${justAdded === animal.code ? "border-emerald-300 bg-emerald-50" : "border-[#E2E4EA]"}`}>
              <div className={`w-1 shrink-0 ${sexColor}`} />
              <div className="flex flex-1 items-start justify-between gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[12px] font-bold text-[#111318]">{animal.name || animal.code}</p>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] font-semibold ${phaseClass}`}>{animal.phase}</span>
                  </div>
                  <p className="mt-0.5 text-[9px] text-[#9CA3AF]">{animal.code} · {animal.category}</p>
                  <div className="mt-1.5 flex flex-wrap gap-2 text-[9px] text-[#5F6577]">
                    <span>{animal.lot}</span>
                    <span className={`rounded px-1 py-0.5 text-[8px] font-semibold ${animal.sex === "macho" ? "bg-blue-50 text-blue-700" : "bg-pink-50 text-pink-700"}`}>
                      {animal.sex === "macho" ? "Macho" : "Fêmea"}
                    </span>
                    {(animal.weight || 0) > 0 ? <span>{animal.weight} kg</span> : null}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" className="rounded p-1 text-[#9CA3AF] transition hover:bg-[#F3F4F6] hover:text-[#111318]" aria-label="Editar"><Pencil className="h-3 w-3" /></button>
                  <button type="button" onClick={() => onRemove(animal.code)} className="rounded p-1 text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-500" aria-label="Remover"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Financeiro ── */

function FinanceiroView({ transactions, onAdd, onRemove }: { transactions: DemoTransaction[]; onAdd: (t: DemoTransaction) => void; onRemove: (id: number) => void }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ label: "", value: "", positive: true, category: "Venda de leite" });

  const income = transactions.filter((t) => t.positive).reduce((sum, t) => sum + t.value, 0);
  const expense = transactions.filter((t) => !t.positive).reduce((sum, t) => sum + t.value, 0);

  function handleAdd() {
    const value = parseFloat(form.value.replace(",", "."));
    if (!form.label.trim() || isNaN(value) || value <= 0) return;
    onAdd({ id: Date.now(), label: form.label.trim(), date: "Agora", value, positive: form.positive, category: form.category, method: "Pix" });
    setForm({ label: "", value: "", positive: true, category: "Venda de leite" });
    setAdding(false);
  }

  function fmt(v: number) { return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`; }

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#111318]">Financeiro</h2>
          <p className="mt-0.5 text-[10px] text-[#9CA3AF]">Entradas, saídas, categorias e fluxo de caixa da fazenda.</p>
        </div>
        <button type="button" onClick={() => setAdding(!adding)} className="inline-flex items-center gap-1 rounded-md bg-[#16803C] px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-emerald-600">
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancelar" : "Nova transação"}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2">
        <StatCard icon={TrendingUp} label="Entradas" value={fmt(income)} color="green" />
        <StatCard icon={Wallet} label="Saídas" value={fmt(expense)} color="red" />
      </div>

      {/* Add form */}
      {adding ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-[10px] font-semibold text-emerald-800">Nova transação</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="flex gap-1">
              <button type="button" onClick={() => setForm({ ...form, positive: true })} className={`flex-1 rounded-md px-2 py-1.5 text-[10px] font-semibold transition ${form.positive ? "bg-emerald-600 text-white" : "border border-emerald-200 bg-white text-[#5F6577]"}`}>Entrada</button>
              <button type="button" onClick={() => setForm({ ...form, positive: false })} className={`flex-1 rounded-md px-2 py-1.5 text-[10px] font-semibold transition ${!form.positive ? "bg-red-500 text-white" : "border border-emerald-200 bg-white text-[#5F6577]"}`}>Saída</button>
            </div>
            <input value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="Valor" type="text" inputMode="decimal" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Categoria" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Descrição" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <button type="button" onClick={handleAdd} disabled={!form.label.trim() || !form.value.trim()} className="rounded-md bg-[#16803C] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">Salvar</button>
          </div>
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E4EA] bg-white">
        <div className="hidden grid-cols-[auto_0.6fr_0.8fr_0.9fr_0.6fr_auto] items-center gap-2 bg-[#F3F4F6] px-3 py-2 text-[9px] font-bold uppercase tracking-wide text-[#9CA3AF] sm:grid">
          <span>Tipo</span><span>Data</span><span>Valor</span><span>Categoria</span><span>Pagamento</span><span />
        </div>
        {transactions.map((t) => (
          <div key={t.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-t border-[#E2E4EA] px-3 py-2.5 text-[10px] sm:grid-cols-[auto_0.6fr_0.8fr_0.9fr_0.6fr_auto]">
            <span className={`hidden rounded px-1.5 py-0.5 text-[8px] font-bold sm:inline-flex ${t.positive ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
              {t.positive ? "Entrada" : "Saída"}
            </span>
            <span className="hidden text-[#9CA3AF] sm:inline">{t.date}</span>
            <div className="min-w-0 sm:hidden">
              <p className="truncate font-semibold text-[#111318]">{t.label}</p>
              <p className="text-[9px] text-[#9CA3AF]">{t.date} · {t.category}</p>
            </div>
            <span className={`font-bold tabular-nums ${t.positive ? "text-emerald-700" : "text-[#111318]"}`}>
              {t.positive ? "+" : "-"}R$ {t.value.toLocaleString("pt-BR")}
            </span>
            <span className="hidden truncate text-[#5F6577] sm:inline">{t.category}</span>
            <span className="hidden text-[#9CA3AF] sm:inline">{t.method}</span>
            <div className="flex gap-1">
              <button type="button" className="rounded p-1 text-[#9CA3AF] transition hover:bg-[#F3F4F6]" aria-label="Editar"><Pencil className="h-3 w-3" /></button>
              <button type="button" onClick={() => onRemove(t.id)} className="rounded p-1 text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-500" aria-label="Remover"><Trash2 className="h-3 w-3" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Produção ── */

function ProductionView({ production, onAdd }: { production: DemoProduction[]; onAdd: (item: DemoProduction) => void }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ animal: "", liters: "", shift: "manhã", destination: "tanque" });
  const total = production.reduce((sum, item) => sum + item.liters, 0);
  const avg = production.length ? (total / production.length).toFixed(1) : "0";

  function handleAdd() {
    const liters = Number(form.liters.replace(",", "."));
    if (!form.animal.trim() || !Number.isFinite(liters) || liters <= 0) return;
    onAdd({ id: Date.now(), animal: form.animal.trim(), liters, date: "Agora", shift: form.shift, destination: form.destination });
    setForm({ animal: "", liters: "", shift: "manhã", destination: "tanque" });
    setAdding(false);
  }

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#111318]">Produção Leiteira</h2>
          <p className="mt-0.5 text-[10px] text-[#9CA3AF]">Ordenhas por animal, turnos, destino do leite e origem do registro.</p>
        </div>
        <button type="button" onClick={() => setAdding(!adding)} className="inline-flex items-center gap-1 rounded-md bg-[#16803C] px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-emerald-600">
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancelar" : "Registrar"}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard icon={BarChart3} label="Registros" value={String(production.length)} color="green" />
        <StatCard icon={Droplets} label="Total" value={String(total)} color="blue" suffix="L" />
        <StatCard icon={Droplets} label="Média" value={avg} color="blue" suffix="L" />
      </div>

      {/* Add form */}
      {adding ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-[10px] font-semibold text-emerald-800">Novo registro</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <input value={form.animal} onChange={(e) => setForm({ ...form, animal: e.target.value })} placeholder="Animal ou brinco" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <input value={form.liters} onChange={(e) => setForm({ ...form, liters: e.target.value })} placeholder="Litros" inputMode="decimal" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              <option value="manhã">Manhã</option><option value="tarde">Tarde</option><option value="noite">Noite</option>
            </select>
            <select value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              <option value="tanque">Tanque</option><option value="venda">Venda</option><option value="consumo">Consumo</option><option value="descarte">Descarte</option>
            </select>
            <button type="button" onClick={handleAdd} disabled={!form.animal.trim() || !form.liters.trim()} className="rounded-md bg-[#16803C] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">Salvar</button>
          </div>
        </div>
      ) : null}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#E2E4EA] bg-white">
        <div className="hidden grid-cols-[1fr_0.5fr_0.5fr_0.6fr_0.5fr] items-center gap-2 bg-[#F3F4F6] px-3 py-2 text-[9px] font-bold uppercase tracking-wide text-[#9CA3AF] sm:grid">
          <span>Animal</span><span>Litros</span><span>Turno</span><span>Data</span><span>Destino</span>
        </div>
        {production.map((item) => (
          <div key={item.id} className="grid grid-cols-[1fr_auto] items-center gap-2 border-t border-[#E2E4EA] px-3 py-2.5 text-[10px] sm:grid-cols-[1fr_0.5fr_0.5fr_0.6fr_0.5fr]">
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#111318]">{item.animal}</p>
              <p className="text-[9px] text-[#9CA3AF] sm:hidden">{item.date} · {item.shift} · {item.destination}</p>
            </div>
            <span className="font-bold tabular-nums text-blue-700">{item.liters.toLocaleString("pt-BR")} L</span>
            <span className="hidden capitalize text-[#5F6577] sm:inline">{item.shift}</span>
            <span className="hidden text-[#9CA3AF] sm:inline">{item.date}</span>
            <span className="hidden capitalize text-[#5F6577] sm:inline">{item.destination}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Estoque ── */

function EstoqueView({ stock, onAdd, onUpdateQty }: { stock: DemoStock[]; onAdd: (item: DemoStock) => void; onUpdateQty: (name: string, delta: number) => void }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: "", qty: "", unit: "sacos", category: "Ração" });
  const criticalCount = stock.filter((s) => s.qty <= s.min * 1.5).length;
  const estimatedValue = stock.reduce((sum, s) => sum + s.qty * 25, 0);

  function handleAdd() {
    const qty = parseInt(form.qty, 10);
    if (!form.name.trim() || isNaN(qty) || qty <= 0) return;
    onAdd({ name: form.name.trim(), qty, unit: form.unit, min: Math.floor(qty * 0.2), category: form.category, supplier: "" });
    setForm({ name: "", qty: "", unit: "sacos", category: "Ração" });
    setAdding(false);
  }

  return (
    <div className="space-y-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#111318]">Gestão de Estoque</h2>
          <p className="mt-0.5 text-[10px] text-[#9CA3AF]">Entradas, baixas e saldo de insumos da fazenda.</p>
        </div>
        <button type="button" onClick={() => setAdding(!adding)} className="inline-flex items-center gap-1 rounded-md bg-[#16803C] px-2.5 py-1.5 text-[10px] font-semibold text-white transition hover:bg-emerald-600">
          {adding ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
          {adding ? "Cancelar" : "Novo item"}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard icon={PackageOpen} label="Itens cadastrados" value={String(stock.length)} color="green" />
        <StatCard icon={AlertTriangle} label="Estoque crítico" value={String(criticalCount)} color={criticalCount ? "red" : "green"} />
        <StatCard icon={Scale} label="Valor estimado" value={`R$ ${estimatedValue.toLocaleString("pt-BR")}`} color="blue" />
      </div>

      {/* Add form */}
      {adding ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
          <p className="mb-2 text-[10px] font-semibold text-emerald-800">Novo item de estoque</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Produto/insumo" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              <option>Ração</option><option>Medicamento</option><option>Insumo</option><option>Equipamento</option>
            </select>
            <input value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} placeholder="Quantidade" type="text" inputMode="numeric" className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none focus:border-[#16803C]" />
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] text-[#111318] outline-none">
              <option>sacos</option><option>pacotes</option><option>doses</option><option>litros</option><option>kg</option>
            </select>
            <button type="button" onClick={handleAdd} disabled={!form.name.trim() || !form.qty.trim()} className="rounded-md bg-[#16803C] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50">Salvar</button>
          </div>
        </div>
      ) : null}

      {/* Stock cards */}
      <div className="grid gap-2 sm:grid-cols-2">
        {stock.map((item) => {
          const low = item.qty <= item.min * 1.5;
          return (
            <div key={item.name} className={`rounded-lg border p-3 ${low ? "border-amber-200 bg-amber-50" : "border-[#E2E4EA] bg-white"}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className={`text-[11px] font-bold ${low ? "text-amber-900" : "text-[#111318]"}`}>{item.name}</p>
                  <span className={`rounded px-1.5 py-0.5 text-[8px] font-semibold ${low ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}>
                    {low ? "Atenção" : "Ok"}
                  </span>
                </div>
                <div className="flex gap-1">
                  <button type="button" className="rounded p-1 text-[#9CA3AF] transition hover:bg-[#F3F4F6]" aria-label="Editar"><Pencil className="h-3 w-3" /></button>
                  <button type="button" className="rounded p-1 text-[#9CA3AF] transition hover:bg-red-50 hover:text-red-500" aria-label="Excluir"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
              <p className="mt-0.5 text-[9px] text-[#9CA3AF]">{item.category}{item.supplier ? ` · ${item.supplier}` : ""}</p>
              <div className="mt-2 flex items-end justify-between">
                <div>
                  <p className="text-[9px] text-[#9CA3AF]">Saldo atual</p>
                  <p className="text-lg font-bold tabular-nums text-[#111318]">{item.qty} <span className="text-[11px] font-normal text-[#9CA3AF]">{item.unit}</span></p>
                  <p className="text-[9px] text-[#9CA3AF]">Mínimo: {item.min} {item.unit}</p>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => onUpdateQty(item.name, 5)} className="rounded-md bg-emerald-100 px-2 py-1 text-[9px] font-semibold text-emerald-800 transition hover:bg-emerald-200">
                    <Plus className="mr-0.5 inline h-2.5 w-2.5" />Adicionar
                  </button>
                  <button type="button" onClick={() => onUpdateQty(item.name, -1)} className="rounded-md bg-red-100 px-2 py-1 text-[9px] font-semibold text-red-800 transition hover:bg-red-200">
                    <Minus className="mr-0.5 inline h-2.5 w-2.5" />Remover
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Main showcase ── */

export function LandingInteractiveExperience() {
  const [store, setStore] = useState<DemoStore>(() => JSON.parse(JSON.stringify(INITIAL_DEMO_STORE)) as DemoStore);

  return (
    <>
      <BotLandingDemo store={store} onStoreChange={setStore} />
      <InteractiveProductShowcase store={store} onStoreChange={setStore} />
    </>
  );
}

type InteractiveProductShowcaseProps = { store: DemoStore; onStoreChange: (store: DemoStore) => void };

export function InteractiveProductShowcase({ store, onStoreChange }: InteractiveProductShowcaseProps) {
  const [active, setActive] = useState<ShowcaseTab>("dashboard");

  const addAnimal = useCallback((a: DemoAnimal) => onStoreChange({ ...store, animals: [a, ...store.animals] }), [onStoreChange, store]);
  const removeAnimal = useCallback((code: string) => onStoreChange({ ...store, animals: store.animals.filter((a) => a.code !== code) }), [onStoreChange, store]);
  const addTransaction = useCallback((t: DemoTransaction) => onStoreChange({ ...store, transactions: [t, ...store.transactions] }), [onStoreChange, store]);
  const removeTransaction = useCallback((id: number) => onStoreChange({ ...store, transactions: store.transactions.filter((t) => t.id !== id) }), [onStoreChange, store]);
  const addStock = useCallback((item: DemoStock) => onStoreChange({ ...store, stock: [item, ...store.stock] }), [onStoreChange, store]);
  const updateStockQty = useCallback((name: string, delta: number) => {
    onStoreChange({ ...store, stock: store.stock.map((s) => s.name === name ? { ...s, qty: Math.max(0, s.qty + delta) } : s) });
  }, [onStoreChange, store]);
  const addProduction = useCallback((item: DemoProduction) => onStoreChange({ ...store, production: [item, ...store.production] }), [onStoreChange, store]);

  const totalIncome = store.transactions.filter((t) => t.positive).reduce((s, t) => s + t.value, 0);
  const totalExpense = store.transactions.filter((t) => !t.positive).reduce((s, t) => s + t.value, 0);

  return (
    <section className="bg-[var(--surface)] px-4 py-14 sm:px-8 sm:py-20" data-marketing-section="produto" data-section-label="Produto">
      <div className="mx-auto max-w-6xl">
        <div className="reveal-on-scroll mx-auto mb-8 max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <PawPrint className="h-3.5 w-3.5" /> Sistema interativo
          </span>
          <h2 className="mt-4 text-2xl font-semibold sm:text-3xl">Clique, adicione e explore o Rancho por dentro.</h2>
          <p className="mt-3 text-base text-[var(--text-2)]">Interaja com os módulos reais do sistema. Adicione animais, registre transações e veja tudo se conectar.</p>
        </div>

        <div className="reveal-on-scroll overflow-hidden rounded-xl border border-[#E2E4EA] shadow-[0_18px_50px_rgba(15,26,20,0.10)] dark:border-[#2D3039]">
          {/* Mobile tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-[#E2E4EA] bg-[#141C17] p-1.5 sm:hidden [scrollbar-width:none]">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActive(tab.key)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-[11px] font-semibold transition ${
                    active === tab.key ? "bg-[#16803C] text-white" : "text-[#A3B0A7] hover:bg-white/10"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />{tab.label}
                </button>
              );
            })}
          </div>

          {/* Desktop layout */}
          <div className="flex min-h-[420px] sm:min-h-[470px]">
            <Sidebar active={active} onNavigate={setActive} />
            <div className="min-w-0 flex-1 bg-[#F3F4F6]">
              <ShowcaseHeader tab={active} />
              {active === "dashboard" ? <DashboardView animalCount={store.animals.length} totalIncome={totalIncome} totalExpense={totalExpense} stock={store.stock} production={store.production} /> : null}
              {active === "rebanho" ? <RebanhoView animals={store.animals} onAdd={addAnimal} onRemove={removeAnimal} /> : null}
              {active === "producao" ? <ProductionView production={store.production} onAdd={addProduction} /> : null}
              {active === "financeiro" ? <FinanceiroView transactions={store.transactions} onAdd={addTransaction} onRemove={removeTransaction} /> : null}
              {active === "estoque" ? <EstoqueView stock={store.stock} onAdd={addStock} onUpdateQty={updateStockQty} /> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
