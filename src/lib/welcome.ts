export const WELCOME_DISMISSED_KEY = "stream-of-time-welcome-dismissed";

export function readWelcomeDismissed(storage?: Pick<Storage, "getItem"> | null): boolean {
  const target =
    storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
  if (!target) return false;
  try {
    const raw = target.getItem(WELCOME_DISMISSED_KEY);
    return raw === "1" || raw === "true";
  } catch {
    return false;
  }
}

export function shouldShowWelcomeOnFirstVisit(storage?: Pick<Storage, "getItem"> | null): boolean {
  const target =
    storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
  if (!target) return false;
  try {
    const raw = target.getItem(WELCOME_DISMISSED_KEY);
    return raw !== "1" && raw !== "true";
  } catch {
    return false;
  }
}

export function writeWelcomeDismissed(
  dismissed: boolean,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null,
): void {
  const target =
    storage === undefined ? (typeof window !== "undefined" ? window.localStorage : null) : storage;
  if (!target) return;
  try {
    if (dismissed) {
      target.setItem(WELCOME_DISMISSED_KEY, "1");
    } else {
      target.removeItem(WELCOME_DISMISSED_KEY);
    }
  } catch {
    // Ignore storage errors (e.g., private browsing quota)
  }
}
