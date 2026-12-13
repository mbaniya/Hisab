import { useDisplay } from "./display";
import { useState } from "react";
import { Pencil, Search, UsersRound, Truck } from "lucide-react";
import {
  groups,
  units,
  scale,
  type Unit,
  type Group,
  type Product,
  type Contact,
  type Channel,
  type Rates,
} from "../lib/ledger";
import { StockArt } from "./stock-art";
import { Actions, Dialog, type EditorProps, type Context } from "./common";

export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="search">
      <Search />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}
const channels: Channel[] = ["purchase", "wholesale", "retail"];
const names = { purchase: "Purchase", wholesale: "Wholesale", retail: "Retail" };
export function Catalog({
  ctx,
  products,
  supplier,
}: {
  ctx: Context;
  products: boolean;
  supplier: boolean;
}) {
  const { t, money, productName, numeric, np } = useDisplay();
  const edit = ctx.user.rights.catalog === 2;
  const [search, set] = useState("");
  const match = (p: Product | Contact) =>
    (p.name + " " + productName(p)).toLowerCase().includes(search.trim().toLowerCase());
  const people = ctx.shop.contacts.filter((c) => c.supplier === supplier && match(c));
  const items = ctx.shop.products.filter(match);
  const Icon = supplier ? Truck : UsersRound;
  return (
    <section className="panel">
      <div className="section-head between wrap">
        <SearchBox
          value={search}
          set={set}
          placeholder={t(
            products || !edit
              ? "Search products"
              : supplier
                ? "Search suppliers"
                : "Search customers",
          )}
        />
        <small>
          {t(products ? "Default prices in Rs per kg" : "Choose a contact to edit their prices.")}
        </small>
      </div>
      {products ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Product")}</th>
                <th>{t("Unit")}</th>
                <th>{t("Purchase")}</th>
                <th>{t("Wholesale")}</th>
                <th>{t("Retail")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} onClick={edit ? () => ctx.open({ view: "product", p }) : undefined}>
                  <td>
                    <div className="row strong">
                      <StockArt group={p.group} />
                      {productName(p)}
                    </div>
                  </td>
                  <td>{p.unit === "kg" ? t("kg") : t(units[p.unit]) + " + " + t("kg")}</td>
                  {channels.map((k) => (
                    <td key={k}>{money(p.rates[k])}</td>
                  ))}
                  <td className="right">
                    {edit && (
                      <button className="icon-button" aria-label={t("Edit") + " " + productName(p)}>
                        <Pencil />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!items.length && <div className="empty">{t("No matching products.")}</div>}
        </div>
      ) : (
        <div className="people">
          {people.map((c) => {
            const rates = Object.values(c.prices).reduce((n, v) => n + Object.keys(v).length, 0);
            return (
              <button
                className="person"
                disabled={!edit}
                key={c.id}
                onClick={() => ctx.open({ view: "contact", c, supplier })}
              >
                <span className="symbol">
                  <Icon />
                </span>
                <span className="grow">
                  <b>{c.name}</b>
                  <small>
                    {rates
                      ? np
                        ? numeric(rates) + " विशेष दर"
                        : rates + " custom price" + (rates > 1 ? "s" : "")
                      : t("Uses product prices")}
                  </small>
                </span>
                {edit && (
                  <>
                    <span className="link">{t("Edit prices")}</span>
                    <Pencil size={16} />
                  </>
                )}
              </button>
            );
          })}
          {!people.length && <div className="empty">{t("No matching contacts.")}</div>}
        </div>
      )}
    </section>
  );
}

const rupees = (v: number | undefined) => (v === undefined ? "" : v / 100);
const fields = {
  type: "number",
  step: ".01",
  min: ".01",
  max: 100000,
  inputMode: "decimal" as const,
};

