"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { signalTheme } from "../themes/signal";

export type ThemeChoice = "light" | "dark" | "system";
const KEY = "codescrim-theme";
const listeners = new Set<() => void>();

/** The saved choice. Dark is the default; the inline script in the root layout applies it before first paint. */
function readChoice(): ThemeChoice {
  // "jnana-theme" is the pre-rename key, kept as a fallback for saved choices.
  const saved = localStorage.getItem(KEY) ?? localStorage.getItem("jnana-theme");
  return saved === "light" || saved === "system" ? saved : "dark";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const ThemeChoiceContext = createContext<{ choice: ThemeChoice; setChoice: (next: ThemeChoice) => void }>({ choice: "dark", setChoice: () => {} });

/** The learner's light, dark or system choice, saved to localStorage. */
export function useThemeChoice() {
  return useContext(ThemeChoiceContext);
}

const systemQuery = () => matchMedia("(prefers-color-scheme: light)");
function subscribeSystem(listener: () => void) {
  const query = systemQuery();
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function Providers({ children }: { children: ReactNode }) {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "dark" as ThemeChoice);
  const systemIsLight = useSyncExternalStore(subscribeSystem, () => systemQuery().matches, () => false);
  // Resolve "system" here so <html data-theme> always names the mode in use.
  const mode = choice === "system" ? (systemIsLight ? "light" : "dark") : choice;
  const setChoice = useCallback((next: ThemeChoice) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((listener) => listener());
  }, []);

  return (
    <ThemeChoiceContext.Provider value={{ choice, setChoice }}>
      <Theme theme={signalTheme} mode={mode}>
        <LinkProvider component={Link}>{children}</LinkProvider>
      </Theme>
    </ThemeChoiceContext.Provider>
  );
}
