import { useState, useEffect } from "react";
import {
  Check,
  Copy,
  KeyRound,
  ShieldCheck,
  UserPlus,
  UsersRound,
  History,
  Settings2,
} from "lucide-react";
import {
  areas,
  labels,
  cashier,
  full,
  roleNames,
  type Team,
  type Member,
  type Rights,
} from "../lib/access";
import { stamp, kinds } from "../lib/ledger";
import { Actions, Dialog } from "./common";
import { request, useAccount } from "./account";
import { useDisplay } from "./display";

type Edit =
  | { op: "reset" | "status" | "edit"; member: Member }
  | { op: "create"; member?: undefined };
export function TeamPage() {
  const { t, formatTime, formatDate, numeric } = useDisplay();
  const { local } = useAccount();
  const [data, setData] = useState<Team>(),
    [error, fail] = useState(""),
    [dialog, edit] = useState<Edit>();
  const [log, showLog] = useState(false),
    [code, setCode] = useState(""),
    [copied, copy] = useState(false);
  async function refresh() {
    fail("");
    try {
      setData(await request<Team>("team"));
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <>
      <div className="between wrap">
        <div className="tabs group-tabs">
          <button className={!log ? "active" : ""} onClick={() => showLog(false)}>
            <UsersRound />
            {t("Users")}
          </button>
          <button
            className={log ? "active" : ""}
            onClick={() => {
              showLog(true);
              refresh();
            }}
          >
            <History />
            {t("Activity log")}
          </button>
        </div>
        {!log && (
          <button className="btn primary" onClick={() => edit({ op: "create" })}>
            <UserPlus />
            {t("Add user")}
          </button>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {t(error)}{" "}
          <button className="link" onClick={refresh}>
            {t("Retry")}
          </button>
        </p>
      )}
      {!data && !error && <p>{t("Loading…")}</p>}
      {data &&
        (log ? (
          <section className="panel">
            <div className="section-head">
              <h2>{t("Recent activity")}</h2>
              <small>{t("Latest 80 changes in Nepal time")}</small>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {["When", "User", "Action", "Record"].map((k) => (
                      <th key={k}>{t(k)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.activity.map((e, i) => {
                    const at = stamp(new Date(e.at));
                    return (
                      <tr key={i}>
                        <td>
                          {formatDate(at.date, true)}
                          <small>{formatTime(at.time)}</small>
                        </td>
                        <td>@{e.actor}</td>
                        <td>{t(kinds[e.event as keyof typeof kinds] ?? e.event)}</td>
                        <td>{t(e.subject)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <section className="panel">
            <div className="section-head">
              <h2>
                {t("Shop team")} · {numeric(data.members.length)}
              </h2>
              <small>
                {t(
                  local
                    ? "Temporary passwords expire in 24 hours."
                    : "This site is private. A code links an admitted visitor to a shop account. It does not grant site access.",
                )}
              </small>
            </div>
            {data.members.map((m) => {
              const owner = m.role === "owner";
              const status = !m.enabled
                ? "Disabled"
                : m.temporary
                  ? m.expires && m.expires < Date.now()
                    ? "Expired"
                    : "Pending"
                  : "Active";
              return (
                <article key={m.id} className="member-line">
                  <div className="row">
                    <span className={"team-mark " + (owner ? "" : "subtle")}>
                      {owner ? <ShieldCheck /> : m.name.slice(0, 1).toUpperCase()}
                    </span>
                    <div className="grow">
                      <b>{t(m.name)}</b>
                      <small>@{m.username}</small>
                    </div>
                  </div>
                  <div>
                    <b>{t(roleNames[m.role])}</b>
                    <small>
                      {m.role === "staff"
                        ? areas
                            .filter((k) => m.rights[k])
                            .map((k) => t(labels[k]))
                            .join(" · ")
                        : t(owner ? "Full access" : "All shop operations")}
                    </small>
                  </div>
                  <span
                    className={
                      "badge " +
                      (status === "Active"
                        ? "retail"
                        : status === "Pending"
                          ? "warning"
                          : "neutral")
                    }
                  >
                    {t(status)}
                  </span>
                  <div className="row wrap member-actions">
                    {owner ? (
                      <small>{t("Your account")}</small>
                    ) : (
                      <>
                        {m.enabled && (
                          <button
                            className="link"
                            onClick={() => location.assign("/?preview=" + encodeURIComponent(m.id))}
                          >
                            {t("Preview")}
                          </button>
                        )}
                        <button className="link" onClick={() => edit({ op: "edit", member: m })}>
                          <Settings2 />
                          {t("Edit")}
                        </button>
                        <button className="link" onClick={() => edit({ op: "reset", member: m })}>
                          {t(local ? "Reset password" : "New code")}
                        </button>
                        <button className="link" onClick={() => edit({ op: "status", member: m })}>
                          {t(m.enabled ? "Disable" : "Enable")}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        ))}
      {dialog && (
        <MemberForm
          edit={dialog}
          close={() => edit(undefined)}
          done={(code) => {
            edit(undefined);
            refresh();
            if (code) {
              copy(false);
              setCode(code);
            }
          }}
        />
      )}
      {code && (
        <Dialog title={t("One-time code")} close={() => setCode("")}>
          <div className="dialog-body stack">
            <p>{t("Save this code now. It expires in 24 hours and can only be used once.")}</p>
            <code className="access-code">{code}</code>
            <div className="row end">
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(code);
                    copy(true);
                  } catch {
                    window
                      .getSelection()
                      ?.selectAllChildren(document.querySelector(".access-code")!);
                  }
                }}
              >
                {copied ? <Check /> : <Copy />}
                {t(copied ? "Copied" : "Copy code")}
              </button>
              <button className="btn primary" onClick={() => setCode("")}>
                {t("Done")}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
function MemberForm({
  edit,
  close,
  done,
}: {
  edit: Edit;
  close: () => void;
  done: (code?: string) => void;
}) {
  const { local } = useAccount();
  const { op, member } = edit;
  const { t } = useDisplay();
  const [role, setRole] = useState(member?.role ?? "staff");
  const [r, update] = useState<Rights>(member?.role === "staff" ? member.rights : cashier);
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const access = role === "admin" ? full : r;
  const title =
    op === "status"
      ? member.enabled
        ? "Disable user"
        : "Enable user"
      : op === "reset"
        ? local
          ? "Reset password"
          : "New code"
        : op === "edit"
          ? "Edit user"
          : "Add user";
  return (
    <Dialog title={t(title)} busy={busy} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          fail("");
          try {
            const fields = Object.fromEntries(new FormData(e.currentTarget));
            const res = await request<{ code?: string }>("team", {
              ...fields,
              op,
              id: member?.id,
              version: member?.version,
              enabled: !member?.enabled,
              role,
              rights: access,
            });
            done(res.code);
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <div className="dialog-body stack">
          {member && (
            <p className="strong">
              {member.name} · @{member.username}
            </p>
          )}
          {op === "status" && (
            <p>
              {t(
                member.enabled
                  ? "This user will lose access immediately. Their history will stay in the log."
                  : "Restore this user’s assigned permissions?",
              )}
            </p>
          )}
          {op === "reset" && (
            <p>{t("Existing access will be revoked. The new credential expires in 24 hours.")}</p>
          )}
          {(op === "create" || op === "edit") && (
            <>
              <div className="fields">
                <label>
                  {t("Full name")}
                  <input
                    required
                    name="name"
                    defaultValue={member?.name}
                    maxLength={60}
                    autoComplete="off"
                  />
                </label>
                {op === "create" && (
                  <label>
                    {t("Username")}
                    <input
                      required
                      name="username"
                      autoComplete="off"
                      minLength={3}
                      maxLength={32}
                      placeholder="suman"
                    />
                  </label>
                )}
              </div>
              <label>
                {t("Role")}
                <select value={role} onChange={(e) => setRole(e.target.value as "admin" | "staff")}>
                  <option value="staff">{t("Staff")}</option>
                  <option value="admin">{t("Admin")}</option>
                </select>
              </label>
            </>
          )}
          {(op === "create" || op === "reset") &&
            (local ? (
              <label>
                {t("Temporary password")}
                <input
                  name="password"
                  required
                  minLength={15}
                  maxLength={128}
                  type="password"
                  autoComplete="new-password"
                />
                <small>{t("15–128 characters. Change required at first sign-in.")}</small>
              </label>
            ) : (
              <small className="row">
                <KeyRound size={18} />
                {t("A one-time code will appear after saving.")}
              </small>
            ))}
          {(op === "create" || op === "edit") && (
            <div>
              <h3>{t("Permissions")}</h3>
              <small>
                {t(
                  "Reports include shop totals and stock reconciliation. Only the Super Admin can manage users.",
                )}
              </small>
              <div className="rights-list">
                {areas.map((k) => (
                  <label key={k}>
                    {t(labels[k])}
                    <select
                      value={access[k]}
                      disabled={role === "admin"}
                      onChange={(e) => update({ ...r, [k]: Number(e.target.value) })}
                    >
                      <option value="0">{t("No access")}</option>
                      <option value="1">{t("View")}</option>
                      {k !== "reports" && <option value="2">{t("View & edit")}</option>}
                    </select>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
        <Actions
          close={close}
          busy={busy}
          error={error}
          text={op === "edit" ? "Save changes" : title}
        />
      </form>
    </Dialog>
  );
}