export function ProductForm(props: EditorProps & { p?: Product }) {
  const { t } = useDisplay();
  const { shop, p, close, save, busy } = props;
  const [group, setGroup] = useState<Group>(p?.group || "cut");
  const fixed = !!p && shop.entries.some((e) => e.lines.some((l) => l.id === p.id));
  const live = group === "live" || group === "liveGoat";
  return (
    <Dialog title={t(p ? "Edit product" : "Add product")} close={close} busy={busy}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const rates = Object.fromEntries(
            channels.map((k) => [k, scale(String(data.get(k)), 100)]),
          ) as Rates;
          save({
            kind: "product",
            product: {
              id: p?.id || "",
              name: String(data.get("name")),
              group,
              unit: fixed
                ? p.unit
                : group === "live"
                  ? "birds"
                  : group === "liveGoat"
                    ? "goats"
                    : (data.get("unit") as Unit),
              rates,
              minimum: scale(String(data.get("minimum")), 1000),
            },
          });
        }}
      >
        <div className="dialog-body stack">
          <label>
            {t("Product name")}
            <input
              maxLength={60}
              name="name"
              required
              defaultValue={p?.name}
              placeholder={t("e.g. Chicken drumsticks")}
            />
          </label>
          <div className="fields">
            <label>
              {t("Category")}
              <select
                disabled={fixed}
                value={group}
                onChange={(e) => setGroup(e.target.value as Group)}
              >
                {Object.entries(groups).map(([g, label]) => (
                  <option key={g} value={g}>
                    {t(label)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Track by")}
              {live ? (
                <input disabled value={t(group === "live" ? "Birds + kg" : "Goats + kg")} />
              ) : (
                <select name="unit" disabled={fixed} defaultValue={p?.unit ?? "kg"}>
                  <option value="kg">{t("Weight only")}</option>
                  <option value="pieces">{t("Pieces + kg")}</option>
                </select>
              )}
            </label>
          </div>
          {fixed && (
            <small>{t("Category and unit are fixed once a product has transactions.")}</small>
          )}
          <h3>{t("Default prices per kg (Rs)")}</h3>
          <div className="fields">
            {channels.map((k) => (
              <label key={k}>
                {t(names[k])}
                <input
                  {...fields}
                  required
                  name={k}
                  defaultValue={rupees(p?.rates[k])}
                  placeholder="0.00"
                />
              </label>
            ))}
          </div>
          <label>
            {t("Low stock threshold (kg)")}
            <input
              name="minimum"
              type="number"
              inputMode="decimal"
              min="0"
              max="100000"
              step=".001"
              required
              defaultValue={(p?.minimum || 0) / 1000}
            />
          </label>
        </div>
        <Actions {...props} text="Save product" />
      </form>
    </Dialog>
  );
}

export function ContactForm(props: EditorProps & { c?: Contact; supplier: boolean }) {
  const { t, productName } = useDisplay();
  const { shop, c, supplier, close, save, busy } = props;
  const rates = channels.filter((k) => supplier === (k === "purchase"));
  const what = supplier ? "supplier" : "customer";
  return (
    <Dialog title={t((c ? "Edit " : "Add ") + what)} close={close} busy={busy} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget),
            prices: Contact["prices"] = {};
          for (const p of shop.products)
            for (const k of rates) {
              const v = data.get(p.id + "-" + k);
              if (v) (prices[p.id] ??= {})[k] = scale(String(v), 100);
            }
          save({
            kind: "contact",
            contact: { name: String(data.get("name")), id: c?.id || "", supplier, prices },
          });
        }}
      >
        <div className="dialog-body stack">
          <label>
            {t(supplier ? "Supplier name" : "Customer name")}
            <input
              name="name"
              required
              maxLength={60}
              defaultValue={c?.name}
              placeholder={t("Enter name")}
            />
          </label>
          <div>
            <h3>{t("Custom prices per kg (Rs)")}</h3>
            <small>{t("Leave a price blank to use the product default shown in grey.")}</small>
          </div>
          <div className={"custom-rates " + (supplier ? "single" : "")}>
            <b>{t("Product")}</b>
            {rates.map((k) => (
              <b key={k}>{t(names[k])}</b>
            ))}
            {shop.products.map((p) => (
              <div className="price-row" key={p.id}>
                <span>{productName(p)}</span>
                {rates.map((k) => (
                  <input
                    {...fields}
                    key={k}
                    aria-label={productName(p) + " " + t(names[k])}
                    name={p.id + "-" + k}
                    placeholder={String(p.rates[k] / 100)}
                    defaultValue={rupees(c?.prices[p.id]?.[k])}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <Actions {...props} text={"Save " + what} />
      </form>
    </Dialog>
  );
}
