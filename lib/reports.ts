import { fiscalDates, splitDay } from "./calendar.ts";
import { balances, reconcile, summary, sum, shift, type Shop, type Entry } from "./ledger.ts";

function totalStock(entries: Entry[], through: string) {
  return sum(Object.values(balances(entries, through)), (b) => b.g);
}
export function fiscalReport(shop: Shop, year: number) {
  const { first, last } = fiscalDates(year);
  const monthly = Array.from({ length: 12 }, (_, i) => ({
    month: ((i + 3) % 12) + 1,
    year: year + (i >= 9 ? 1 : 0),
    retail: 0,
    wholesale: 0,
    purchase: 0,
    sales: 0,
    bills: 0,
  }));
  for (const e of shop.entries) {
    if (e.date < first || e.date > last || e.kind === "process" || e.kind === "count") continue;
    const row = monthly[(splitDay(e.date, "BS").month + 8) % 12];
    row[e.kind] += e.amount;
    if (e.kind !== "purchase") {
      row.sales += e.amount;
      row.bills++;
    }
  }
  return {
    first,
    last,
    year,
    monthly,
    opening: totalStock(shop.entries, shift(first, -1)),
    closing: totalStock(shop.entries, last),
    retail: sum(monthly, (m) => m.retail),
    wholesale: sum(monthly, (m) => m.wholesale),
    purchases: sum(monthly, (m) => m.purchase),
    sales: sum(monthly, (m) => m.sales),
    bills: sum(monthly, (m) => m.bills),
  };
}
export function dailyReport(shop: Shop, day: string) {
  const { today, ...totals } = summary(shop.entries, day);
  return {
    ...totals,
    loss: sum(today, (e) => e.loss),
    checks: today.filter((e) => e.kind === "count").length,
    rows: reconcile(shop, day).map((row, i) => ({ ...row, id: shop.products[i].id })),
  };
}
export type DailyReport = ReturnType<typeof dailyReport>;
export type FiscalReport = ReturnType<typeof fiscalReport>;
