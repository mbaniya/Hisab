import { useDisplay } from "./display";
import { useState } from "react";
import { Wallet, ShoppingCart, Package, ChevronDown } from "lucide-react";
import { groups, summary, type Group, balances, dateInNepal, shift, sum } from "../lib/ledger";
import { StockArt } from "./stock-art";
import { Entries, type Context } from "./common";

// Monotone cubic interpolation keeps the curve inside each day's range.
function path(values: number[], max: number, w = 600, h = 200, base = 0) {
  const step = w / (values.length - 1);
  const y = values.map((v) => h - (h * (v - base)) / (max - base || 1));
  const slopes = y.map((v, i) =>
    i === 0
      ? y[1] - v
      : i === y.length - 1
        ? v - y[i - 1]
        : (v - y[i - 1]) * (y[i + 1] - v) <= 0
          ? 0
          : (2 * (v - y[i - 1]) * (y[i + 1] - v)) / (y[i + 1] - y[i - 1]),
  );
  let d = `M0 ${y[0]}`;
  for (let i = 1; i < values.length; i++) {
    d += ` C${step * (i - 2 / 3)} ${y[i - 1] + slopes[i - 1] / 3} ${step * (i - 1 / 3)} ${y[i] - slopes[i] / 3} ${step * i} ${y[i]}`;
  }
  return d;
}
function Spark({ id, data }: { id: string; data: number[] }) {
  const max = Math.max(...data),
    min = Math.min(...data);
  const range = max - min || 1;
  const curve = path(data, max + range * 0.08, 140, 52, min - range * 0.23);
  return (
    <svg viewBox="0 0 140 54" className="spark" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".22" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
        </linearGradient>
      </defs>
      <path d={curve + " L140 54 L0 54 Z"} fill={`url(#${id})`} />
      <path
        d={curve}
        fill="none"
        vectorEffect="non-scaling-stroke"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
type Day = ReturnType<typeof summary>;
function SalesChart({
  days,
  range,
  setRange,
}: {
  days: Day[];
  range: number;
  setRange: (v: number) => void;
}) {
  const { formatDate, money, t, numeric, np } = useDisplay();
  const [hover, setHover] = useState<number | null>(null);
  const peak = Math.max(100000, ...days.flatMap((d) => [d.retail, d.wholesale]));
  const exp = 10 ** Math.floor(Math.log10(peak / 4));
  const step = peak / (4 * exp);
  const max = 4 * exp * ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 10].find((v) => v >= step) ?? 10);
  const active = hover == null ? undefined : days[hover];
  const x = (index: number) => (index * 100) / (days.length - 1) + "%";
  return (
    <section className="panel chart-card">
      <div className="between">
        <h2>{t("Sales overview")}</h2>
        <label className="range">
          <select
            aria-label={t("Sales period")}
            value={range}
            onChange={(e) => {
              setRange(+e.target.value);
              setHover(null);
            }}
          >
            {[7, 14, 30].map((r) => (
              <option key={r} value={r}>
                {np ? "पछिल्ला " + numeric(r) + " दिन" : "Last " + r + " days"}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="legend">
        <span>{t("Retail")}</span>
        <span>{t("Wholesale")}</span>
      </div>
      <div
        className="plot"
        tabIndex={0}
        aria-label={t("Sales in rupees by day. Use the left and right keys for details.")}
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          setHover(
            Math.max(
              0,
              Math.min(
                days.length - 1,
                Math.round(((e.clientX - b.left) * (days.length - 1)) / b.width),
              ),
            ),
          );
        }}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            setHover(
              Math.max(0, Math.min(days.length - 1, (hover ?? 0) + (e.key === "ArrowLeft" ? -1 : 1))),
            );
          }
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ top: 100 - i * 25 + "%" }}>
            <span>
              {numeric(
                i
                  ? (max * i) / 400 >= 1000
                    ? (max * i) / 400000 + (np ? "ह" : "k")
                    : (max * i) / 400
                  : "0",
              )}
            </span>
          </div>
        ))}
        <svg className="chart-lines" viewBox="0 0 600 200" preserveAspectRatio="none">
          {(["retail", "wholesale"] as const).map((k, i) => {
            const d = path(
              days.map((v) => v[k]),
              max,
            );
            return (
              <g key={k} color={i ? "#6292e9" : "#f36b39"}>
                <defs>
                  <linearGradient id={k} x2="0" y2="1">
                    <stop stopColor="currentColor" stopOpacity={i ? 0.12 : 0.2} />
                    <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <path d={d + " L600 200 L0 200 Z"} fill={`url(#${k})`} />
                <path
                  d={d}
                  stroke="currentColor"
                  strokeWidth="2.6"
                  vectorEffect="non-scaling-stroke"
                  fill="none"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
        {days.map((d, i) => (
          <div className="plot-day" key={d.day} style={{ left: x(i) }}>
            {(range === 7 || hover === i) &&
              (["retail", "wholesale"] as const).map((k) => (
                <span
                  key={k}
                  className={"point " + k + (hover === i ? " hover" : "")}
                  style={{ top: 100 - (100 * d[k]) / max + "%" }}
                />
              ))}
            {(range === 7 ||
              i === 0 ||
              i === days.length - 1 ||
              [1, 2, 3, 4, 5].some((n) => i === Math.round((n * (range - 1)) / 6))) && (
              <span className="axis-label">{formatDate(d.day)}</span>
            )}
          </div>
        ))}
        {active && hover != null && (
          <div className="marker" style={{ left: x(hover) }}>
            <div className={"tip " + (hover >= days.length / 2 ? "tip-left" : "")}>
              <b>{formatDate(active.day, true)}</b>
              <span>
                {t("Retail")} <b>{money(active.retail)}</b>
              </span>
              <span>
                {t("Wholesale")} <b>{money(active.wholesale)}</b>
              </span>
              <span>
                {t("Total")} <b>{money(active.sales)}</b>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
export function Dashboard({ ctx }: { ctx: Context }) {
  const { t, qty, money, caption, countText, visible } = useDisplay();
  const { shop, day, go, open } = ctx;
  const [range, setRange] = useState(7);
  const days = Array.from({ length: Math.max(range, 14) }, (_, i) =>
    summary(shop.entries, shift(day, i + 1 - Math.max(range, 14))),
  );
  const now = days.at(-1)!;
  const last = days.slice(-14);
  const stock = balances(shop.entries, day);
  const total = sum(Object.values(stock), (q) => q.g);
  const inStock = shop.products.filter((p) => stock[p.id]?.g);
  const cards = [
    {
      title: "Total sales",
      value: money(now.sales),
      caption: caption(now.saleCount, "sales"),
      id: "sales",
      icon: Wallet,
      data: last.map((v) => v.sales),
    },
    {
      title: "Purchases",
      value: money(now.purchases),
      caption: caption(now.purchaseCount, "purchases"),
      id: "purchases",
      icon: ShoppingCart,
      data: last.map((v) => v.purchases),
    },
    {
      title: day === dateInNepal() ? "Stock on hand" : "Closing stock",
      value: qty(total),
      caption: caption(inStock.length, "products"),
      id: "stock",
      icon: Package,
      data: last.map((v) => sum(Object.values(balances(shop.entries, v.day)), (s) => s.g)),
    },
  ];
  return (
    <>
      <div className="metrics">
        {cards.map((c) => (
          <section className={"panel metric " + c.id} key={c.title}>
            <div className="metric-title">
              <span>
                <c.icon />
              </span>
              {t(c.title)}
            </div>
            <div className="metric-value">{c.value}</div>
            <div className="caption">{c.caption}</div>
            <Spark data={c.data} id={c.id} />
          </section>
        ))}
      </div>
      <div className="insights">
        <SalesChart days={days.slice(-range)} range={range} setRange={setRange} />
        <section className="panel stock-summary">
          <div className="between">
            <h2>{t("Stock summary")}</h2>
            {visible("Inventory") && (
              <button className="link" onClick={() => go("Inventory")}>
                {t("View all")}
              </button>
            )}
          </div>
          <div className="stock-list">
            {(Object.keys(groups) as Group[]).map((g) => {
              const products = inStock.filter((p) => p.group === g);
              const weight = sum(products, (p) => stock[p.id].g);
              const heads = sum(products, (p) => stock[p.id].n);
              if (!weight && g === "liveGoat") return null;
              return (
                <button
                  key={g}
                  className={"stock-item " + g}
                  disabled={!visible("Inventory")}
                  onClick={() => go("Inventory", g)}
                >
                  <StockArt group={g} />
                  <div>
                    <div className="between">
                      <span>{t(groups[g])}</span>
                      <b>
                        {(g === "live" || g === "liveGoat") && heads > 0 && (
                          <span className="bird-count">
                            {countText(heads, g === "live" ? "birds" : "goats")} ·{" "}
                          </span>
                        )}
                        {qty(weight)}
                      </b>
                    </div>
                    <div className="bar">
                      <div style={{ width: (weight * 100) / (total || 1) + "%" }} />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="section-head between">
          <h2>{t("Recent transactions")}</h2>
          {visible("Transactions") && (
            <button className="link" onClick={() => go("Transactions")}>
              {t("View all")}
            </button>
          )}
        </div>
        <Entries list={now.today.slice(-6).reverse()} open={open} />
      </section>
    </>
  );
}
