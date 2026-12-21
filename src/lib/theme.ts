import { useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark" | "darker";

export const THEME_STORAGE_KEY = "stream-of-time-theme";

export const THEME_COLORS: Record<ThemeMode, string> = {
  light: "#f4ead7",
  dark: "#121417",
  darker: "#000000",
};

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark" || value === "darker";
}

export function readStoredTheme(storage?: Pick<Storage, "getItem"> | null): ThemeMode | null {
  const target = storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
  if (!target) return null;
  try {
    const raw = target.getItem(THEME_STORAGE_KEY);
    return isThemeMode(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function getSystemTheme(
  matchMediaFn?: ((query: string) => { matches: boolean }) | null,
): ThemeMode {
  const fn =
    matchMediaFn === undefined
      ? typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia.bind(window)
        : null
      : matchMediaFn;
  if (!fn) return "light";
  try {
    return fn("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function resolveTheme(opts?: {
  storage?: Pick<Storage, "getItem"> | null;
  matchMedia?: ((query: string) => { matches: boolean }) | null;
}): ThemeMode {
  return readStoredTheme(opts?.storage) ?? getSystemTheme(opts?.matchMedia);
}

export interface ThemeDocumentLike {
  documentElement: {
    dataset: Record<string, string | undefined>;
  };
  querySelector: (selector: string) => { setAttribute: (name: string, value: string) => void } | null;
}

export function applyThemeToDocument(theme: ThemeMode, doc?: ThemeDocumentLike | null): void {
  const target = doc === undefined ? (typeof document !== "undefined" ? document : null) : doc;
  if (!target) return;
  target.documentElement.dataset.theme = theme;
  const meta = target.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", THEME_COLORS[theme]);
  }
}

export const THEME_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});var t=(v==="light"||v==="dark"||v==="darker")?v:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="darker"?"#000000":t==="dark"?"#121417":"#f4ead7");}catch(e){document.documentElement.dataset.theme="light";}})();`;

const listeners = new Set<() => void>();
let listenersInstalled = false;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function ensureListeners() {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;

  if (typeof document !== "undefined" && !isThemeMode(document.documentElement.dataset.theme)) {
    applyThemeToDocument(resolveTheme());
  }

  if (typeof window.matchMedia === "function") {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (readStoredTheme() !== null) return;
      applyThemeToDocument(getSystemTheme());
      notifyListeners();
    };
    media.addEventListener("change", onMediaChange);
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
    applyThemeToDocument(resolveTheme());
    notifyListeners();
  });
}

function subscribe(listener: () => void): () => void {
  ensureListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ThemeMode {
  if (typeof document !== "undefined") {
    const current = document.documentElement.dataset.theme;
    if (isThemeMode(current)) return current;
  }
  return resolveTheme();
}

function getServerSnapshot(): ThemeMode {
  return "light";
}

export function setTheme(theme: ThemeMode): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors (e.g., private browsing quota)
    }
  }
  applyThemeToDocument(theme);
  notifyListeners();
}

export function useTheme(): readonly [ThemeMode, (theme: ThemeMode) => void] {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return [theme, setTheme] as const;
}
