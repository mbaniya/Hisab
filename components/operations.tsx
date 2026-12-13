import { useDisplay } from "./display";
import { useState } from "react";
import { ClipboardCheck, Scissors, Download } from "lucide-react";
import {
  type Group,
  type Kind,
  type Shop,
  kinds,
  groups,
  reconcile,
  summary,
  sum,
  empty,
  targets,
} from "../lib/ledger";
import { type Context, Entries, Qty } from "./common";
import { StockArt } from "./stock-art";
import { SearchBox } from "./catalog";

export function History({ ctx, processing = false }: { ctx: Context; processing?: boolean }) {
  const { t, np, numeric, productName, partyName } = useDisplay();
  const { shop, day, open, stock } = ctx;
  const [kind, filter] = useState<Kind | "">(processing ? "process" : "");
  const [query, search] = useState("");
  const [limit, more] = useState(35);
  const list = shop.entries
    .filter(
      (e) =>
        (!day || e.date === day) &&
        (!kind || e.kind === kind) &&
        [e.party, partyName(e), e.note, ...e.lines.flatMap((l) => [l.name, productName(l)])]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .reverse();
  return (
    <>
      {processing && (
        <section className="panel">
          <div className="section-head">
            <h2>{t("Available to process")}</h2>
            <small>
              {t(
                "Use live stock for dressing or split prepared chicken into cuts. Each batch records its weight loss.",
              )}
            </small>
          </div>
          <div className="sources">
            {shop.products
              .filter((p) => targets(p.group).length > 0)
              .map((p) => {
                const b = stock[p.id] || empty;
                return (
                  <button
                    key={p.id}
                    disabled={!b.g}
                    onClick={() => open({ view: "order", kind: "process", product: p.id })}
                  >
                    <StockArt group={p.group} />
                    <span className="grow">
                      <b>{productName(p)}</b>
                      <small>
                        <Qty {...b} unit={p.unit} />
                      </small>
                    </span>
                    <Scissors size={18} />
                  </button>
                );
              })}
          </div>
        </section>
      )}
      <section className="panel">
        <div className="section-head between wrap">
          {processing && <h2>{t("Batch history")}</h2>}
          <SearchBox
            value={query}
            set={(v) => {
              search(v);
              more(35);
            }}
            placeholder={t(processing ? "Search batches" : "Search transactions")}
          />
          {!processing && (
            <select
              className="filter"
              aria-label={t("Transaction type")}
              value={kind}
              onChange={(e) => {
                filter(e.target.value as Kind);
                more(35);
              }}
            >
              <option value="">{t("All types")}</option>
              {Object.entries(kinds).map(([k, name]) => (
                <option value={k} key={k}>
                  {t(name)}
                </option>
              ))}
            </select>
          )}
        </div>
        <Entries list={list.slice(0, limit)} open={open} dates={!day} />
        {list.length > limit && (
          <div className="section-head">
            <button className="link" onClick={() => more(limit + 35)}>
              {np
                ? "थप हेर्नुहोस् (" + numeric(list.length - limit) + " बाँकी)"
                : "Show more (" + (list.length - limit) + " remaining)"}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
export function Inventory({ ctx, group }: { ctx: Context; group?: Group }) {
  const { t, qty, productName } = useDisplay();
  const { shop, stock, open } = ctx;
  const [category, filter] = useState(group ?? "");
  const [query, search] = useState("");
  const products = shop.products.filter(
    (p) =>
      (!category || p.group === category) &&
      (p.name + " " + productName(p)).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="panel">
      <div className="section-head between wrap">
        <SearchBox value={query} set={search} placeholder={t("Search inventory")} />
        <select
          className="filter"
          aria-label={t("Category")}
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{t("All categories")}</option>
          {Object.entries(groups).map(([k, name]) => (
            <option value={k} key={k}>
              {t(name)}
            </option>
          ))}
        </select>
        <b>
          {qty(sum(products, (p) => stock[p.id]?.g || 0))} {t("in stock")}
        </b>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Product")}</th>
              <th>{t("Category")}</th>
              <th>{t("On hand")}</th>
              <th>{t("Status")}</th>
              <th className="right">{t("Stock count")}</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const b = stock[p.id] ?? empty;
              return (
                <tr key={p.id}>
                  <td>
                    <div className="row strong">
                      <StockArt group={p.group} />
                      {productName(p)}
                    </div>
                  </td>
                  <td>{t(groups[p.group])}</td>
                  <td>
                    <Qty {...b} unit={p.unit} />
                  </td>
                  <td>
                    <span
                      className={"badge " + (!b.g ? "neutral" : b.g <= p.minimum ? "warning" : "retail")}
                    >
                      {t(!b.g ? "Out of stock" : b.g <= p.minimum ? "Low stock" : "In stock")}
                    </span>
                  </td>
                  <td className="right">
                    <button
                      className="link"
                      onClick={() => open({ view: "order", kind: "count", product: p.id })}
                    >
                      <ClipboardCheck />
                      {t("Reconcile")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!products.length && <div className="empty">{t("No matching products.")}</div>}
      </div>
    </section>
  );
}

function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportShop(shop: Shop) {
  download("hisab-shop.json", JSON.stringify(shop, null, 2), "application/json");
}
export function Report({ ctx }: { ctx: Context }) {
  const { t, money, qty, productName, formatDate, numeric, language, calendar } = useDisplay();
  const { shop, day } = ctx;
  const daily = summary(shop.entries, day);
  const bank = daily.today;
  const loss = sum(bank, (e) => e.loss);
  const rows = reconcile(shop, day).map((row, i) => ({ ...row, name: productName(shop.products[i]) }));
  const headings = ["Product", "Opening", "Received", "Processing ±", "Sold", "Count ±", "Closing"].map(
    t,
  );
  const total = headings.slice(1).map((_, i) => sum(rows, (v) => v.data[i]));
  function csv() {
    const data = [
      [t("Hisab"), formatDate(day, true)],
      [t("Retail (Rs)"), daily.retail / 100],
      [t("Wholesale (Rs)"), daily.wholesale / 100],
      [t("Sales (Rs)"), daily.sales / 100],
      [t("Purchases (Rs)"), daily.purchases / 100],
      [t("Processing loss (kg)"), loss / 1000],
      [],
      [t("All weights in kg")],
      headings,
      ...rows.map((r) => [r.name, ...r.data.map((g) => g / 1000)]),
      [t("Total"), ...total.map((g) => g / 1000)],
      [],
      [t("Unit counts")],
      headings,
      ...rows.filter((r) => r.unit !== "kg").map((r) => [r.name + " (" + t(r.unit) + ")", ...r.counts]),
    ];
    download(
      "Hisab-" + (calendar === "BS" ? formatDate(day, true).replaceAll(" ", "-") : day) + ".csv",
      (language === "ne" ? "\uFEFF" : "") +
        data
          .map((row) =>
            row
              .map(
                (v) =>
                  '"' +
                  (typeof v === "string" && /^[=+@-]/.test(v) ? "'" : "") +
                  String(v).replaceAll('"', '""') +
                  '"',
              )
              .join(","),
          )
          .join("\r\n"),
      "text/csv;charset=utf-8",
    );
  }
  return (
    <>
      <section className="panel">
        <div className="between section-head wrap">
          <h2>
            {t("Daily totals")} · {formatDate(day, true)}
          </h2>
          <button className="btn" onClick={csv}>
            <Download />
            {t("Export CSV")}
          </button>
        </div>
        <div className="numbers">
          {[
            ["Retail", daily.retail],
            ["Wholesale", daily.wholesale],
            ["Total sales", daily.sales],
            ["Purchases", daily.purchases],
          ].map(([label, v]) => (
            <div key={label}>
              <small>{t(String(label))}</small>
              <h2>{money(+v)}</h2>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="section-head">
          <h2>{t("Stock reconciliation")}</h2>
          <small>
            {t(
              "Weights in kg with counts underneath. Processing shows outputs minus inputs. Count adjustments reflect physical checks.",
            )}
          </small>
        </div>
        <div className="table-wrap">
          <table className="report">
            <thead>
              <tr>
                {headings.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...rows, { name: t("Total (kg)"), data: total, counts: [], unit: "kg" }].map(
                ({ name, data, unit, counts }, i) => (
                  <tr key={i}>
                    <td className="strong">
                      {name}
                      {unit !== "kg" && (
                        <small>
                          {t("kg")} / {t(unit)}
                        </small>
                      )}
                    </td>
                    {data.map((g, j) => (
                      <td key={j}>
                        {g > 0 && (j === 2 || j === 4) ? "+" : ""}
                        {numeric(g / 1000)}
                        {unit !== "kg" && (
                          <small>
                            {counts[j] > 0 && (j === 2 || j === 4) ? "+" : ""}
                            {numeric(counts[j])}
                          </small>
                        )}
                      </td>
                    ))}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
        <div className="section-head between wrap">
          <span>
            {t("Processing loss")} · <b>{qty(loss)}</b>
          </span>
          <span>
            {t("Physical checks")} · <b>{numeric(bank.filter((e) => e.kind === "count").length)}</b>
          </span>
        </div>
      </section>
    </>
  );
}
