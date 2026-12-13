/*
 * Bot simulado da landing page.
 *
 * Roda 100% no navegador: interpreta a mensagem com regras simples, responde
 * no mesmo estilo do bot real (WhatsApp) e altera a fazenda demonstrativa.
 * Não chama API nem modelo, então pode ser usado sem limite.
 */

import type { DemoAnimal, DemoStock, DemoStore } from "./demo-store";

export type DemoBotCard = {
  title: string;
  tone: "green" | "blue" | "amber" | "red" | "slate";
  rows: [string, string][];
  footer?: string;
};

export type DemoBotAction =
  | { kind: "production"; animal: DemoAnimal | null; animalLabel: string; liters: number; shift: string }
  | { kind: "stock_in"; item: string; qty: number; unit: string; value: number | null; isNew: boolean; category: string }
  | { kind: "stock_out"; item: string; qty: number; unit: string }
  | { kind: "income"; label: string; category: string; value: number }
  | { kind: "expense"; label: string; category: string; value: number }
  | { kind: "birth_need_code"; mother: DemoAnimal; sex: "femea" | "macho" }
  | { kind: "birth"; mother: DemoAnimal; sex: "femea" | "macho"; code: string; name: string }
  | { kind: "vaccine"; animals: DemoAnimal[]; product: string }
  | { kind: "weight"; animal: DemoAnimal; weight: number }
  | { kind: "new_animal"; animal: DemoAnimal };

export type DemoBotReply = {
  text: string;
  card?: DemoBotCard;
  /** Respostas rápidas mostradas como botões logo abaixo da mensagem. */
  quickReplies?: string[];
  /** Ação aguardando confirmação do usuário. */
  pending: DemoBotAction | null;
  /** Fazenda atualizada, quando a mensagem gravou algo. */
  store?: DemoStore;
  /** Seções da fazenda que mudaram, para destacar no painel. */
  changed?: Array<"animals" | "stock" | "production" | "transactions">;
  /** Linha curta para o histórico de atividade. */
  activity?: string;
};

/* ─────────────────────────── helpers ─────────────────────────── */

const CONFIRM_REPLIES = ["1 - Confirmar", "2 - Corrigir"];

