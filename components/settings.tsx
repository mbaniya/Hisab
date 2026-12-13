import {
  LayoutDashboard,
  ArrowLeftRight,
  Boxes,
  Scissors,
  ChartNoAxesCombined,
  Tags,
  Truck,
  UsersRound,
  Languages,
  CalendarDays,
  Check,
  CheckCircle2,
  PanelsTopLeft,
  Download,
  RotateCcw,
  PackageOpen,
  Database,
  ChevronDown,
} from "lucide-react";
import { pages, type Tab } from "../lib/preferences";
import { displayDate } from "../lib/calendar";
import { dateInNepal } from "../lib/ledger";
import { type Context } from "./common";
import { useDisplay, type PreferenceControls } from "./display";
import { ShopProfile } from "./account";
import { allowedPage } from "../lib/access";
import { exportShop } from "./operations";

export const navIcons = [
  LayoutDashboard,
  ArrowLeftRight,
  Boxes,
  Scissors,
  ChartNoAxesCombined,
  Tags,
  Truck,
  UsersRound,
];

export function SettingsPage({ ctx, controls }: { ctx: Context; controls: PreferenceControls }) {
  const { shop, open } = ctx;
  const { preferences: p, t, language, visible } = useDisplay();
  const { status, change, retry } = controls;
  const today = dateInNepal();
  function flip(tab: Tab) {
    const hidden = visible(tab) ? [...p.hidden, tab] : p.hidden.filter((x) => x !== tab);
    change({ ...p, hidden });
  }
  return (
    <>
      {status === "offline" || status === "failed" ? (
        <div className="error between" role="alert">
          {t(status === "offline" ? "Couldn’t load settings." : "Couldn’t save settings.")}
          <button className="link" onClick={retry}>
            {t("Retry")}
          </button>
        </div>
      ) : null}
      <ShopProfile />
      <div className="preference-grid">
        <section className="panel preference-card">
          <h2>
            <Languages />
            {t("Language")}
          </h2>
          <div className="option-pair" role="group" aria-label={t("Language")}>
            {(["en", "ne"] as const).map((l) => (
              <button
                key={l}
                lang={l}
                aria-pressed={l === language}
                onClick={() => change({ ...p, language: l })}
              >
                <span className="choice-mark">
                  <Check />
                </span>
                <b>{l === "en" ? "English" : "नेपाली"}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="panel preference-card">
          <h2>
            <CalendarDays />
            {t("Calendar")}
          </h2>
          <div className="option-pair" role="group" aria-label={t("Calendar")}>
            {(["AD", "BS"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={k === p.calendar}
                onClick={() => change({ ...p, calendar: k })}
              >
                <span className="choice-mark">
                  <Check />
                </span>
                <b>
                  {k} <span>{t(k === "AD" ? "Gregorian" : "Bikram Sambat")}</span>
                </b>
                <small>
                  {displayDate(today, k, language, true).split(" ").slice(0, 3).join(" ")}
                </small>
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="panel visibility-card">
        <div className="section-head between">
          <div>
            <h2>
              <PanelsTopLeft />
              {t("Page visibility")}
            </h2>
            <small>
              {t("Choose which pages appear in your menu. You can always return to Settings.")}
            </small>
          </div>
          <button
            className="link"
            disabled={!p.hidden.length}
            onClick={() => change({ ...p, hidden: [] })}
          >
            {t("Show all")}
          </button>
        </div>
        <div className="page-switches">
          {pages.map((label, i) => {
            if (!allowedPage(ctx.user.rights, label)) return null;
            const Icon = navIcons[i];
            return (
              <button
                key={label}
                role="switch"
                aria-checked={visible(label)}
                onClick={() => flip(label)}
              >
                <Icon />
                <span>{t(label)}</span>
                <span className="toggle-track" />
              </button>
            );
          })}
        </div>
      </section>
      <div className="settings-save" role="status">
        <CheckCircle2 />
        {t(
          status === "saving"
            ? "Saving…"
            : status === "saved"
              ? "Settings saved"
              : "Changes save automatically",
        )}
      </div>
      {ctx.user.role === "owner" && (
        <details className="panel data-settings">
          <summary className="section-head between">
            <h2>
              <Database />
              {t("Shop data")}
            </h2>
            <ChevronDown />
          </summary>
          <div className="stack">
            <p className="hint">
              {t("Prices are in Nepalese rupees per kg. Each day starts at midnight in Kathmandu.")}{" "}
              {t(
                shop.demo
                  ? "The initial transactions, suppliers and customers are fictional."
                  : "The product list and contacts start with fictional examples.",
              )}
            </p>
            <div className="row wrap">
              <button className="btn" onClick={() => exportShop(shop)}>
                <Download />
                {t("Download shop data (JSON)")}
              </button>
              <button className="btn" onClick={() => open({ view: "reset", demo: true })}>
                <RotateCcw />
                {t("Restore sample data")}
              </button>
              <button className="btn" onClick={() => open({ view: "reset", demo: false })}>
                <PackageOpen />
                {t("Start with zero stock")}
              </button>
            </div>
          </div>
        </details>
      )}
    </>
  );
}
