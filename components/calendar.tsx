import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { dateInNepal, shift } from "../lib/ledger";
import { daysInMonth, isoDay, monthNames, splitDay, inBSRange } from "../lib/calendar";
import { useDisplay } from "./display";
export function DayPicker({
  day,
  setDay,
  all = false,
}: {
  day: string;
  setDay: (s: string) => void;
  all?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, toggle] = useState(false);
  const { calendar, language, np, numeric, t, formatDate } = useDisplay();
  const today = dateInNepal();
  const selected = day || today;
  const system = calendar === "BS" && !inBSRange(today) ? "AD" : calendar;
  const [cursor, move] = useState(() => splitDay(selected, system));
  const { year, month } = cursor;
  const first = isoDay({ year, month, day: 1 }, system);
  const earliest = "2000-01-01";
  const start = splitDay(earliest, system),
    end = splitDay(today, system);
  const minMonth = year === start.year ? start.month : 1;
  const maxMonth = year === end.year ? end.month : 12;
  const days = daysInMonth(year, month, system);
  const offset = new Date(first + "T00:00:00Z").getUTCDay();
  function pick(d: string) {
    setDay(d);
    toggle(false);
  }
  function changeYear(y: number) {
    const m = Math.min(
      y === end.year ? end.month : 12,
      Math.max(y === start.year ? start.month : 1, month),
    );
    move({ year: y, month: m, day: 1 });
  }
  useEffect(() => {
    function hide(e: Event) {
      if (!ref.current?.contains(e.target as Node)) toggle(false);
    }
    document.addEventListener("pointerdown", hide);
    return () => document.removeEventListener("pointerdown", hide);
  }, []);
  return (
    <div
      className="date-picker"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <button
        className="btn date-btn"
        aria-expanded={show}
        onClick={() => {
          move(splitDay(selected, system));
          toggle(!show);
        }}
      >
        <CalendarDays />
        {!day ? (
          t("All dates")
        ) : (
          <span>
            {day === today && <span className="today">{t("Today")}, </span>}
            {formatDate(day, true)}
          </span>
        )}
        <ChevronDown />
      </button>
      {show && (
        <div className="calendar-popup panel" role="group" aria-label={t("Choose date")}>
          <div className="month-nav">
            <button
              aria-label={t("Previous month")}
              disabled={first <= earliest}
              onClick={() => move(splitDay(shift(first, -1), system))}
            >
              <ChevronLeft />
            </button>
            <select
              aria-label={t("Month")}
              value={month}
              onChange={(e) => move({ year, month: +e.target.value, day: 1 })}
            >
              {monthNames[system][language].map((label, i) => (
                <option key={i} disabled={i + 1 < minMonth || i + 1 > maxMonth} value={i + 1}>
                  {label}
                </option>
              ))}
            </select>
            <select aria-label={t("Year")} value={year} onChange={(e) => changeYear(+e.target.value)}>
              {Array.from({ length: end.year - start.year + 1 }, (_, i) => end.year - i).map((y) => (
                <option key={y} value={y}>
                  {numeric(y)}
                </option>
              ))}
            </select>
            <button
              aria-label={t("Next month")}
              disabled={shift(first, days) > today}
              onClick={() => move(splitDay(shift(first, days), system))}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="calendar-grid">
            {(np ? "आइत सोम मङ्गल बुध बिही शुक्र शनि" : "Su Mo Tu We Th Fr Sa").split(" ").map((d) => (
              <small key={d}>{d}</small>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const iso = shift(first, i);
              return (
                <button
                  key={iso}
                  style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                  aria-label={formatDate(iso, true)}
                  aria-pressed={iso === day}
                  aria-current={iso === today ? "date" : undefined}
                  disabled={iso < earliest || iso > today}
                  onClick={() => pick(iso)}
                >
                  {numeric(i + 1)}
                </button>
              );
            })}
          </div>
          <div className="quick-dates">
            {all && <button onClick={() => pick("")}>{t("All dates")}</button>}
            <button onClick={() => pick(shift(today, -1))}>{t("Yesterday")}</button>
            <button onClick={() => pick(today)}>{t("Today")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
