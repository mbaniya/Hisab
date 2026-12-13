import { lengths } from "./bs-months.ts";
import type { Calendar, Language } from "./preferences.ts";

const DAY = 86400000;
const epoch = Date.UTC(1943, 3, 14) / DAY;
const starts = [epoch];
for (const length of lengths.flat()) starts.push(starts[starts.length - 1] + length);

export const monthNames = {
  AD: {
    en: "January February March April May June July August September October November December".split(
      " ",
    ),
    ne: "जनवरी फेब्रुअरी मार्च अप्रिल मे जुन जुलाई अगस्ट सेप्टेम्बर अक्टोबर नोभेम्बर डिसेम्बर".split(
      " ",
    ),
  },
  BS: {
    en: "Baisakh Jestha Asar Shrawan Bhadra Ashwin Kartik Mangsir Poush Magh Falgun Chaitra".split(
      " ",
    ),
    ne: "वैशाख जेठ असार साउन भदौ असोज कात्तिक मंसिर पुस माघ फागुन चैत".split(" "),
  },
};
const short = {
  AD: {
    en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
    ne: "जन फेब मार्च अप्रि मे जुन जुल अग सेप अक्ट नोभ डिस".split(" "),
  },
  BS: {
    en: "Bai Jes Asa Shr Bha Ash Kar Man Pou Mag Fal Cha".split(" "),
    ne: "वैशाख जेठ असार साउन भदौ असोज कात्तिक मंसिर पुस माघ फागुन चैत".split(" "),
  },
};
export type CivilDay = { year: number; month: number; day: number };
export const digits = (value: string | number, lang: Language) =>
  lang === "ne" ? String(value).replace(/\d/g, (c) => "०१२३४५६७८९"[+c]) : String(value);
export function inBSRange(iso: string) {
  const n = Date.parse(iso) / DAY;
  return n >= epoch && n < starts[starts.length - 1];
}
// Work with UTC day numbers, never the device's local midnight.
export function splitDay(iso: string, calendar: Calendar): CivilDay {
  const [year, month, day] = iso.split("-").map(Number);
  if (calendar === "AD") return { year, month, day };
  if (!inBSRange(iso)) throw new RangeError("Date outside the BS table");
  const n = Date.parse(iso) / DAY;
  let lo = 0,
    hi = starts.length - 1;
  while (hi - lo > 1) {
    const middle = (lo + hi) >> 1;
    if (starts[middle] <= n) lo = middle;
    else hi = middle;
  }
  return { year: 2000 + Math.floor(lo / 12), month: (lo % 12) + 1, day: n - starts[lo] + 1 };
}
export function daysInMonth(year: number, month: number, calendar: Calendar) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return 0;
  return calendar === "BS"
    ? (lengths[year - 2000]?.[month - 1] ?? 0)
    : new Date(Date.UTC(year, month, 0)).getUTCDate();
}
export function isoDay({ year, month, day }: CivilDay, calendar: Calendar) {
  if (!Number.isInteger(day) || day < 1 || day > daysInMonth(year, month, calendar))
    throw new RangeError("Invalid calendar date");
  const time =
    calendar === "BS"
      ? (starts[(year - 2000) * 12 + month - 1] + day - 1) * DAY
      : Date.UTC(year, month - 1, day);
  return new Date(time).toISOString().slice(0, 10);
}
export function displayDate(iso: string, calendar: Calendar, lang: Language, full = false) {
  const actual = calendar === "BS" && !inBSRange(iso) ? "AD" : calendar;
  const { year, month, day } = splitDay(iso, actual);
  const name = (full ? monthNames : short)[actual][lang][month - 1];
  const era = lang === "ne" ? (actual === "BS" ? "वि.सं." : "ई.सं.") : actual;
  return digits(`${day} ${name}${full ? " " + year + " " + era : ""}`, lang);
}

// Reporting is always based on Nepal civil days. Display switches never move
// an entry across the Shrawan boundary.
export function fiscalYear(iso: string) {
  const bs = splitDay(iso, "BS");
  return bs.year - (bs.month < 4 ? 1 : 0);
}
export function fiscalLabel(year: number) {
  return year + "/" + String((year + 1) % 100).padStart(2, "0");
}
export function fiscalDates(year: number) {
  const first = isoDay({ year, month: 4, day: 1 }, "BS");
  const last = isoDay({ year: year + 1, month: 3, day: daysInMonth(year + 1, 3, "BS") }, "BS");
  return { first, last };
}
