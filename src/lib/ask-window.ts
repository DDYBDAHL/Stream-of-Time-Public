import { create } from "zustand";

export type AskPlacement = "dock-right" | "dock-left" | "float";

export interface AskWindowPrefs {
  placement: AskPlacement;
  dockWidth: number;
  floatX: number | null;
  floatY: number | null;
  floatWidth: number;
  floatHeight: number;
}

export const ASK_WINDOW_STORAGE_KEY = "stream-of-time-ask-window-v1";

export const DEFAULT_ASK_WINDOW_PREFS: AskWindowPrefs = {
  placement: "dock-right",
  dockWidth: 400,
  floatX: null,
  floatY: null,
  floatWidth: 440,
  floatHeight: 580,
};

export function clampDockWidth(width: number, viewportWidth: number): number {
  const vw = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1280;
  const maxDock = Math.max(320, Math.min(640, Math.floor(vw * 0.5)));
  const raw = Number.isFinite(width) ? width : DEFAULT_ASK_WINDOW_PREFS.dockWidth;
  return Math.min(Math.max(Math.round(raw), 320), maxDock);
}

export function clampFloatRect(
  rect: { x: number | null; y: number | null; width: number; height: number },
  viewport: { width: number; height: number; topBarHeight?: number },
): { x: number; y: number; width: number; height: number } {
  const vw = Math.max(320, Math.round(Number.isFinite(viewport.width) ? viewport.width : 1280));
  const vh = Math.max(320, Math.round(Number.isFinite(viewport.height) ? viewport.height : 800));
  const maxW = Math.min(760, Math.max(200, vw - 24));
  const minW = Math.min(320, maxW);
  const maxH = Math.max(200, vh - 24);
  const minH = Math.min(320, maxH);
  const rawW = Number.isFinite(rect.width) ? rect.width : DEFAULT_ASK_WINDOW_PREFS.floatWidth;
  const rawH = Number.isFinite(rect.height) ? rect.height : DEFAULT_ASK_WINDOW_PREFS.floatHeight;
  const width = Math.min(Math.max(Math.round(rawW), minW), maxW);
  const height = Math.min(Math.max(Math.round(rawH), minH), maxH);
  const defaultX = vw - width - 16;
  const defaultY = (viewport.topBarHeight ?? 68) + 8;
  const rawX = rect.x != null && Number.isFinite(rect.x) ? rect.x : defaultX;
  const rawY = rect.y != null && Number.isFinite(rect.y) ? rect.y : defaultY;
  const maxX = Math.max(8, vw - width - 8);
  const maxY = Math.max(8, vh - height - 8);
  return {
    x: Math.min(Math.max(Math.round(rawX), 8), maxX),
    y: Math.min(Math.max(Math.round(rawY), 8), maxY),
    width,
    height,
  };
}

function sanitizePlacement(raw: unknown): AskPlacement {
  return raw === "dock-left" || raw === "dock-right" || raw === "float"
    ? raw
    : DEFAULT_ASK_WINDOW_PREFS.placement;
}

function sanitizeFiniteOrNull(raw: unknown): number | null {
  return typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : null;
}

function sanitizePositiveInt(raw: unknown, fallback: number, min: number, max: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return fallback;
  return Math.min(Math.max(Math.round(raw), min), max);
}

export function readAskWindowPrefs(storage?: Storage | null): AskWindowPrefs {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return { ...DEFAULT_ASK_WINDOW_PREFS };
  try {
    const raw = target.getItem(ASK_WINDOW_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ASK_WINDOW_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ...DEFAULT_ASK_WINDOW_PREFS };
    }
    return {
      placement: sanitizePlacement(parsed.placement),
      dockWidth: sanitizePositiveInt(parsed.dockWidth, DEFAULT_ASK_WINDOW_PREFS.dockWidth, 320, 640),
      floatX: sanitizeFiniteOrNull(parsed.floatX),
      floatY: sanitizeFiniteOrNull(parsed.floatY),
      floatWidth: sanitizePositiveInt(
        parsed.floatWidth,
        DEFAULT_ASK_WINDOW_PREFS.floatWidth,
        320,
        760,
      ),
      floatHeight: sanitizePositiveInt(
        parsed.floatHeight,
        DEFAULT_ASK_WINDOW_PREFS.floatHeight,
        320,
        1400,
      ),
    };
  } catch {
    return { ...DEFAULT_ASK_WINDOW_PREFS };
  }
}

export function writeAskWindowPrefs(prefs: AskWindowPrefs, storage?: Storage | null): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(ASK_WINDOW_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/access errors
  }
}

interface AskWindowState extends AskWindowPrefs {
  open: boolean;
  hydrated: boolean;
  pendingPrompt: string | null;
  pendingPromptNonce: number;
  hydrate: () => void;
  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  requestAskPrompt: (prompt: string) => void;
  consumePendingPrompt: () => void;
  setPlacement: (placement: AskPlacement) => void;
  setDockWidth: (width: number) => void;
  setFloatRect: (
    patch: Partial<{ x: number | null; y: number | null; width: number; height: number }>,
  ) => void;
}

function extractPrefs(state: AskWindowState): AskWindowPrefs {
  return {
    placement: state.placement,
    dockWidth: state.dockWidth,
    floatX: state.floatX,
    floatY: state.floatY,
    floatWidth: state.floatWidth,
    floatHeight: state.floatHeight,
  };
}

export const useAskWindow = create<AskWindowState>((set, get) => ({
  open: false,
  hydrated: false,
  pendingPrompt: null,
  pendingPromptNonce: 0,
  ...DEFAULT_ASK_WINDOW_PREFS,

  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    const prefs = readAskWindowPrefs(window.localStorage);
    set({ ...prefs, hydrated: true });
  },

  setOpen: (open) => set({ open }),

  toggleOpen: () => set((state) => ({ open: !state.open })),

  requestAskPrompt: (prompt) => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    set((state) => ({
      open: true,
      pendingPrompt: trimmed,
      pendingPromptNonce: state.pendingPromptNonce + 1,
    }));
  },

  consumePendingPrompt: () => set({ pendingPrompt: null }),

  setPlacement: (placement) => {
    set({ placement });
    writeAskWindowPrefs({ ...extractPrefs(get()), placement });
  },

  setDockWidth: (dockWidth) => {
    const clamped = Math.min(Math.max(Math.round(dockWidth), 320), 640);
    set({ dockWidth: clamped });
    writeAskWindowPrefs({ ...extractPrefs(get()), dockWidth: clamped });
  },

  setFloatRect: (patch) => {
    const current = get();
    const nextPrefs: AskWindowPrefs = {
      ...extractPrefs(current),
      floatX: patch.x !== undefined ? patch.x : current.floatX,
      floatY: patch.y !== undefined ? patch.y : current.floatY,
      floatWidth: patch.width !== undefined ? patch.width : current.floatWidth,
      floatHeight: patch.height !== undefined ? patch.height : current.floatHeight,
    };
    set({
      floatX: nextPrefs.floatX,
      floatY: nextPrefs.floatY,
      floatWidth: nextPrefs.floatWidth,
      floatHeight: nextPrefs.floatHeight,
    });
    writeAskWindowPrefs(nextPrefs);
  },
}));
