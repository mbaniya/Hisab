"use client";
import { useState, useEffect, useRef } from "react";
import {
  ShieldCheck,
  Plus,
  Store,
  Settings,
  Menu,
  X,
  CheckCircle2,
  ClipboardCheck,
} from "lucide-react";
import { type Group, type Action, balances, dateInNepal, kinds } from "../lib/ledger";
import { type Modal, type Context, Details, Dialog, Actions } from "../components/common";
import { Dashboard } from "../components/dashboard";
import { TransactionForm } from "../components/transaction-form";
import { Catalog, ContactForm, ProductForm } from "../components/catalog";
import { Inventory, History, Report } from "../components/operations";

import { DisplayProvider, useDisplay, type PreferenceControls } from "../components/display";
import { SettingsPage, navIcons } from "../components/settings";
import { previewId, endpointUrl } from "../lib/client";
import { AccountGate, useAccount } from "../components/account";
import { TeamPage } from "../components/team";
import { canWrite, type View } from "../lib/access";
import { fiscalLabel, fiscalYear } from "../lib/calendar";
import { DayPicker } from "../components/calendar";
import { pages, landing, pageFromHash, type Page } from "../lib/preferences";
const buttons = [
  "New transaction",
  "New transaction",
  "Reconcile stock",
  "New batch",
  "",
  "Add product",
  "Add supplier",
  "Add customer",
];
export default function Hisab() {
  return (
    <AccountGate>
      <Workspace />
    </AccountGate>
  );
}
function Workspace() {
  const { user } = useAccount();
  return (
    <DisplayProvider rights={user.rights}>
      {(controls) => <ShopApp controls={controls} />}
    </DisplayProvider>
  );
}

