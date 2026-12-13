// Amounts are integer paisa. Weights are integer grams. A movement's sign
// is the only way to increase or decrease a balance, including processing.
export const groups = {
  live: "Live chicken",
  ready: "Prepared chicken",
  cut: "Chicken cuts",
  goat: "Goat meat",
  liveGoat: "Live goat",
} as const;
export type Group = keyof typeof groups;
export const kinds = {
  retail: "Retail sale",
  wholesale: "Wholesale sale",
  purchase: "Purchase",
  process: "Processing",
  count: "Stock count",
};
export type Kind = keyof typeof kinds;
export type Channel = "retail" | "wholesale" | "purchase";
export const units = { kg: "Weight only", birds: "Birds", pieces: "Pieces", goats: "Goats" };
export type Unit = keyof typeof units;
export type Rates = Record<Channel, number>;
export type Product = {
  id: string;
  name: string;
  group: Group;
  unit: Unit;
  rates: Rates;
  minimum: number;
};
export type Contact = {
  id: string;
  name: string;
  supplier: boolean;
  prices: Record<string, Partial<Rates>>;
};
export type Qty = { g: number; n: number };
export type Item = Qty & { id: string; price?: number };
export type Line = Item & { name: string; unit: Unit; amount: number };
export type Entry = {
  key: string;
  date: string;
  time: string;
  kind: Kind;
  party: string;
  contact: string;
  lines: Line[];
  amount: number;
  loss: number;
  note: string;
  counted?: Qty;
};
export type Catalog = { products: Product[]; contacts: Contact[]; demo: boolean };
export type Shop = Catalog & { entries: Entry[]; rev: number };
export type Stock = Record<string, Qty>;
export type Order = { kind: Kind; contact?: string; items: Item[]; note?: string };
export type Action =
  | Order
  | { kind: "product"; product: Product }
  | { kind: "contact"; contact: Contact }
  | { kind: "reset"; demo: boolean };

export const empty: Qty = { g: 0, n: 0 };
export const dateInNepal = (d = new Date()) => new Date(+d + 20700000).toISOString().slice(0, 10);
export const shift = (day: string, days: number) =>
  new Date(Date.parse(day) + days * 86400000).toISOString().slice(0, 10);
export function stamp(d = new Date()) {
  const iso = new Date(+d + 20700000).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}
export function sum<T>(items: T[], val: (item: T) => number) {
  return items.reduce((s, t) => s + val(t), 0);
}
export const amount = (g: number, p: number) => Math.round((g * p) / 1000);
export const scale = (s: string | number, factor: number) => Math.round(Number(s) * factor);
export const qty = (g: number) =>
  (g / 1000).toLocaleString("en-US", { maximumFractionDigits: 3 }) + " kg";