function norm(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function brl(value: number) {
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function litersFmt(value: number) {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} L`;
}

const NUMBER_WORDS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, cem: 100
};

function parseNumber(raw: string): number {
  const cleaned = raw.trim();
  if (NUMBER_WORDS[cleaned] !== undefined) return NUMBER_WORDS[cleaned];
  // 1.200,50 → 1200.50 ; 1200,5 → 1200.5 ; 1.200 → 1200
  let s = cleaned.replace(/\s/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

const NUM = String.raw`(\d+(?:[.,]\d+)*|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta|cem)`;

/** Valor em dinheiro: "R$ 800", "800 reais", "por 800", "800 conto". */
function findMoney(t: string): number | null {
  const patterns = [
    new RegExp(String.raw`r\$\s*(\d+(?:[.,]\d+)*)`),
    new RegExp(String.raw`(\d+(?:[.,]\d+)*)\s*(?:mil\s*)?(?:reais|real|conto|pila)`),
    new RegExp(String.raw`(\d+(?:[.,]\d+)*)\s*mil\b`),
    new RegExp(String.raw`\b(?:por|custou|paguei|pagamos|gastei|recebi|valor|deu)\s+(\d+(?:[.,]\d+)*)(?![\d.,])(?!\s*(?:litro|lts?\b|l\b|kg|quilo|saco|saca|dose|pacote|unidade|frasco|cabeca|rolo|tonelada))`)
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) {
      let v = parseNumber(m[1]);
      if (/\bmil\b/.test(m[0])) v *= 1000;
      if (Number.isFinite(v) && v > 0) return v;
    }
  }
  return null;
}

function findLiters(t: string): number | null {
  const m = t.match(new RegExp(String.raw`\b${NUM}\s*(?:litros?|lts?|l)\b`));
  if (!m) return null;
  const v = parseNumber(m[1]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

function findAnimals(t: string, animals: DemoAnimal[]): DemoAnimal[] {
  const found: DemoAnimal[] = [];
  for (const a of animals) {
    const name = norm(a.name);
    const code = norm(a.code);
    const codeLoose = code.replace("-", "");
    const re = new RegExp(String.raw`(^|[^a-z0-9])(${escapeRe(name)}|${escapeRe(code)}|${escapeRe(codeLoose)})([^a-z0-9]|$)`);
    if (re.test(t)) found.push(a);
  }
  return found;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function animalLabel(a: DemoAnimal) {
  return a.name ? `${a.name} (${a.code})` : a.code;
}

const STOCK_ALIASES: Array<{ match: RegExp; item: string; unit: string; category: string }> = [
  { match: /\bracao\b|\bracoes\b|\bfarelo\b/, item: "Ração bovina", unit: "sacos", category: "Ração" },
  { match: /\bsal\b|mineral/, item: "Sal mineral", unit: "pacotes", category: "Ração" },
  { match: /clostridial|vacina/, item: "Vacina clostridial", unit: "doses", category: "Medicamento" },
  { match: /vermifugo|ivermectina/, item: "Vermífugo", unit: "doses", category: "Medicamento" },
  { match: /silagem/, item: "Silagem", unit: "toneladas", category: "Volumoso" },
  { match: /\bmilho\b/, item: "Milho", unit: "sacos", category: "Ração" },
  { match: /semen|palheta/, item: "Sêmen", unit: "doses", category: "Reprodução" },
  { match: /antibiotico|mastite/, item: "Antibiótico", unit: "frascos", category: "Medicamento" },
  { match: /arame/, item: "Arame", unit: "rolos", category: "Manutenção" },
  { match: /adubo|fertilizante|ureia/, item: "Adubo", unit: "sacos", category: "Insumo" }
];

function findStockItem(t: string, stock: DemoStock[]) {
  for (const s of stock) {
    if (t.includes(norm(s.name))) return { item: s.name, unit: s.unit, category: s.category || "Outros", existing: s };
  }
  for (const alias of STOCK_ALIASES) {
    if (alias.match.test(t)) {
      const existing = stock.find((s) => s.name === alias.item);
      return { item: alias.item, unit: existing?.unit || alias.unit, category: alias.category, existing: existing || null };
    }
  }
  return null;
}

function findQty(t: string): number | null {
  // quantidade que não é dinheiro nem litro: "10 sacos", "duas doses"
  const m = t.match(new RegExp(String.raw`\b${NUM}\s*(?:sacos?|sacas?|doses?|pacotes?|frascos?|unidades?|kg|quilos?|toneladas?|ton|rolos?|caixas?|baldes?|palhetas?)\b`));
  if (!m) return null;
  const v = parseNumber(m[1]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

function shiftFrom(t: string) {
  if (/\btarde\b/.test(t)) return "tarde";
  if (/\bnoite\b/.test(t)) return "noite";
  return "manhã";
}

function clone(store: DemoStore): DemoStore {
  return JSON.parse(JSON.stringify(store)) as DemoStore;
}

function balanceOf(store: DemoStore) {
  const income = store.transactions.filter((t) => t.positive).reduce((s, t) => s + t.value, 0);
  const expense = store.transactions.filter((t) => !t.positive).reduce((s, t) => s + t.value, 0);
  return { income, expense, balance: income - expense };
}

function nextCalfCode(store: DemoStore) {
  const used = new Set(store.animals.map((a) => a.code));
  for (let n = 50; n < 999; n++) {
    const code = `B-${String(n).padStart(3, "0")}`;
    if (!used.has(code)) return code;
  }
  return `B-${Date.now() % 1000}`;
}

/* ─────────────────────────── confirmation text ─────────────────────────── */

function describe(action: DemoBotAction): { text: string; card: DemoBotCard } {
  switch (action.kind) {
    case "production":
      return {
        text: "Entendi! Confere se está certo:",
        card: {
          title: "Registro de produção",
          tone: "blue",
          rows: [["Animal", action.animalLabel], ["Quantidade", litersFmt(action.liters)], ["Turno", action.shift], ["Data", "Hoje"], ["Destino", "Tanque"]]
        }
      };
    case "stock_in":
      return {
        text: action.isNew
          ? `Não achei "${action.item}" no estoque, então vou cadastrar o item novo. Confere:`
          : "Achei o item no estoque. Confere a entrada:",
        card: {
          title: "Entrada no estoque",
          tone: "green",
          rows: [
            ["Item", action.item],
            ["Quantidade", `+${action.qty} ${action.unit}`],
            ...(action.value ? ([["Despesa", brl(action.value)], ["Custo unitário", brl(action.value / action.qty)]] as [string, string][]) : [])
          ],
          footer: action.value ? "A despesa também vai para o financeiro." : undefined
        }
      };
    case "stock_out":
      return {
        text: "Vou dar baixa no estoque:",
        card: { title: "Saída do estoque", tone: "amber", rows: [["Item", action.item], ["Quantidade", `-${action.qty} ${action.unit}`], ["Motivo", "Uso na fazenda"]] }
      };
    case "income":
      return {
        text: "Anotado! Confere a entrada:",
        card: { title: "Nova receita", tone: "green", rows: [["Descrição", action.label], ["Categoria", action.category], ["Valor", brl(action.value)], ["Data", "Hoje"]] }
      };
    case "expense":
      return {
        text: "Anotado! Confere a despesa:",
        card: { title: "Nova despesa", tone: "red", rows: [["Descrição", action.label], ["Categoria", action.category], ["Valor", brl(action.value)], ["Data", "Hoje"]] }
      };
    case "birth":
      return {
        text: "Parabéns pela cria! 🐄 Confere o registro:",
        card: {
          title: "Registro de parto",
          tone: "green",
          rows: [
            ["Mãe", animalLabel(action.mother)],
            ["Cria", `${action.name} (${action.code})`],
            ["Sexo", action.sex === "femea" ? "Fêmea" : "Macho"],
            ["Data", "Hoje"]
          ],
          footer: `${action.mother.name} passa para a fase Lactação.`
        }
      };
    case "vaccine":
      return {
        text: "Vou registrar o manejo sanitário:",
        card: {
          title: "Vacinação",
          tone: "blue",
          rows: [
            ["Animais", action.animals.map((a) => a.name).join(", ")],
            ["Produto", action.product],
            ["Doses", `${action.animals.length} (baixa automática no estoque)`],
            ["Data", "Hoje"]
          ]
        }
      };
    case "weight":
      return {
        text: "Confere a pesagem:",
        card: {
          title: "Pesagem",
          tone: "slate",
          rows: [
            ["Animal", animalLabel(action.animal)],
            ["Peso anterior", action.animal.weight ? `${action.animal.weight} kg` : "—"],
            ["Peso novo", `${action.weight} kg`],
            ...(action.animal.weight ? ([["Variação", `${action.weight - action.animal.weight >= 0 ? "+" : ""}${action.weight - action.animal.weight} kg`]] as [string, string][]) : [])
          ]
        }
      };
    case "new_animal":
      return {
        text: "Vou cadastrar o animal:",
        card: {
          title: "Novo animal",
          tone: "green",
          rows: [["Nome", action.animal.name], ["Brinco", action.animal.code], ["Categoria", action.animal.category], ["Sexo", action.animal.sex === "macho" ? "Macho" : "Fêmea"], ["Lote", action.animal.lot || "Sem lote"]]
        }
      };
    case "birth_need_code":
      return { text: "", card: { title: "", tone: "slate", rows: [] } };
  }
}

function askConfirm(action: DemoBotAction, prefix?: string): DemoBotReply {
  const { text, card } = describe(action);
  return { text: prefix ? `${prefix}\n\n${text}` : text, card, quickReplies: CONFIRM_REPLIES, pending: action };
}

/* ─────────────────────────── apply ─────────────────────────── */

function apply(action: DemoBotAction, store: DemoStore): DemoBotReply {
  const next = clone(store);
  const id = Date.now();

  switch (action.kind) {
    case "production": {
      next.production = [{ id, animal: action.animalLabel, liters: action.liters, date: "Hoje", shift: action.shift, destination: "tanque" }, ...next.production];
      const total = next.production.filter((p) => p.date === "Hoje").reduce((s, p) => s + p.liters, 0);
      return {
        text: `✅ Produção registrada!\n\n${action.animalLabel}: ${litersFmt(action.liters)}\nTotal de hoje na fazenda: ${litersFmt(total)}`,
        pending: null,
        store: next,
        changed: ["production"],
        activity: `+${litersFmt(action.liters)} · ${action.animal?.name || action.animalLabel}`
      };
    }
    case "stock_in": {
      const existing = next.stock.find((s) => s.name === action.item);
      if (existing) existing.qty += action.qty;
      else next.stock = [...next.stock, { name: action.item, qty: action.qty, unit: action.unit, min: Math.max(1, Math.round(action.qty / 4)), category: action.category }];
      const changed: DemoBotReply["changed"] = ["stock"];
      if (action.value) {
        next.transactions = [{ id, label: `Compra de ${action.item.toLowerCase()}`, date: "Hoje", value: action.value, positive: false, category: action.category === "Medicamento" ? "Medicamento" : action.category === "Ração" ? "Alimentação" : action.category, method: "Pix" }, ...next.transactions];
        changed.push("transactions");
      }
      const now = next.stock.find((s) => s.name === action.item)!;
      return {
        text: `✅ Entrada registrada!\n\n${action.item}: agora ${now.qty} ${now.unit} em estoque${action.value ? `\nDespesa de ${brl(action.value)} lançada no financeiro` : ""}`,
        pending: null,
        store: next,
        changed,
        activity: `+${action.qty} ${action.unit} · ${action.item}`
      };
    }
    case "stock_out": {
      const existing = next.stock.find((s) => s.name === action.item);
      if (!existing) return { text: `Não encontrei "${action.item}" no estoque.`, pending: null };
      existing.qty = Math.max(0, existing.qty - action.qty);
      const low = existing.qty <= existing.min;
      return {
        text: `✅ Baixa registrada!\n\n${existing.name}: restam ${existing.qty} ${existing.unit}${low ? `\n\n⚠️ Atenção: abaixo do mínimo (${existing.min} ${existing.unit}). Bom programar a compra.` : ""}`,
        pending: null,
        store: next,
        changed: ["stock"],
        activity: `-${action.qty} ${action.unit} · ${existing.name}`
      };
    }
    case "income":
    case "expense": {
      const positive = action.kind === "income";
      next.transactions = [{ id, label: action.label, date: "Hoje", value: action.value, positive, category: action.category, method: "Pix" }, ...next.transactions];
      const { balance } = balanceOf(next);
      return {
        text: `✅ ${positive ? "Receita" : "Despesa"} lançada!\n\n${action.label}: ${positive ? "+" : "-"}${brl(action.value)}\nSaldo atual: ${brl(balance)}`,
        pending: null,
        store: next,
        changed: ["transactions"],
        activity: `${positive ? "+" : "-"}${brl(action.value)} · ${action.label}`
      };
    }
    case "birth": {
      next.animals = [
        { name: action.name, code: action.code, category: action.sex === "femea" ? "Bezerra" : "Bezerro", phase: "Crescimento", sex: action.sex, weight: 35, lot: "Bezerreiro" },
        ...next.animals.map((a) => (a.code === action.mother.code ? { ...a, phase: "Lactação" } : a))
      ];
      return {
        text: `✅ Parto registrado!\n\n${action.name} (${action.code}) entrou no rebanho como ${action.sex === "femea" ? "bezerra" : "bezerro"}.\n${action.mother.name} agora está em Lactação.\n\nDica: daqui a 60 dias eu te lembro da vacinação da cria. 📅`,
        pending: null,
        store: next,
        changed: ["animals"],
        activity: `Parto · ${action.mother.name} → ${action.code}`
      };
    }
    case "vaccine": {
      const item = next.stock.find((s) => s.name === "Vacina clostridial" && /clostridial/i.test(action.product)) || next.stock.find((s) => s.name === action.product);
      if (item) item.qty = Math.max(0, item.qty - action.animals.length);
      return {
        text: `✅ Vacinação registrada para ${action.animals.map((a) => a.name).join(", ")}.${item ? `\n\n${item.name}: restam ${item.qty} ${item.unit}` : ""}\nPróximo reforço previsto em 12 meses.`,
        pending: null,
        store: next,
        changed: item ? ["animals", "stock"] : ["animals"],
        activity: `Vacina · ${action.animals.map((a) => a.name).join(", ")}`
      };
    }
    case "weight": {
      next.animals = next.animals.map((a) => (a.code === action.animal.code ? { ...a, weight: action.weight } : a));
      return {
        text: `✅ Peso atualizado!\n\n${animalLabel(action.animal)}: ${action.weight} kg`,
        pending: null,
        store: next,
        changed: ["animals"],
        activity: `${action.weight} kg · ${action.animal.name}`
      };
    }
    case "new_animal": {
      next.animals = [action.animal, ...next.animals];
      return {
        text: `✅ ${action.animal.name} (${action.animal.code}) cadastrada no rebanho!\nAgora são ${next.animals.length} animais.`,
        pending: null,
        store: next,
        changed: ["animals"],
        activity: `Novo animal · ${action.animal.name}`
      };
    }
    case "birth_need_code":
      return { text: "", pending: action };
  }
}

/* ─────────────────────────── queries ─────────────────────────── */

function queryBalance(store: DemoStore): DemoBotReply {
  const { income, expense, balance } = balanceOf(store);
  const topExpense = store.transactions.filter((t) => !t.positive).sort((a, b) => b.value - a.value)[0];
  return {
    text: balance >= 0 ? "Seu mês está no azul! 💚" : "Atenção: o mês está no vermelho.",
    card: {
      title: "Financeiro do mês",
      tone: balance >= 0 ? "green" : "red",
      rows: [["Entradas", brl(income)], ["Saídas", brl(expense)], ["Saldo", brl(balance)]],
      footer: topExpense ? `Maior gasto: ${topExpense.label} (${brl(topExpense.value)})` : undefined
    },
    pending: null
  };
}

function queryProduction(store: DemoStore): DemoBotReply {
  const today = store.production.filter((p) => p.date === "Hoje" || p.date === "Agora");
  const list = today.length ? today : store.production;
  const byAnimal = new Map<string, number>();
  for (const p of list) byAnimal.set(p.animal, (byAnimal.get(p.animal) || 0) + p.liters);
  const total = list.reduce((s, p) => s + p.liters, 0);
  const rows = Array.from(byAnimal.entries()).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, litersFmt(v)] as [string, string]);
  const best = rows[0];
  return {
    text: `Produção de hoje: ${litersFmt(total)} 🥛`,
    card: { title: "Leite por animal", tone: "blue", rows: [...rows, ["Total", litersFmt(total)]], footer: best ? `Destaque: ${best[0]} com ${best[1]}` : undefined },
    pending: null
  };
}

function queryStock(store: DemoStore, t: string): DemoBotReply {
  const specific = findStockItem(t, store.stock);
  if (specific?.existing) {
    const s = specific.existing;
    const ok = s.qty > s.min;
    return {
      text: ok ? `Tem ${s.qty} ${s.unit} de ${s.name.toLowerCase()}. Tudo certo. 👍` : `Restam só ${s.qty} ${s.unit} de ${s.name.toLowerCase()}. ⚠️ Está no mínimo, vale comprar.`,
      card: { title: s.name, tone: ok ? "green" : "amber", rows: [["Em estoque", `${s.qty} ${s.unit}`], ["Mínimo", `${s.min} ${s.unit}`], ["Fornecedor", s.supplier || "—"]] },
      pending: null
    };
  }
  const low = store.stock.filter((s) => s.qty <= s.min * 1.5);
  return {
    text: low.length ? `Tem ${low.length} ${low.length === 1 ? "item perto" : "itens perto"} do mínimo. ⚠️` : "Estoque em dia, nada perto do mínimo. 👍",
    card: {
      title: "Estoque",
      tone: low.length ? "amber" : "green",
      rows: store.stock.map((s) => [s.name, `${s.qty} ${s.unit}${s.qty <= s.min * 1.5 ? " ⚠️" : ""}`] as [string, string])
    },
    pending: null
  };
}

function queryHerd(store: DemoStore): DemoBotReply {
  const byCat = new Map<string, number>();
  for (const a of store.animals) byCat.set(a.category, (byCat.get(a.category) || 0) + 1);
  const lactating = store.animals.filter((a) => a.phase === "Lactação").length;
  const prepart = store.animals.filter((a) => a.phase === "Pré-parto");
  return {
    text: `Você tem ${store.animals.length} animais no rebanho.`,
    card: {
      title: "Rebanho",
      tone: "green",
      rows: [...Array.from(byCat.entries()).map(([k, v]) => [k, String(v)] as [string, string]), ["Em lactação", String(lactating)]],
      footer: prepart.length ? `Pré-parto: ${prepart.map((a) => a.name).join(", ")}. Fique de olho! 👀` : undefined
    },
    pending: null
  };
}

function queryAnimal(store: DemoStore, a: DemoAnimal): DemoBotReply {
  const liters = store.production.filter((p) => p.animal.includes(a.code)).reduce((s, p) => s + p.liters, 0);
  const rows: [string, string][] = [
    ["Brinco", a.code],
    ["Categoria", a.category],
    ["Fase", a.phase],
    ["Sexo", a.sex === "macho" ? "Macho" : "Fêmea"],
    ["Peso", a.weight ? `${a.weight} kg` : "—"],
    ["Lote", a.lot || "—"]
  ];
  if (liters) rows.push(["Leite hoje", litersFmt(liters)]);
  return {
    text: `Aqui está a ficha da ${a.name}:`,
    card: { title: animalLabel(a), tone: "slate", rows, footer: a.phase === "Pré-parto" ? "Parto previsto para os próximos dias." : undefined },
    pending: null
  };
}

function queryPregnant(store: DemoStore): DemoBotReply {
  const list = store.animals.filter((a) => ["Pré-parto", "Gestante"].includes(a.phase));
  if (!list.length) return { text: "Nenhuma vaca gestante registrada no momento.", pending: null };
  return {
    text: `${list.length === 1 ? "Uma vaca está" : `${list.length} vacas estão`} perto de parir:`,
    card: { title: "Gestantes", tone: "amber", rows: list.map((a) => [animalLabel(a), a.phase] as [string, string]) },
    pending: null
  };
}

const HELP: DemoBotReply = {
  text:
    "Pode falar comigo do jeito que você fala no dia a dia. Alguns exemplos:\n\n" +
    "🥛 \"Estrela deu 30 litros\"\n" +
    "📦 \"Comprei 10 sacos de ração por 800\"\n" +
    "📦 \"Usei 3 sacos de ração\"\n" +
    "🐄 \"A Branquinha pariu uma bezerra\"\n" +
    "💉 \"Vacinei a Mimosa e a Estrela\"\n" +
    "⚖️ \"Aurora pesou 92 kg\"\n" +
    "💰 \"Vendi 300 litros de leite por 750\"\n" +
    "📊 \"Qual o saldo do mês?\" / \"Como está o estoque?\"",
  pending: null
};

/* ─────────────────────────── main ─────────────────────────── */

const YES = /^(1|sim|s|ok|okay|confirmar?|confirmo|confirma|pode|pode sim|isso|certo|correto|blz|beleza|manda|positivo|👍)\b/;
const NO = /^(2|nao|n|corrigir|corrige|cancela|cancelar|errado|para|deixa)\b/;

export function runDemoBot(message: string, store: DemoStore, pending: DemoBotAction | null): DemoBotReply {
  const t = norm(message);

  /* 1. Respostas a uma ação pendente */
  if (pending) {
    if (pending.kind === "birth_need_code") {
      if (NO.test(t)) return { text: "Tudo bem, cancelei o registro do parto.", pending: null };
      const codeMatch = message.match(/\b([A-Za-z]{1,3})-?(\d{2,4})\b/);
      const nameMatch = message.match(/\b(?:nome|chama|chamar)\s+(?:de\s+|é\s+|e\s+)?([A-Za-zÀ-ú]+)/i);
      const auto = /\b(gera|gerar|qualquer|automatico|tanto faz|voce escolhe|escolhe)\b/.test(t);
      if (codeMatch || nameMatch || auto) {
        const code = codeMatch ? `${codeMatch[1].toUpperCase()}-${codeMatch[2].padStart(3, "0")}` : nextCalfCode(store);
        if (store.animals.some((a) => a.code === code)) {
          return { text: `O brinco ${code} já está em uso. Me manda outro, por exemplo ${nextCalfCode(store)}.`, quickReplies: [nextCalfCode(store)], pending };
        }
        const name = nameMatch ? nameMatch[1][0].toUpperCase() + nameMatch[1].slice(1).toLowerCase() : pending.sex === "femea" ? "Pérola" : "Trovão";
        return askConfirm({ kind: "birth", mother: pending.mother, sex: pending.sex, code, name });
      }
      // mensagem nova: cai para o fluxo normal abaixo
    } else {
      if (YES.test(t)) return apply(pending, store);
      if (NO.test(t)) {
        return {
          text: "Sem problema, não salvei nada. ✋\n\nMe manda a mensagem de novo com a correção, por exemplo trocando o animal ou a quantidade.",
          pending: null
        };
      }
      // Qualquer outra coisa: descarta a pendente e segue como mensagem nova.
    }
  }

  const reply = interpret(t, message, store);
  if (pending && reply.pending === null && !reply.store && pending.kind !== "birth_need_code") {
    reply.text = `(Deixei o registro anterior de lado.)\n\n${reply.text}`;
  }
  return reply;
}

function interpret(t: string, original: string, store: DemoStore): DemoBotReply {
  if (!t) return { text: "Manda uma mensagem que eu te ajudo. 🙂", pending: null };

  const animals = findAnimals(t, store.animals);
  const liters = findLiters(t);
  const money = findMoney(t);

  /* Saudações / ajuda */
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai|eai|opa|salve|hey|hello)\b/.test(t) && t.split(" ").length <= 4) {
    return { ...HELP, text: "Olá! 👋 Sou o assistente da Fazenda Modelo.\n\n" + HELP.text };
  }
  if (/\b(ajuda|help|o que (voce )?(sabe|faz|consegue)|como funciona|comandos|exemplos?)\b/.test(t)) return HELP;
  if (/^(obrigad|valeu|vlw|brigad|show|top|massa|otimo|perfeito)/.test(t)) {
    return { text: "Por nada! Qualquer coisa é só mandar mensagem. 🤠", pending: null };
  }

  /* Consultas (perguntas) vêm antes dos registros */
  const isQuestion = /\?|^(qual|quais|quanto|quantos|quantas|como|tem|mostra|me mostra|ver|lista|listar|resumo|relatorio)\b/.test(t);
  if (isQuestion || /\b(saldo|resumo|relatorio)\b/.test(t)) {
    if (/\b(saldo|financeiro|caixa|lucro|gastei|gasto|gastos|despesas?|receitas?|entradas?|saidas?|dinheiro)\b/.test(t)) return queryBalance(store);
    if (/\b(litros?|leite|producao|produziram|produziu|ordenha)\b/.test(t)) return queryProduction(store);
    if (/\b(prenhas?|gestantes?|parir|parto|prenhez)\b/.test(t)) return queryPregnant(store);
    if (/\b(estoque|racao|sal|vacina|vermifugo|falta|acabando|insumos?)\b/.test(t)) return queryStock(store, t);
    if (animals.length === 1) return queryAnimal(store, animals[0]);
    if (/\b(animais|rebanho|cabecas?|vacas|bois|gado)\b/.test(t)) return queryHerd(store);
  }
  if (animals.length === 1 && /\b(ficha|como esta|info|dados|sobre)\b/.test(t)) return queryAnimal(store, animals[0]);

  /* Parto */
  if (/\b(pariu|pario|pariram|nasceu|nasceram|deu cria|teve (um |uma )?(bezerr|cria|filhote))/.test(t)) {
    const mother = animals.find((a) => a.sex !== "macho") || null;
    const sex: "femea" | "macho" = /\bbezerro\b|\bmacho\b|\bmachinho\b/.test(t) ? "macho" : "femea";
    if (!mother) {
      const candidates = store.animals.filter((a) => a.phase === "Pré-parto" || a.category === "Vaca");
      return {
        text: `Que notícia boa! 🎉 Qual vaca pariu?\n\nAs que estão em pré-parto: ${store.animals.filter((a) => a.phase === "Pré-parto").map(animalLabel).join(", ") || "nenhuma"}`,
        quickReplies: candidates.slice(0, 3).map((a) => `${a.name} pariu uma ${sex === "femea" ? "bezerra" : "bezerro"}`.replace("uma bezerro", "um bezerro")),
        pending: null
      };
    }
    const suggestion = nextCalfCode(store);
    return {
      text: `Registrando parto da ${mother.name} (${mother.code}) — ${sex === "femea" ? "uma bezerra" : "um bezerro"}. 🐮\n\nQual o brinco da cria? Exemplo: ${suggestion}\nSe quiser, mande também o nome: "${suggestion} nome Pérola".`,
      quickReplies: [suggestion, `${suggestion} nome ${sex === "femea" ? "Pérola" : "Trovão"}`],
      pending: { kind: "birth_need_code", mother, sex }
    };
  }

  /* Vacinação / tratamento */
  if (/\b(vacinei|vacinar|vacinamos|vacinou|vacinado|vacinada|apliquei|aplicamos|vermifuguei|tratei)\b/.test(t)) {
    const product = /vermif|ivermect/.test(t) ? "Vermífugo" : "Vacina clostridial";
    const targets = animals.length ? animals : /\b(todas?|todos?|rebanho|lote a)\b/.test(t) ? store.animals.filter((a) => a.lot === "Lote A") : [];
    if (!targets.length) {
      return {
        text: `Qual animal recebeu ${product.toLowerCase()}? Pode mandar mais de um: "vacinei a Mimosa e a Estrela".`,
        quickReplies: ["Vacinei a Mimosa e a Estrela", "Vacinei o lote A"],
        pending: null
      };
    }
    return askConfirm({ kind: "vaccine", animals: targets, product });
  }

  /* Pesagem */
  const kg = t.match(/(\d+(?:[.,]\d+)?)\s*(?:kg|quilos?|kilos?)\b/);
  if (kg && /\b(pesou|pesa|peso|pesando|pesagem|pesei)\b/.test(t)) {
    if (animals.length !== 1) {
      return { text: "Qual animal foi pesado? Ex.: \"Aurora pesou 92 kg\".", quickReplies: ["Aurora pesou 92 kg", "Luna pesou 295 kg"], pending: null };
    }
    return askConfirm({ kind: "weight", animal: animals[0], weight: Math.round(parseNumber(kg[1])) });
  }

  /* Cadastro de animal */
  if (/\b(cadastra|cadastrar|cadastre|novo animal|nova novilha|nova vaca|novo touro|comprei (um|uma) (vaca|novilha|touro|boi|bezerr))/.test(t) && !liters) {
    const cat = /touro/.test(t) ? "Touro" : /novilha/.test(t) ? "Novilha" : /bezerro/.test(t) ? "Bezerro" : /bezerra/.test(t) ? "Bezerra" : /\bboi\b/.test(t) ? "Boi" : "Vaca";
    const sex = ["Touro", "Bezerro", "Boi"].includes(cat) ? "macho" : "femea";
    const codeMatch = original.match(/\b([A-Za-z]{1,3})-?(\d{2,4})\b/);
    const nameMatch = original.match(/\b(?:vaca|novilha|touro|boi|bezerra|bezerro|animal|chamad[ao]|nome)\s+(?:de\s+)?([A-ZÀ-Ú][a-zà-ú]+)/);
    const code = codeMatch ? `${codeMatch[1].toUpperCase()}-${codeMatch[2]}` : `N-${410 + store.animals.length}`;
    if (store.animals.some((a) => a.code === code)) return { text: `Já existe um animal com o brinco ${code}. Me manda outro brinco.`, pending: null };
    const name = nameMatch ? nameMatch[1] : cat === "Touro" ? "Valente" : "Pérola";
    const pendingMoney = money ? ` (a compra de ${brl(money)} eu lanço depois, se quiser)` : "";
    return askConfirm({ kind: "new_animal", animal: { name, code, category: cat, phase: cat === "Touro" ? "Reprodução" : cat === "Vaca" ? "Vazia" : "Recria", sex, weight: 0, lot: "Sem lote" } }, pendingMoney ? `Beleza${pendingMoney}.` : undefined);
  }

  /* Venda de leite */
  if (/\b(vendi|vendemos|venda|recebi|recebemos)\b/.test(t)) {
    if (/\bleite\b/.test(t) || (liters && !animals.length)) {
      const value = money ?? (liters ? Math.round(liters * 2.5 * 100) / 100 : null);
      if (!value) return { text: "Por quanto foi a venda do leite? Ex.: \"vendi 300 litros de leite por 750\".", pending: null };
      return askConfirm({ kind: "income", label: liters ? `Venda de ${liters} L de leite` : "Venda de leite", category: "Venda de leite", value }, !money && liters ? `Usei o preço médio de R$ 2,50/L.` : undefined);
    }
    if (/\b(bezerr|boi|vaca|novilha|garrote|animal|animais|cabeca)/.test(t)) {
      if (!money) return { text: "Por quanto foi a venda do animal?", quickReplies: ["Vendi um bezerro por 3200"], pending: null };
      const what = t.match(/\b(bezerra|bezerro|boi|vaca|novilha|garrote)\b/)?.[1] || "animal";
      return askConfirm({ kind: "income", label: `Venda de ${what}`, category: "Venda de animal", value: money });
    }
    if (money) return askConfirm({ kind: "income", label: "Receita avulsa", category: "Outras receitas", value: money });
  }

  /* Compra de insumo / entrada de estoque */
  const stockItem = findStockItem(t, store.stock);
  if (/\b(comprei|compramos|comprou|chegou|chegaram|recebi|entrada|entrou|comprar)\b/.test(t) && stockItem) {
    const qty = findQty(t) ?? (/\b(um|uma)\b/.test(t) ? 1 : null);
    if (!qty) {
      return { text: `Quantos ${stockItem.unit} de ${stockItem.item.toLowerCase()} chegaram?`, quickReplies: [`Comprei 10 ${stockItem.unit} de ${stockItem.item.toLowerCase()} por 800`], pending: null };
    }
    return askConfirm({ kind: "stock_in", item: stockItem.item, qty, unit: stockItem.unit, value: money, isNew: !stockItem.existing, category: stockItem.category });
  }

  /* Uso / saída de estoque */
  if (/\b(usei|usamos|gastei|gastamos|tirei|saiu|consumi|dei|tratei com|baixa)\b/.test(t) && stockItem && !money) {
    const qty = findQty(t) ?? (/\b(um|uma)\b/.test(t) ? 1 : null);
    if (!stockItem.existing) return { text: `Não tenho "${stockItem.item}" cadastrado no estoque ainda. Quer registrar uma compra primeiro?`, pending: null };
    if (!qty) return { text: `Quantos ${stockItem.unit} de ${stockItem.item.toLowerCase()} foram usados?`, pending: null };
    if (qty > stockItem.existing.qty) {
      return { text: `Hmm, só tem ${stockItem.existing.qty} ${stockItem.unit} de ${stockItem.item.toLowerCase()} no estoque. Confere a quantidade?`, pending: null };
    }
    return askConfirm({ kind: "stock_out", item: stockItem.item, qty, unit: stockItem.unit });
  }

  /* Despesa genérica */
  if (money && /\b(paguei|pagamos|gastei|gastamos|comprei|conta|despesa|custo|frete|veterinari|energia|luz|diesel|combustivel|salario|funcionario|manutencao|conserto)\b/.test(t)) {
    const cat =
      /veterinari|remedio|medicamento/.test(t) ? ["Veterinário", "Sanidade"] :
      /energia|luz/.test(t) ? ["Conta de energia", "Energia"] :
      /diesel|combustivel|gasolina/.test(t) ? ["Combustível", "Combustível"] :
      /salario|funcionario|diaria|diarista/.test(t) ? ["Pagamento de funcionário", "Mão de obra"] :
      /manutencao|conserto|trator|ordenhadeira/.test(t) ? ["Manutenção", "Manutenção"] :
      /frete/.test(t) ? ["Frete", "Logística"] :
      ["Despesa avulsa", "Outros"];
    return askConfirm({ kind: "expense", label: cat[0], category: cat[1], value: money });
  }

  /* Produção de leite */
  if (liters && !money) {
    if (animals.length === 1) {
      const a = animals[0];
      if (a.sex === "macho") return { text: `${a.name} é um touro, não produz leite. 😄 Quis dizer outra vaca?`, quickReplies: ["Mimosa deu 28 litros", "Estrela deu 31 litros"], pending: null };
      const warn = a.phase !== "Lactação" ? `Obs.: ${a.name} está na fase ${a.phase}, mas vou registrar mesmo assim.` : undefined;
      return askConfirm({ kind: "production", animal: a, animalLabel: animalLabel(a), liters, shift: shiftFrom(t) }, warn);
    }
    if (/\b(tanque|ordenha|total|geral|todas|rebanho|fazenda)\b/.test(t)) {
      return askConfirm({ kind: "production", animal: null, animalLabel: "Tanque (ordenha geral)", liters, shift: shiftFrom(t) });
    }
    const lactating = store.animals.filter((a) => a.phase === "Lactação");
    return {
      text: `Anotei ${litersFmt(liters)}. De qual vaca foi?\n\nEm lactação: ${lactating.map(animalLabel).join(", ")}`,
      quickReplies: [...lactating.slice(0, 2).map((a) => `${a.name} deu ${liters} litros`), `Ordenha total deu ${liters} litros`],
      pending: null
    };
  }

  /* Animal mencionado sem intenção clara: mostra a ficha */
  if (animals.length === 1) return queryAnimal(store, animals[0]);

  /* Consultas sem ponto de interrogação */
  if (/\b(saldo|financeiro|caixa|lucro)\b/.test(t)) return queryBalance(store);
  if (/\b(estoque)\b/.test(t)) return queryStock(store, t);
  if (/\b(producao|leite)\b/.test(t)) return queryProduction(store);
  if (/\b(rebanho|animais)\b/.test(t)) return queryHerd(store);

  return {
    text:
      "Hmm, não consegui entender essa. 🤔 Nesta demonstração eu entendo coisas como:\n\n" +
      "• \"Mimosa deu 28 litros\"\n• \"Comprei 10 sacos de ração por 800\"\n• \"Paguei 350 de veterinário\"\n• \"Qual o saldo do mês?\"\n\n" +
      "No sistema real o bot usa IA e entende praticamente qualquer jeito de escrever.",
    quickReplies: ["O que você sabe fazer?", "Como está o estoque?"],
    pending: null
  };
}