function ShopApp({ controls }: { controls: PreferenceControls }) {
  const { preferences: chosen, visible, t, message, numeric } = useDisplay();
  const { user, profile } = useAccount();
  const preferences = { ...chosen, hidden: pages.filter((p) => !visible(p)) };
  const owner = user.role === "owner";
  const [period, setPeriod] = useState(0);
  const home = landing(preferences);
  const [hash, setHash] = useState("");
  const page = owner && hash === "#users" ? "Users" : pageFromHash(hash, preferences);
  const workspace = pages.slice(0, 5).find(visible);
  const manage = pages.slice(5).find(visible);
  useEffect(() => {
    const sync = () => {
      setHash(location.hash);
      toggle(false);
      setGroup(undefined);
      show(null);
      window.scrollTo(0, 0);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [shop, setShop] = useState<View>();
  const [loadError, setLoadError] = useState(false);

  const [drawer, toggle] = useState(false);
  const [group, setGroup] = useState<Group>();
  const [selected, setSelected] = useState<string | null>(null);
  const [today, updateDay] = useState(dateInNepal);
  // "All dates" is only a valid selection on a history screen.
  const day =
    selected === "" && page !== "Transactions" && page !== "Processing"
      ? today
      : (selected ?? today);
  const [dialog, show] = useState<Modal | null>(null);
  const [busy, wait] = useState(false);
  const [error, setError] = useState("");
  const [toast, notify] = useState("");
  const saving = useRef(false);

  async function refresh() {
    try {
      const r = await fetch(endpointUrl("shop"), { cache: "no-store" });
      if (r.status === 401) window.dispatchEvent(new Event("hisab-expired"));
      if (!r.ok) throw new Error();
      const data: View = await r.json();
      setShop((prev) => (prev && prev.rev >= data.rev ? prev : data));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }
  useEffect(() => {
    refresh();
    const id = setInterval(() => updateDay(dateInNepal()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const focus = () => {
      if (!dialog && !saving.current) {
        refresh();
        updateDay(dateInNepal());
      }
    };
    window.addEventListener("focus", focus);
    return () => window.removeEventListener("focus", focus);
  }, [dialog]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => notify(""), 3000);
    return () => clearTimeout(id);
  }, [toast]);
  function go(p: Page | "Users", g?: Group) {
    setGroup(g);
    if (p !== "Settings" && p !== "Users" && !visible(p)) p = home;
    const target = "#" + p.toLowerCase();
    if (location.hash !== target) window.history.pushState(null, "", target);
    setHash(target);
    toggle(false);
    if (selected === "" && !["Transactions", "Processing", "Settings"].includes(p))
      setSelected(null);
    window.scrollTo(0, 0);
  }
  function open(v: Modal) {
    if (v.view !== "detail" && !canWrite(user, v.view === "order" ? v.kind : v.view)) return;
    setError("");
    show(v);
    toggle(false);
  }
  function close() {
    if (!saving.current) {
      show(null);
      setError("");
    }
  }
  if (!shop || controls.status === "loading")
    return (
      <div className="loading">
        <img src="/favicon.svg" width="44" height="44" alt="" />
        {loadError ? (
          <>
            <p>{t("Couldn’t load your shop.")}</p>
            <button className="btn" onClick={refresh}>
              {t("Try again")}
            </button>
          </>
        ) : (
          t("Opening Hisab…")
        )}
      </div>
    );
  const ctx: Context = {
    shop,
    day,
    user,
    stock: shop.onHand ?? balances(shop.entries),
    setDay: (d) => setSelected(d === today ? null : d),
    go,
    open,
  };
  async function save(action: Action) {
    if (saving.current || !shop) return;
    if (previewId()) {
      setError("Preview only. Changes aren’t saved.");
      return;
    }
    saving.current = true;
    wait(true);
    setError("");
    try {
      const response = await fetch(endpointUrl("shop"), {
        method: "POST",
        headers: { "content-type": "application/json", "x-hisab": "1" },
        body: JSON.stringify({ rev: shop.rev, action }),
      });
      if (response.status === 401) window.dispatchEvent(new Event("hisab-expired"));
      const result = (await response.json()) as View & { error?: string };
      if (!response.ok) {
        setError(result.error || "Unable to save. Check the details.");
        return;
      }
      setShop(result);
      show(null);
      setLoadError(false);
      setSelected(null);
      updateDay(dateInNepal());
      if (action.kind === "reset") go(home);
      notify(
        action.kind === "reset"
          ? action.demo
            ? "Sample shop restored"
            : "Empty shop ready"
          : action.kind === "product"
            ? "Product saved"
            : action.kind === "contact"
              ? "Contact and prices saved"
              : kinds[action.kind] + " saved",
      );
    } catch {
      setError("Connection interrupted. Refresh to check if your entry was saved.");
    } finally {
      saving.current = false;
      wait(false);
    }
  }
  const props = { ...ctx, save, close, error, busy };
  const inventory = page === "Inventory",
    processing = page === "Processing",
    history = page === "Transactions";
  const hasDay = page === "Overview" || history || processing || (page === "Reports" && !period);
  const firstKind = inventory
    ? "count"
    : processing
      ? "process"
      : user.rights.sales === 2
        ? "retail"
        : user.rights.purchases === 2
          ? "purchase"
          : "process";
  const writable =
    page === "Products" || page === "Suppliers" || page === "Customers"
      ? user.rights.catalog === 2
      : history
        ? user.rights.sales === 2 || user.rights.purchases === 2
        : canWrite(user, firstKind);
  const action =
    !writable || page === "Users" || page === "Settings" ? "" : buttons[pages.indexOf(page)];
  function primary() {
    if (page === "Products") open({ view: "product" });
    else if (page === "Suppliers" || page === "Customers")
      open({ view: "contact", supplier: page === "Suppliers" });
    else open({ view: "order", kind: firstKind });
  }
  return (
    <div className="app">
      {drawer && (
        <button
          className="shade"
          onClick={() => toggle(false)}
          aria-label={t("Dismiss navigation")}
        />
      )}
      <aside className={drawer ? "shown" : ""}>
        <div className="brand-row">
          <button className="brand" onClick={() => go(home)}>
            <img src="/favicon.svg" width={37} height={37} alt="" />
            {t("Hisab")}
          </button>
          <button
            className="mobile icon-button"
            aria-label={t("Close navigation")}
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        <nav>
          {pages.map((p, i) => {
            if (!visible(p)) return null;
            const Icon = navIcons[i];
            return (
              <div key={p}>
                {(p === workspace || p === manage) && (
                  <div className="nav-title">{t(p === workspace ? "Workspace" : "Manage")}</div>
                )}
                <button aria-current={p === page ? "page" : undefined} onClick={() => go(p)}>
                  <Icon />
                  {t(p)}
                </button>
              </div>
            );
          })}
          <div className="nav-settings">
            {owner && (
              <button
                aria-current={page === "Users" ? "page" : undefined}
                onClick={() => go("Users")}
              >
                <ShieldCheck />
                {t("Users & access")}
              </button>
            )}
            <button
              aria-current={page === "Settings" ? "page" : undefined}
              onClick={() => go("Settings")}
            >
              <Settings />
              {t("Settings")}
            </button>
          </div>
        </nav>
        <div className="aside-bottom">
          <img className="store-art" src="/shop.svg" alt="" />
          <button
            className="shop-profile"
            aria-label={t("Shop settings")}
            onClick={() => go("Settings")}
          >
            <span className="store-mark">
              <Store />
            </span>
            <div className="grow">
              <b>{profile.name === "Demo shop" && !shop.demo ? t("My shop") : t(profile.name)}</b>
              <small>{t(shop.demo ? "Sample data" : "Kathmandu · NPR")}</small>
            </div>
            <Settings />
          </button>
        </div>
      </aside>
      <main>
        <div className="mobile-bar">
          <button
            className="icon-button"
            aria-label={t("Open navigation")}
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <button className="brand" onClick={() => go(home)}>
            <img src="/favicon.svg" width="30" height="30" alt="" />
            {t("Hisab")}
          </button>
          <button
            className="icon-button"
            onClick={() => go("Settings")}
            aria-label={t("Shop settings")}
          >
            <Settings />
          </button>
        </div>
        <div className="content">
          {previewId() && (
            <div className="preview-bar between wrap" role="status">
              <div>
                <b>
                  {t("Viewing as")} {user.name}
                </b>
                <small>{t("Preview only. Changes aren’t saved.")}</small>
              </div>
              <button className="btn" onClick={() => location.assign("/#users")}>
                {t("Exit preview")}
              </button>
            </div>
          )}
          <header>
            <div className="heading-block">
              <h1>{t(page === "Users" ? "Users & access" : page)}</h1>
              {page === "Overview" && (
                <small>
                  {t(profile.name)} · {t("FY")} {numeric(fiscalLabel(fiscalYear(day)))}
                </small>
              )}
            </div>
            <div className="controls">
              {hasDay && <DayPicker day={day} setDay={ctx.setDay} all={history || processing} />}
              {action && (
                <button className="btn primary" onClick={primary}>
                  {inventory ? <ClipboardCheck /> : <Plus />}
                  {t(action)}
                </button>
              )}
            </div>
          </header>
          {loadError && (
            <p className="error">
              {t("Couldn’t refresh your data.")}{" "}
              <button className="link" onClick={refresh}>
                {t("Retry")}
              </button>
            </p>
          )}
          {hasDay && day && day !== today && (
            <div className="history-note between">
              {t("Viewing an earlier day. New entries will be recorded today.")}
              <button className="link" onClick={() => setSelected(null)}>
                {t("Show today")}
              </button>
            </div>
          )}
          {page === "Users" ? (
            <TeamPage />
          ) : page === "Settings" ? (
            <SettingsPage ctx={ctx} controls={controls} />
          ) : page === "Overview" ? (
            <Dashboard ctx={ctx} />
          ) : inventory ? (
            <Inventory ctx={ctx} group={group} />
          ) : history || processing ? (
            <History ctx={ctx} processing={processing} key={page} />
          ) : page === "Reports" ? (
            <Report ctx={ctx} period={period} setPeriod={setPeriod} />
          ) : (
            <Catalog
              ctx={ctx}
              products={page === "Products"}
              supplier={page === "Suppliers"}
              key={page}
            />
          )}
        </div>
      </main>
      {dialog?.view === "order" && <TransactionForm {...props} {...dialog} />}
      {dialog?.view === "contact" && <ContactForm {...props} {...dialog} />}
      {dialog?.view === "product" && <ProductForm {...props} {...dialog} />}
      {dialog?.view === "detail" && <Details entry={dialog.entry} close={close} />}
      {dialog?.view === "reset" && (
        <Dialog
          title={t(dialog.demo ? "Restore sample data?" : "Start with zero stock?")}
          close={close}
          busy={busy}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save({ kind: "reset", demo: dialog.demo });
            }}
          >
            <div className="dialog-body stack">
              <p>
                {t(
                  "This permanently replaces all transactions, products, prices and contacts on every device with the original fictional catalog",
                )}{" "}
                {t(dialog.demo ? "and 30 days of sample transactions." : "and an empty ledger.")}
              </p>
              <label className="confirm">
                <input type="checkbox" required />
                {t("I understand my current data will be removed.")}
              </label>
            </div>
            <Actions {...props} text={dialog.demo ? "Restore sample data" : "Start empty"} />
          </form>
        </Dialog>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {message(toast)}
        </div>
      )}
    </div>
  );
}
