import { digits, displayDate } from "./calendar.ts";
import { type Preferences } from "./preferences.ts";
import { ne } from "./nepali.ts";
import {
  countText as originalCount,
  money as originalMoney,
  qty as originalQty,
  type Unit,
} from "./ledger.ts";

const sampleProducts: Record<string, string> = {
  live: "Live chicken",
  whole: "Prepared chicken",
  breast: "Boneless breast",
  leg: "Leg piece",
  wing: "Chicken wings",
  thigh: "Chicken thigh",
  liver: "Chicken liver",
  head: "Chicken head",
  feet: "Chicken feet",
  goat: "Goat meat",
  goatlive: "Live goat",
};
export function display(preferences: Preferences) {
  const { language, calendar } = preferences;
  const np = language === "ne";
  const numeric = (v: string | number) => digits(v, language);
  const t = (s: string) => (np && Object.hasOwn(ne, s) ? ne[s] : s);
  const productName = (p: { id: string; name: string }) =>
    sampleProducts[p.id] === p.name ? t(p.name) : p.name;
  const partyName = (entry: { party: string; contact: string }) =>
    entry.contact ? entry.party : t(entry.party);
  function formatTime(time: string) {
    const h = +time.slice(0, 2);
    const clock = (h % 12 || 12) + time.slice(2);
    if (!np) return clock + (h >= 12 ? " PM" : " AM");
    return (
      (h < 4 || h >= 20 ? "राति " : h < 12 ? "बिहान " : h < 17 ? "दिउँसो " : "साँझ ") + numeric(clock)
    );
  }
  function message(s: string) {
    if (!np) return s;
    if (s.startsWith("Check the weight and count for "))
      return "सामानको तौल र सङ्ख्या दुवै जाँच्नुहोस्।";
    if (s.startsWith("Insufficient ")) {
      const available = s.split("Available: ").at(-1)?.replace(/\.$/, "") || "";
      return (
        "पर्याप्त मौज्दात छैन। उपलब्ध परिमाण " +
        numeric(available.replace(/kg|birds?|goats?|pieces?/g, t)) +
        "।"
      );
    }
    if (s.endsWith(" saved")) return t(s.slice(0, -6)) + " दर्ता भयो।";
    return t(s);
  }
  return {
    preferences,
    language,
    calendar,
    np,
    numeric,
    t,
    productName,
    partyName,
    message,
    formatTime,
    visible: (tab: Preferences["hidden"][number]) => !preferences.hidden.includes(tab),
    formatDate: (iso: string, full = false) => displayDate(iso, calendar, language, full),
    countText: (n: number, u: Unit) => (np ? numeric(Math.abs(n)) + " " + t(u) : originalCount(n, u)),
    qty: (g: number) => numeric(originalQty(g).replace("kg", t("kg"))),
    money: (value: number) => numeric(originalMoney(value).replace("Rs", np ? "रु." : "Rs")),
    caption: (n: number, key: string) =>
      numeric(n) + " " + (np ? t(key) : n === 1 ? key.slice(0, -1) : key),
  };
}
