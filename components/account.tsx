import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { KeyRound, LogOut, ShieldCheck, Store, SquarePen, CalendarDays } from "lucide-react";
import type { Account, Profile } from "../lib/access";
import { roleNames } from "../lib/access";
import { fiscalLabel, fiscalYear, displayDate } from "../lib/calendar";
import { dateInNepal } from "../lib/ledger";
import { Actions, Dialog } from "./common";
import { useDisplay } from "./display";

import { previewId, endpointUrl } from "../lib/client";
export async function request<T>(endpoint: string, data?: unknown): Promise<T> {
  const response = await fetch(endpointUrl(endpoint), {
    cache: "no-store",
    ...(data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Hisab": "1" },
          body: JSON.stringify(data),
        }
      : {}),
  });
  if (response.status === 401 && endpoint !== "account")
    window.dispatchEvent(new Event("hisab-expired"));
  const result = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(result.error || "Try again");
  return result;
}
type Session = Account & { setProfile: (p: Profile) => void };
const Context = createContext<Session | null>(null);
export function useAccount() {
  return useContext(Context)!;
}
type Step = "link" | "setup" | "login" | "change" | "error";
export function AccountGate({ children }: { children: ReactNode }) {
  const [account, set] = useState<Account>();
  const [step, show] = useState<Step>();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [np, switchLanguage] = useState(false);
  const lang = (en: string, ne: string) => (np ? ne : en);
  async function check() {
    try {
      const data = await request<Account | { step: Step }>("account");
      if ("step" in data) {
        set(undefined);
        show(data.step);
      } else {
        show(undefined);
        set(data);
      }
    } catch {
      set(undefined);
      show("error");
    }
  }
  useEffect(() => {
    check();
    window.addEventListener("hisab-expired", check);
    window.addEventListener("focus", check);
    return () => {
      window.removeEventListener("hisab-expired", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  useEffect(() => {
    if (!account?.local || previewId()) return;
    // Drop private data from the rendered desktop after local inactivity.
    let timer: number;
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        request("account", { op: "logout" }).finally(() => location.reload());
      }, 15 * 60000);
    };
    schedule();
    window.addEventListener("pointerdown", schedule);
    window.addEventListener("keydown", schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", schedule);
      window.removeEventListener("keydown", schedule);
    };
  }, [account?.local]);
  if (account)
    return (
      <Context.Provider
        value={{ ...account, setProfile: (profile) => set({ ...account, profile }) }}
      >
        <div key={account.user.id + ":" + account.user.version}>{children}</div>
      </Context.Provider>
    );
  if (!step)
    return (
      <div className="loading">
        <img src="/favicon.svg" width={48} height={48} alt="Hisab" />
      </div>
    );
  const first = step === "setup" || step === "change";
  const heading = {
    setup: lang("Create your Super Admin", "मुख्य प्रशासक बनाउनुहोस्"),
    change: lang("Set a new password", "नयाँ पासवर्ड राख्नुहोस्"),
    login: lang("Sign in to Hisab", "हिसाबमा प्रवेश गर्नुहोस्"),
    link: lang("Connect your shop account", "पसलको खाता जोड्नुहोस्"),
    error: lang("Couldn’t open Hisab", "हिसाब खोल्न सकिएन"),
  }[step];
  return (
    <div className="entry-screen">
      <form
        key={step}
        className="panel entry-form stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const fields = Object.fromEntries(new FormData(e.currentTarget));
          fail("");
          if (first && fields.password !== fields.confirm) {
            fail(lang("Passwords don’t match.", "पासवर्डहरू मिलेनन्।"));
            return;
          }
          wait(true);
          try {
            if (step !== "error") await request("account", { op: step, ...fields });
            await check();
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <div className="between">
          <b className="row">
            <img src="/favicon.svg" width={36} height={36} alt="" /> Hisab
          </b>
          <button type="button" className="link" onClick={() => switchLanguage(!np)}>
            {np ? "English" : "नेपाली"}
          </button>
        </div>
        <div>
          <h1>{heading}</h1>
          {previewId() && (
            <a href="/#users">{lang("Exit preview", "पूर्वावलोकन बन्द गर्नुहोस्")}</a>
          )}
          {step === "setup" && (
            <small>
              {lang(
                "This shop is stored on this computer.",
                "यो पसल यस कम्प्युटरमा सुरक्षित हुन्छ।",
              )}
            </small>
          )}
          {step === "link" && (
            <small>
              {lang(
                "Use the one-time code from your Super Admin.",
                "मुख्य प्रशासकबाट प्राप्त एकपटक प्रयोग हुने कोड राख्नुहोस्।",
              )}
            </small>
          )}
        </div>
        {step === "setup" && (
          <label>
            {lang("Your name", "तपाईंको नाम")}
            <input required name="name" autoComplete="name" maxLength={60} />
          </label>
        )}
        {step !== "change" && step !== "error" && (
          <label>
            {lang("Username", "प्रयोगकर्ता नाम")}
            <input autoComplete="username" name="username" required minLength={3} maxLength={32} />
          </label>
        )}
        {step !== "error" && (
          <label>
            {step === "link"
              ? lang("One-time code", "एकपटक प्रयोग हुने कोड")
              : lang("Password", "पासवर्ड")}
            <input
              name={step === "link" ? "code" : "password"}
              type="password"
              required
              minLength={first ? 15 : 1}
              maxLength={128}
              autoComplete={
                first ? "new-password" : step === "link" ? "one-time-code" : "current-password"
              }
            />
            {first && <small>{lang("At least 15 characters", "कम्तीमा १५ अक्षर")}</small>}
          </label>
        )}
        {first && (
          <label>
            {lang("Confirm password", "पासवर्ड दोहोर्‍याउनुहोस्")}
            <input type="password" name="confirm" required autoComplete="new-password" />
          </label>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          <KeyRound />
          {step === "error"
            ? lang("Retry", "फेरि प्रयास गर्नुहोस्")
            : lang("Continue", "अगाडि बढ्नुहोस्")}
        </button>
      </form>
    </div>
  );
}
export function ShopProfile() {
  const { user, profile, local, setProfile } = useAccount();
  const { t, numeric, language } = useDisplay();
  const [password, setPassword] = useState(false);
  const [editing, edit] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const day = dateInNepal();
  return (
    <>
      <section className="panel shop-identity">
        <div className="row">
          <span className="team-mark">
            <Store />
          </span>
          <div className="grow">
            <h2>{t(profile.name)}</h2>
            <small>
              {[
                profile.address,
                profile.phone,
                profile.tax_id && t("PAN / VAT") + " " + profile.tax_id,
              ]
                .filter(Boolean)
                .join(" · ") || t("Shop details")}
            </small>
          </div>
          {user.role === "owner" && (
            <button
              className="btn"
              onClick={() => {
                fail("");
                edit(true);
              }}
            >
              <SquarePen />
              {t("Edit")}
            </button>
          )}
        </div>
        <div className="identity-meta">
          <div className="row">
            <CalendarDays />
            <div>
              <b>
                {t("Fiscal year")} {numeric(fiscalLabel(fiscalYear(day)))}
              </b>
              <small>
                {t("Shrawan to Ashadh")} · {displayDate(day, "BS", language, true)}
              </small>
            </div>
          </div>
          <div className="row">
            <ShieldCheck />
            <div className="grow">
              <b>{t(user.name)}</b>
              <small>
                {t(roleNames[user.role])} · @{user.username}
              </small>
            </div>
            {local && !previewId() && (
              <div className="row wrap security-links">
                <button
                  className="link"
                  onClick={() => {
                    fail("");
                    setPassword(true);
                  }}
                >
                  <KeyRound />
                  {t("Change password")}
                </button>
                <button
                  className="link"
                  onClick={async () => {
                    await request("account", { op: "logout" });
                    location.reload();
                  }}
                >
                  <LogOut />
                  {t("Sign out")}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
      {password && (
        <Dialog title={t("Change password")} close={() => setPassword(false)} busy={busy}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              fail("");
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              try {
                if (fields.password !== fields.confirm) {
                  fail("Passwords don’t match.");
                  return;
                }
                await request("account", { op: "change", ...fields });
                location.reload();
              } catch (e) {
                fail((e as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            <div className="dialog-body stack">
              <label>
                {t("Current password")}
                <input required name="current" type="password" autoComplete="current-password" />
              </label>
              <label>
                {t("New password")}
                <input
                  required
                  name="password"
                  type="password"
                  minLength={15}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <small>{t("At least 15 characters")}</small>
              </label>
              <label>
                {t("Confirm password")}
                <input required name="confirm" type="password" autoComplete="new-password" />
              </label>
            </div>
            <Actions
              text="Change password"
              close={() => setPassword(false)}
              busy={busy}
              error={error}
            />
          </form>
        </Dialog>
      )}
      {editing && (
        <Dialog title={t("Shop details")} close={() => edit(false)} busy={busy}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              wait(true);
              try {
                const result = await request<{ profile: Profile }>("team", {
                  op: "profile",
                  version: profile.version,
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                });
                setProfile(result.profile);
                edit(false);
              } catch (e) {
                fail((e as Error).message);
              } finally {
                wait(false);
              }
            }}
          >
            <div className="dialog-body stack">
              {(
                [
                  ["name", "Shop name", 80],
                  ["address", "Address", 160],
                  ["phone", "Phone number", 24],
                  ["tax_id", "PAN / VAT", 32],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key}>
                  {t(label)}
                  <input
                    name={key}
                    defaultValue={profile[key]}
                    maxLength={max}
                    type={key === "phone" ? "tel" : "text"}
                    required={key === "name"}
                  />
                </label>
              ))}
            </div>
            <Actions text="Save changes" close={() => edit(false)} busy={busy} error={error} />
          </form>
        </Dialog>
      )}
    </>
  );
}
