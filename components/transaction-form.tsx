import { canWrite } from "../lib/access";
import { useDisplay } from "./display";
import { useState } from "react";
import { ShoppingCart, ShoppingBag, Scissors, ClipboardCheck, Plus, X } from "lucide-react";
import { type EditorProps, Dialog, Actions, Qty } from "./common";
import {
  type Kind,
  type Channel,
  type Product,
  type Item,
  empty,
  isSale,
  priceFor,
  units,
  targets,
  scale,
  amount,
  sum,
  post,
} from "../lib/ledger";

type Row = { id: string; weight: string; count: string; rate: string | null };
const blank = (id = ""): Row => ({ id, weight: "", count: "", rate: null });
const tabs = [
  { kind: "retail", label: "Sale", icon: ShoppingBag },
  { kind: "purchase", label: "Purchase", icon: ShoppingCart },
  { kind: "process", label: "Process", icon: Scissors },
  { kind: "count", label: "Stock count", icon: ClipboardCheck },
] as const;

export function TransactionForm(props: EditorProps & { kind: Kind; product?: string }) {
  const { t, money, qty, productName, numeric } = useDisplay();
  const { shop, stock, close, save, busy, error } = props;
  const [kind, type] = useState(props.kind);
  const [party, choose] = useState("");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const find = (id: string) => shop.products.find((p) => p.id === id);
  const available = shop.products.filter((p) => targets(p.group).length > 0);
  function start(k: Kind, id?: string) {
    const main =
      id ||
      (k === "process"
        ? available.find((p) => stock[p.id]?.g)?.id || available[0]?.id
        : k === "wholesale"
          ? "live"
          : "");
    if (k === "process") return [blank(main), blank()];
    return [blank(main)];
  }
  const [rows, setRows] = useState<Row[]>(() => start(kind, props.product));
  const purchase = kind === "purchase",
    process = kind === "process",
    counting = kind === "count",
    trade = purchase || isSale(kind);
  const partner = shop.contacts.find((c) => c.id === party);
  const channel = kind as Channel;
  const main = find(rows[0].id);
  const before = stock[rows[0].id] ?? empty;
  const productsMade = shop.products.filter((p) => main && targets(main.group).includes(p.group));
  const price = (r: Row) =>
    r.rate !== null
      ? scale(r.rate, 100)
      : r.id && trade
        ? priceFor(find(r.id)!, partner, channel)
        : 0;
  const items: Item[] = rows.map((r) => ({
    id: r.id,
    g: scale(r.weight, 1000),
    n: +r.count,
    price: price(r),
  }));
  const produced = sum(items.slice(1), (l) => l.g);
  const lost = items[0].g - produced;
  const total = sum(items, (l) => amount(l.g, l.price || 0));
  function change(k: Kind) {
    if (kind === k) return;
    type(k);
    choose("");
    setProblem("");
    if (isSale(kind) && isSale(k)) {
      setRows(rows.map((r) => ({ ...r, rate: null })));
      return;
    }
    setRows(start(k));
    setNote("");
  }
  function edit(index: number, patch: Partial<Row>) {
    setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    setProblem("");
  }
  function selectProduct(index: number, id: string) {
    if (process && index === 0) setRows(start("process", id));
    else edit(index, blank(id));
  }
  function line(r: Row, i: number) {
    const p = find(r.id),
      balance = stock[r.id] ?? empty;
    const unit = p?.unit ?? "kg";
    const source = process && i === 0,
      output = process && i > 0;
    const candidates = source ? available : output ? productsMade : shop.products;
    const rate = p && trade ? priceFor(p, partner, channel) : 0;
    const override = p && partner?.prices[p.id]?.[channel] != null;
    const canRemove = output ? rows.length > 2 : trade && rows.length > 1;
    return (
      <div key={i} className="line-block">
        <div className="line-fields">
          <label className="prod-label">
            {t(source ? "Source product" : output ? "Output product" : "Product")}
            <select required value={r.id} onChange={(e) => selectProduct(i, e.target.value)}>
              <option value="">{t("Select product")}</option>
              {candidates.map((v) => (
                <option
                  key={v.id}
                  value={v.id}
                  disabled={rows.some((x, j) => j !== i && v.id === x.id)}
                >
                  {productName(v)}
                </option>
              ))}
            </select>
          </label>
          {unit !== "kg" && (
            <label>
              {t(units[unit])}
              <input
                aria-label={t(units[unit]) + " " + (i + 1)}
                type="number"
                min={counting ? 0 : 1}
                step="1"
                required
                inputMode="numeric"
                placeholder="0"
                value={r.count}
                onChange={(e) => edit(i, { count: e.target.value })}
              />
            </label>
          )}
          <label className="weight-label">
            {t(counting ? "Actual kg" : "Weight (kg)")}
            <input
              aria-label={t("Weight (kg)") + " " + numeric(i + 1)}
              required
              type="number"
              min={counting ? 0 : 0.001}
              max={10000}
              step=".001"
              inputMode="decimal"
              placeholder="0.00"
              value={r.weight}
              onChange={(e) => edit(i, { weight: e.target.value })}
            />
          </label>
          {trade && (
            <label>
              {t("Rs / kg")}
              <input
                aria-label={t("Rs / kg") + " " + numeric(i + 1)}
                required
                type="number"
                step=".01"
                inputMode="decimal"
                min=".01"
                max="100000"
                placeholder="0.00"
                value={r.rate !== null ? r.rate : p ? rate / 100 : ""}
                onChange={(e) => {
                  const v = e.target.value;
                  edit(i, { rate: v });
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          )}
          {canRemove && (
            <button
              className="icon-button remove"
              aria-label={t("Remove product") + " " + numeric(i + 1)}
              type="button"
              onClick={() => {
                setRows(rows.filter((_, j) => j !== i));
                setProblem("");
              }}
            >
              <X />
            </button>
          )}
        </div>
        {p && (
          <div className="between stock-hint">
            <small
              className={
                (source || isSale(kind)) && (balance.g < items[i].g || balance.n < items[i].n)
                  ? "warn"
                  : ""
              }
            >
              {t(counting ? "Expected" : "In stock")} · <Qty {...balance} unit={unit} />
              {trade && override && r.rate === null ? " · " + t("Custom rate") : ""}
            </small>
            {trade && <b>{money(amount(items[i].g, price(r)))}</b>}
          </div>
        )}
      </div>
    );
  }
  const validCount = rows[0].weight !== "" && main;
  const diff = items[0].g - before.g;
  const label = counting
    ? "Save stock count"
    : process
      ? "Save processing"
      : purchase
        ? "Save purchase"
        : "Save sale";
  return (
    <Dialog title={t("New transaction")} close={close} busy={busy} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const a = { kind, items, note, contact: party };
          try {
            post(shop, a, undefined, undefined, stock);
            setProblem("");
            save(a);
          } catch (err) {
            setProblem((err as Error).message);
          }
        }}
        onChange={() => setProblem("")}
      >
        <div className="dialog-body stack">
          <div className="tabs">
            {tabs
              .filter((tab) => canWrite(props.user, tab.kind))
              .map((tab) => (
                <button
                  type="button"
                  key={tab.kind}
                  className={
                    kind === tab.kind || (tab.kind === "retail" && isSale(kind)) ? "active" : ""
                  }
                  onClick={() => change(tab.kind)}
                >
                  <tab.icon />
                  {t(tab.label)}
                </button>
              ))}
          </div>
          {trade && (
            <div className="fields">
              {!purchase && (
                <label>
                  {t("Sale type")}
                  <select value={kind} onChange={(e) => change(e.target.value as Kind)}>
                    <option value="retail">{t("Retail")}</option>
                    <option value="wholesale">{t("Wholesale")}</option>
                  </select>
                </label>
              )}
              <label>
                {t(purchase ? "Supplier" : "Customer")}
                <select
                  required={kind !== "retail"}
                  value={party}
                  onChange={(e) => {
                    choose(e.target.value);
                    setRows(rows.map((r) => ({ ...r, rate: null })));
                  }}
                >
                  <option value="">
                    {t(
                      purchase
                        ? "Select supplier"
                        : kind === "retail"
                          ? "Walk-in customer"
                          : "Select customer",
                    )}
                  </option>
                  {shop.contacts
                    .filter((c) => c.supplier === purchase)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}
          {process && (
            <p className="hint">
              {t(
                "Enter the stock used, then weigh each output separately. Only include prepared meat that stays uncut.",
              )}
            </p>
          )}
          {counting && (
            <p className="hint">
              {t(
                "Enter the physical count. Hisab will record only the difference from the expected stock.",
              )}
            </p>
          )}
          {line(rows[0], 0)}
          {process && <h3>{t("Products made")}</h3>}
          {rows.slice(1).map((r, i) => line(r, i + 1))}
          {!counting &&
            rows.length < (process ? productsMade.length + 1 : shop.products.length) && (
              <button
                type="button"
                className="link add"
                onClick={() => setRows([...rows, blank()])}
              >
                <Plus />
                {t(process ? "Add output" : "Add product")}
              </button>
            )}
          <label>
            {t(counting ? "Reason" : "Note (optional)")}
            <input
              type="text"
              placeholder={t(counting ? "e.g. Evening stock check" : "Add a note")}
              maxLength={240}
              required={counting}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {trade ? (
            <div className="total">
              <span>{t(purchase ? "Purchase total" : "Sale total")}</span>
              <strong>{money(total)}</strong>
            </div>
          ) : process ? (
            <div className={"total yield" + (lost < 0 ? " invalid" : "")}>
              <div>
                {t("Input")}
                <b>{qty(items[0].g)}</b>
              </div>
              <div>
                {t("Output")}
                <b>{qty(produced)}</b>
              </div>
              <div>
                {t(lost < 0 ? "Over input" : "Processing loss")}
                <b>{qty(Math.abs(lost))}</b>
              </div>
            </div>
          ) : validCount ? (
            <div className="total">
              <span>{t("Adjustment")}</span>
              <strong>
                {diff > 0 ? "+" : ""}
                {qty(diff)}
                {main.unit !== "kg"
                  ? " · " +
                    (items[0].n - before.n > 0 ? "+" : "") +
                    numeric(items[0].n - before.n) +
                    " " +
                    t(main.unit)
                  : ""}
              </strong>
            </div>
          ) : null}
        </div>
        <Actions {...props} error={problem || error} text={label} />
      </form>
    </Dialog>
  );
}
