export const pages = [
  "Overview",
  "Transactions",
  "Inventory",
  "Processing",
  "Reports",
  "Products",
  "Suppliers",
  "Customers",
] as const;
export type Tab = (typeof pages)[number];
export type Page = Tab | "Settings";
export type Language = "en" | "ne";
export type Calendar = "AD" | "BS";
export type Preferences = { language: Language; calendar: Calendar; hidden: Tab[] };
export const defaults: Preferences = { language: "en", calendar: "AD", hidden: [] };

export function validPreferences(p: unknown): p is Preferences {
  if (!p || typeof p !== "object") return false;
  const { language, calendar, hidden } = p as Preferences;
  return (
    (language === "en" || language === "ne") &&
    (calendar === "BS" || calendar === "AD") &&
    Array.isArray(hidden) &&
    hidden.length <= pages.length &&
    hidden.every((v) => pages.includes(v)) &&
    new Set(hidden).size === hidden.length
  );
}
export function landing(p: Preferences): Page {
  return pages.find((tab) => !p.hidden.includes(tab)) ?? "Settings";
}
export function pageFromHash(hash: string, p: Preferences): Page {
  const key = hash.replace(/^#/, "").toLowerCase();
  return key === "settings"
    ? "Settings"
    : (pages.find((tab) => tab.toLowerCase() === key && !p.hidden.includes(tab)) ?? landing(p));
}
