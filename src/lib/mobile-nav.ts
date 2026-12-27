export type MobileTab = "map" | "bible" | "quran" | "study" | "ask" | "you";

export type CustomizableMobileTab = "study" | "quran" | "ask";

export const CUSTOMIZABLE_MOBILE_TABS: readonly CustomizableMobileTab[] = [
  "study",
  "quran",
  "ask",
];

export const DEFAULT_MOBILE_NAV_TABS: readonly CustomizableMobileTab[] = ["quran", "ask"];

export const MOBILE_PRIMARY_TABS: readonly MobileTab[] = [
  "map",
  "bible",
  "quran",
  "study",
  "ask",
];

export const MOBILE_RAIL_TABS: readonly MobileTab[] = [
  "map",
  "bible",
  "quran",
  "study",
  "ask",
  "you",
];

export const MOBILE_TAB_LABELS: Record<MobileTab, string> = {
  map: "Timeline",
  bible: "Bible",
  quran: "Quran",
  study: "Study",
  ask: "Ask",
  you: "You",
};

export interface MobileNavPreset {
  id: string;
  label: string;
  description: string;
  tabs: CustomizableMobileTab[];
}

export const MOBILE_NAV_PRESETS: readonly MobileNavPreset[] = [
  {
    id: "study-ask",
    label: "Bible & Study",
    description: "Map · Bible · Study · Ask · You",
    tabs: ["study", "ask"],
  },
  {
    id: "quran-ask",
    label: "Comparative",
    description: "Map · Bible · Quran · Ask · You",
    tabs: ["quran", "ask"],
  },
  {
    id: "study-quran",
    label: "Readers & Study",
    description: "Map · Bible · Study · Quran · You",
    tabs: ["study", "quran"],
  },
  {
    id: "minimal-study",
    label: "Minimal (4 tabs)",
    description: "Map · Bible · Study · You",
    tabs: ["study"],
  },
];

export function isCustomizableMobileTab(value: unknown): value is CustomizableMobileTab {
  return value === "study" || value === "quran" || value === "ask";
}

export function sanitizeMobileNavTabs(raw: unknown): CustomizableMobileTab[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_MOBILE_NAV_TABS];
  }
  const seen = new Set<CustomizableMobileTab>();
  const result: CustomizableMobileTab[] = [];
  for (const item of raw) {
    if (!isCustomizableMobileTab(item)) continue;
    if (seen.has(item)) continue;
    seen.add(item);
    result.push(item);
    if (result.length >= 2) break;
  }
  if (result.length === 0) {
    return [...DEFAULT_MOBILE_NAV_TABS];
  }
  return result;
}

export function buildMobileBottomTabs(middleTabs: readonly CustomizableMobileTab[]): MobileTab[] {
  return ["map", "bible", ...sanitizeMobileNavTabs(middleTabs), "you"];
}

export function hiddenMobileTabs(
  middleTabs: readonly CustomizableMobileTab[],
): CustomizableMobileTab[] {
  const active = new Set(sanitizeMobileNavTabs(middleTabs));
  return CUSTOMIZABLE_MOBILE_TABS.filter((tab) => !active.has(tab));
}

export function sameMobileNavTabs(
  a: readonly CustomizableMobileTab[],
  b: readonly CustomizableMobileTab[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