export const money = (p: number) =>
  "Rs " +
  (p / 100).toLocaleString("en-IN", {
    minimumFractionDigits: p % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export const countText = (n: number, u: Unit) =>
  u === "kg" ? "" : Math.abs(n) + " " + (Math.abs(n) === 1 ? u.slice(0, -1) : u);
export const priceFor = (p: Product, c: Contact | undefined, k: Channel) =>
  c?.prices[p.id]?.[k] ?? p.rates[k];
export const isSale = (k: Kind) => k === "retail" || k === "wholesale";
export function balances(entries: Entry[], through = "9999-12-31") {
  const stock: Stock = {};
  for (const e of entries)
    if (e.date <= through)
      for (const m of e.lines) {
        const b = (stock[m.id] ??= { g: 0, n: 0 });
        b.g += m.g;
        b.n += m.n;
      }
  return stock;
}
export function summary(entries: Entry[], day: string) {
  const today = entries.filter((e) => e.date === day);
  const total = (k: Kind) => sum(today, (t) => (t.kind === k ? t.amount : 0));
  const retail = total("retail"),
    wholesale = total("wholesale");
  return {
    day,
    today,
    retail,
    wholesale,
    sales: retail + wholesale,
    purchases: total("purchase"),
    saleCount: today.filter((t) => isSale(t.kind)).length,
    purchaseCount: today.filter((t) => t.kind === "purchase").length,
  };
}
export function targets(g: Group): Group[] {
  if (g === "live") return ["ready", "cut"];
  if (g === "ready") return ["cut"];
  if (g === "liveGoat") return ["goat"];
  return [];
}

function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
function number(n: number, min = 0, max = 100000000) {
  requireThat(
    Number.isSafeInteger(n) && n >= min && n <= max,
    "Enter valid quantities, weights and rates within range.",
  );
  return n;
}
function clean(s: string, max = 60) {
  requireThat(typeof s === "string" && s.trim().length <= max, "Check the length of your text.");
  return s.trim();
}
function validName(list: { id: string; name: string }[], id: string, name: string) {
  requireThat(name.length >= 1, "Enter a name.");
  requireThat(
    !list.some((v) => v.id !== id && v.name.toLowerCase() === name.toLowerCase()),
    "That name already exists.",
  );
}
function find<T extends { id: string }>(items: T[], id: string) {
  const item = items.find((p) => p.id === id);
  requireThat(item, "Choose a valid product or contact.");
  return item;
}

// Validate the whole batch against the same pre-transaction balances.
// No mutation is committed until all lines and the mass balance agree.
export function post(
  shop: Shop,
  order: Order,
  at = stamp(),
  key: string = crypto.randomUUID(),
  stock = balances(shop.entries),
): Entry {
  const { kind, items } = order;
  requireThat(Object.hasOwn(kinds, kind), "Unknown transaction.");
  requireThat(
    Array.isArray(items) && items.length > 0 && items.length <= 50,
    "Add at least one product.",
  );
  requireThat(
    new Set(items.map((i) => i.id)).size === items.length,
    "Use each product once. Combine duplicate rows.",
  );
  const process = kind === "process",
    count = kind === "count";
  if (process) requireThat(items.length >= 2, "Add the products made from this batch.");
  if (count) requireThat(items.length === 1, "Count one product at a time.");
  const note = clean(order.note ?? "", 240);
  if (count) requireThat(note, "Add a reason for this stock count.");
  const contact = order.contact ? find(shop.contacts, order.contact) : undefined;
  if (!count && !process) {
    requireThat(
      contact ? contact.supplier === (kind === "purchase") : kind === "retail",
      "Choose a supplier or customer.",
    );
  }

  const source = find(shop.products, items[0].id);
  const lines: Line[] = items.map((item, i) => {
    const p = find(shop.products, item.id);
    if (process && i > 0)
      requireThat(
        targets(source.group).includes(p.group),
        "Choose a valid output for this product.",
      );
    const existing = stock[p.id] ?? empty;
    const weight = number(item.g, count ? 0 : 1, 10000000);
    const units = number(item.n, 0, 1000000);
    requireThat(
      p.unit === "kg" ? units === 0 : (units === 0) === (weight === 0),
      `Check the weight and count for ${p.name}.`,
    );
    const sign = isSale(kind) || (process && i === 0) ? -1 : 1;
    const g = count ? weight - existing.g : sign * weight;
    const n = count ? units - existing.n : sign * units;
    const after = { g: existing.g + g, n: existing.n + n };
    requireThat(
      after.g >= 0 && after.n >= 0,
      `Insufficient ${p.name.toLowerCase()} stock. Available: ${qty(existing.g)} ${countText(existing.n, p.unit)}.`,
    );
    if (p.unit !== "kg")
      requireThat(
        (after.g === 0) === (after.n === 0),
        "The remaining count and weight must reach zero together.",
      );
    const price = process || count ? undefined : number(item.price!, 1, 10000000);
    return {
      id: p.id,
      name: p.name,
      unit: p.unit,
      g,
      n,
      price,
      amount: price ? amount(weight, price) : 0,
    };
  });
  const loss = process ? -sum(lines, (l) => l.g) : 0;
  requireThat(loss >= 0, "Output weight exceeds input. Weigh prepared meat and cuts separately.");
  return {
    key,
    ...at,
    kind,
    lines,
    loss,
    note,
    contact: contact?.id ?? "",
    party: contact?.name ?? (kind === "retail" ? "Walk-in customer" : "In-house"),
    amount: sum(lines, (l) => l.amount),
    ...(count ? { counted: { g: items[0].g, n: items[0].n } } : {}),
  };
}

export function updateShop(
  shop: Shop,
  a: Exclude<Action, { kind: "reset" }>,
  key: string = crypto.randomUUID(),
): Shop {
  let { products, contacts, entries } = shop;
  if (a.kind === "product") {
    const { id, group, unit, rates, minimum } = a.product;
    const name = clean(a.product.name);
    validName(products, id, name);
    const before = id ? find(products, id) : null;
    requireThat(
      Object.hasOwn(groups, group) && Object.hasOwn(units, unit),
      "Select a valid category and unit.",
    );
    if (before && entries.some((e) => e.lines.some((l) => l.id === id)))
      requireThat(
        group === before.group && unit === before.unit,
        "Category and counting unit are locked after the first movement.",
      );
    requireThat(
      group === "live"
        ? unit === "birds"
        : group === "liveGoat"
          ? unit === "goats"
          : unit === "pieces" || unit === "kg",
      "Invalid counting unit.",
    );
    const p = {
      id: id || key,
      name,
      unit,
      group,
      minimum: number(minimum),
      rates: {
        purchase: number(rates.purchase, 1, 10000000),
        wholesale: number(rates.wholesale, 1, 10000000),
        retail: number(rates.retail, 1, 10000000),
      },
    };
    products = before ? products.map((v) => (v.id === id ? p : v)) : [...products, p];
  } else if (a.kind === "contact") {
    const { id, supplier, prices } = a.contact;
    const name = clean(a.contact.name);
    requireThat(
      typeof supplier === "boolean" && (!id || supplier === find(contacts, id).supplier),
      "Check the contact type.",
    );
    validName(
      contacts.filter((c) => c.supplier === supplier),
      id,
      name,
    );
    const c: Contact = { id: id || key, supplier, name, prices: {} };
    const channels: Channel[] = supplier ? ["purchase"] : ["wholesale", "retail"];
    for (const p of products)
      for (const channel of channels) {
        const rate = prices[p.id]?.[channel];
        if (rate !== undefined) (c.prices[p.id] ??= {})[channel] = number(rate, 1, 10000000);
      }
    contacts = id ? contacts.map((v) => (v.id === id ? c : v)) : [...contacts, c];
  } else {
    entries = [...entries, post(shop, a, stamp(), key)];
  }
  return { ...shop, rev: shop.rev + 1, products, contacts, entries };
}

// Per-product closing stock can be checked in grams and in counted units.
// Never sum unlike counts such as birds and individual pieces.
export function reconcile(shop: Shop, day: string) {
  const opening = balances(shop.entries, shift(day, -1));
  const closing = balances(shop.entries, day);
  const bank = shop.entries.filter((e) => e.date === day);
  return shop.products.map((product) => {
    const changes = bank.flatMap((e) =>
      e.lines.filter((l) => l.id === product.id).map((l) => ({ kind: e.kind, line: l })),
    );
    function movements(field: keyof Qty) {
      const value = (k: Kind) => sum(changes, (c) => (c.kind === k ? c.line[field] : 0));
      return [
        opening[product.id]?.[field] ?? 0,
        value("purchase"),
        value("process"),
        -value("retail") - value("wholesale"),
        value("count"),
        closing[product.id]?.[field] ?? 0,
      ];
    }
    return { name: product.name, unit: product.unit, data: movements("g"), counts: movements("n") };
  });
}
