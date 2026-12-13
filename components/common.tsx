import { useRef, useEffect, type ReactNode } from "react";
import {
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Scissors,
  ClipboardCheck,
  ShoppingBag,
} from "lucide-react";
import {
  type Entry,
  type Kind,
  type Group,
  type Contact,
  type Product,
  type Shop,
  type Action,
  type Stock,
  type Unit,
  kinds,
  sum,
} from "../lib/ledger";

import { displayDate } from "../lib/calendar";
import type { Member } from "../lib/access";
import { type Page } from "../lib/preferences";
import { useDisplay } from "./display";
export type Modal =
  | { view: "order"; kind: Kind; product?: string }
  | { view: "product"; p?: Product }
  | { view: "contact"; supplier: boolean; c?: Contact }
  | { view: "detail"; entry: Entry }
  | { view: "reset"; demo: boolean };
export type Context = {
  user: Member;
  shop: Shop;
  stock: Stock;
  day: string;
  setDay: (day: string) => void;
  go: (p: Page, g?: Group) => void;
  open: (data: Modal) => void;
};
export type EditorProps = Context & {
  save: (a: Action) => void;
  close: () => void;
  error: string;
  busy: boolean;
};
export function Dialog({
  title,
  children,
  close,
  wide = false,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  busy?: boolean;
}) {
  const { t } = useDisplay();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      className={wide ? "wide" : ""}
      aria-labelledby="dialog-title"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button className="icon-button" aria-label={t("Close")} disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Actions({
  error,
  busy,
  close,
  text,
  disabled = false,
}: {
  error: string;
  busy: boolean;
  close: () => void;
  text: string;
  disabled?: boolean;
}) {
  const { t, message } = useDisplay();
  return (
    <div className="dialog-footer">
      {error && (
        <p className="error" role="alert">
          {message(error)}
        </p>
      )}
      <div className="row end">
        <button className="btn" type="button" disabled={busy} onClick={close}>
          {t("Cancel")}
        </button>
        <button disabled={busy || disabled} className="btn primary" type="submit">
          {t(busy ? "Saving…" : text)}
        </button>
      </div>
    </div>
  );
}
export function Qty({ g, n, unit }: { g: number; n: number; unit: Unit }) {
  const { qty, countText } = useDisplay();
  return (
    <>
      {unit !== "kg" && (
        <>
          {countText(n, unit)} <span className="muted">·</span>{" "}
        </>
      )}
      {qty(Math.abs(g))}
    </>
  );
}
const icons = {
  purchase: ArrowDownLeft,
  retail: ShoppingBag,
  wholesale: ArrowUpRight,
  process: Scissors,
  count: ClipboardCheck,
};
export function Badge({ kind }: { kind: Kind }) {
  const { t } = useDisplay();
  const Icon = icons[kind];
  return (
    <span className={"badge " + kind}>
      <Icon />
      {t(kinds[kind])}
    </span>
  );
}
export function Entries({
  list,
  open,
  dates = false,
}: {
  list: Entry[];
  open: Context["open"];
  dates?: boolean;
}) {
  const { t, formatTime, formatDate, money, qty, productName, partyName, numeric } = useDisplay();
  const productText = (e: Entry) =>
    productName(e.lines[0]) +
    (e.kind === "process" || e.lines.length === 1 ? "" : " +" + numeric(e.lines.length - 1));
  if (!list.length) return <div className="empty">{t("No transactions for this selection.")}</div>;
  return (
    <div className="table-wrap ledger-table">
      <table>
        <thead>
          <tr>
            <th>{t(dates ? "Date & time" : "Time")}</th>
            <th>{t("Type")}</th>
            <th>{t("Product")}</th>
            <th>{t("Customer / Supplier")}</th>
            <th>{t("Quantity")}</th>
            <th className="right">{t("Amount")}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((e) => {
            const l = e.lines[0],
              more = e.lines.length > 1 && e.kind !== "process";
            return (
              <tr
                key={e.key}
                tabIndex={0}
                role="button"
                aria-label={t(kinds[e.kind]) + " · " + productText(e) + " · " + formatTime(e.time)}
                onClick={() => open({ view: "detail", entry: e })}
                onKeyDown={(ev) => {
                  if (ev.key === "Enter") open({ view: "detail", entry: e });
                }}
              >
                <td>
                  {dates && (
                    <>
                      {formatDate(e.date)}
                      <br />
                    </>
                  )}
                  {formatTime(e.time)}
                </td>
                <td>
                  <Badge kind={e.kind} />
                </td>
                <td className="strong">{productText(e)}</td>
                <td>{partyName(e)}</td>
                <td>
                  {e.kind === "count" ? (l.g < 0 ? "−" : "+") : ""}
                  {more ? qty(Math.abs(sum(e.lines, (v) => v.g))) : <Qty {...l} />}
                </td>
                <td className="right strong">{e.amount ? money(e.amount) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Details({ entry: e, close }: { entry: Entry; close: () => void }) {
  const { t, language, formatTime, money, qty, productName, partyName } = useDisplay();
  const process = e.kind === "process";
  return (
    <Dialog title={t("Transaction details")} close={close}>
      <div className="dialog-body stack">
        <div className="between">
          <Badge kind={e.kind} />
          <small>
            {displayDate(e.date, "BS", language, true)} · {formatTime(e.time)}
            <br />
            {displayDate(e.date, "AD", language, true)} · NPT
          </small>
        </div>
        <h3>{partyName(e)}</h3>
        {e.lines.map((l, i) => (
          <div className="detail-line" key={l.id}>
            <div>
              <b>{productName(l)}</b>
              <small>
                {process
                  ? i === 0
                    ? t("Input")
                    : t("Output")
                  : e.kind === "count"
                    ? t("Adjustment")
                    : l.price
                      ? money(l.price) + " / " + t("kg")
                      : ""}
              </small>
            </div>
            <div className="right">
              <b>
                {l.g < 0 ? "−" : l.g > 0 ? "+" : ""}
                <Qty {...l} />
              </b>
              {l.price && <small>{money(l.amount)}</small>}
            </div>
          </div>
        ))}
        {e.counted && (
          <div className="between">
            <span>{t("Counted balance")}</span>
            <b>
              <Qty {...e.counted} unit={e.lines[0].unit} />
            </b>
          </div>
        )}
        {process ? (
          <div className="total">
            <span>{t("Processing loss")}</span>
            <strong>{qty(e.loss)}</strong>
          </div>
        ) : e.kind !== "count" ? (
          <div className="total">
            <span>{t("Total")}</span>
            <strong>{money(e.amount)}</strong>
          </div>
        ) : null}
        {e.note && (
          <div>
            <small>{t("Note")}</small>
            <p>{e.note}</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}
