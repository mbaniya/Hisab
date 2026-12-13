import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { defaults, type Preferences, validPreferences } from "../lib/preferences";
import { allowedPage, type Rights } from "../lib/access";
import { endpointUrl, previewId } from "../lib/client";
import { display } from "../lib/display";
const DisplayContext = createContext(display(defaults));
export const useDisplay = () => useContext(DisplayContext);
export type SavingState = "loading" | "idle" | "saving" | "saved" | "failed" | "offline";
export type PreferenceControls = {
  status: SavingState;
  change: (p: Preferences) => void;
  retry: () => void;
};

// Keep preference writes separate from stock revisions. Serialize quick switches
// so an older response can never overwrite the user's final choice.
export function DisplayProvider({
  children,
  rights,
}: {
  rights: Rights;
  children: (controls: PreferenceControls) => ReactNode;
}) {
  const [prefs, setPrefs] = useState(defaults);
  const [status, setStatus] = useState<SavingState>("loading");
  const queue = useRef(Promise.resolve());
  const serial = useRef(0);
  async function load() {
    try {
      const response = await fetch(endpointUrl("preferences"), { cache: "no-store" });
      const p = await response.json();
      if (!response.ok || !validPreferences(p)) throw new Error();
      if (!serial.current) {
        setPrefs(p);
        setStatus("idle");
      }
    } catch {
      if (!serial.current) setStatus("offline");
    }
  }
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    document.documentElement.lang = prefs.language;
    document.title = prefs.language === "ne" ? "हिसाब · पसल व्यवस्थापन" : "Hisab · Shop management";
  }, [prefs.language]);
  function change(next: Preferences) {
    const own = ++serial.current;
    setStatus("saving");
    setPrefs(next);
    if (previewId()) {
      setStatus("idle");
      return;
    }
    queue.current = queue.current.then(async () => {
      if (own !== serial.current) return;
      try {
        const response = await fetch(endpointUrl("preferences"), {
          method: "POST",
          headers: { "content-type": "application/json", "x-hisab": "1" },
          body: JSON.stringify(next),
          keepalive: true,
        });
        if (!response.ok) throw new Error();
        if (own === serial.current) setStatus("saved");
      } catch {
        if (own === serial.current) setStatus("failed");
      }
    });
  }
  const d = display(prefs);
  return (
    <DisplayContext.Provider
      value={{ ...d, visible: (tab) => allowedPage(rights, tab) && d.visible(tab) }}
    >
      {children({ status, change, retry: () => (status === "offline" ? load() : change(prefs)) })}
    </DisplayContext.Provider>
  );
}
