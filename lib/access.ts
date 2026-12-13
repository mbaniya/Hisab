import { balances, type Action, type Kind, type Shop, type Stock } from "./ledger.ts";
import type { Tab } from "./preferences.ts";

export const areas = ["sales", "purchases", "inventory", "catalog", "reports"] as const;
export const labels = {
  sales: "Sales",
  purchases: "Purchases",
  inventory: "Stock & processing",
  catalog: "Products & contacts",
  reports: "Reports",
};
export type Area = (typeof areas)[number];
export type Rights = Record<Area, 0 | 1 | 2>;
export type Role = "owner" | "admin" | "staff";
export const roleNames = { owner: "Super Admin", admin: "Admin", staff: "Staff" };
export const full: Rights = { sales: 2, purchases: 2, inventory: 2, catalog: 2, reports: 1 };
export const cashier: Rights = { sales: 2, purchases: 0, inventory: 0, catalog: 0, reports: 0 };
export type Member = {
  id: string;
  username: string;
  name: string;
  role: Role;
  rights: Rights;
  enabled: boolean;
  version: number;
  temporary: boolean;
  expires: number | null;
};
export type Profile = {
  name: string;
  phone: string;
  address: string;
  tax_id: string;
  version: number;
};
export type Account = { user: Member; profile: Profile; local: boolean };
export type Team = {
  members: Member[];
  activity: { actor: string; event: string; subject: string; at: string }[];
};
export type View = Shop & { onHand?: Stock };
export function validRights(rights: unknown): rights is Rights {
  if (!rights || typeof rights !== "object") return false;
  const r = rights as Rights;
  return (
    Object.keys(r).length === areas.length &&
    areas.every((k) => [0, 1, 2].includes(r[k])) &&
    r.reports < 2 &&
    areas.some((k) => r[k] > 0)
  );
}
export function allowedPage(r: Rights, tab: Tab) {
  switch (tab) {
    case "Overview":
      return !!(r.sales && r.purchases && r.inventory && r.reports);
    case "Transactions":
      return !!(r.sales || r.purchases);
    case "Inventory":
    case "Processing":
      return !!r.inventory;
    case "Reports":
      return !!r.reports;
    default:
      return !!r.catalog;
  }
}
export function areaFor(kind: Kind | "product" | "contact"): Area {
  switch (kind) {
    case "retail":
    case "wholesale":
      return "sales";
    case "purchase":
      return "purchases";
    case "count":
    case "process":
      return "inventory";
    case "product":
    case "contact":
      return "catalog";
  }
}
export function canWrite(member: Member, kind: Action["kind"]) {
  if (!member.enabled) return false;
  if (kind === "reset") return member.role === "owner";
  return member.rights[areaFor(kind)] === 2;
}

// Never ship unauthorized history or supplier costs to a sales-only client.
// Quantity checks for the editor use the current physical balance, independently
// of the subset of history a staff member is permitted to read.
export function projectShop(shop: Shop, r: Rights): View {
  const complete = r.sales && r.purchases && r.inventory;
  const needStock = r.inventory || r.sales === 2 || r.purchases === 2;
  const products =
    !needStock && !r.catalog
      ? []
      : shop.products.map((p) =>
          r.catalog
            ? p
            : {
                ...p,
                rates: {
                  purchase: r.purchases === 2 ? p.rates.purchase : 0,
                  wholesale: r.sales === 2 ? p.rates.wholesale : 0,
                  retail: r.sales === 2 ? p.rates.retail : 0,
                },
              },
        );
  return {
    rev: shop.rev,
    demo: shop.demo,
    products,
    contacts: shop.contacts.filter(
      (c) => r.catalog || (c.supplier ? r.purchases === 2 : r.sales === 2),
    ),
    entries: complete ? shop.entries : shop.entries.filter((e) => r[areaFor(e.kind)]),
    ...(!complete && needStock ? { onHand: balances(shop.entries) } : {}),
  };
}
