import type { PublicAiConfig } from "./ai-types.ts";
import type { TranslationId } from "./bible/load.ts";
import type { CustomizableMobileTab } from "./mobile-nav.ts";
import type { QuranTranslationId } from "./quran/load.ts";
import type { ScriptureCatalogPayload } from "./scripture-types.ts";
import type { ReadingOrder } from "../data/chronological-plan.ts";
import type { ReaderPrefs } from "./reader-prefs.ts";
import type { ThemeMode } from "./theme.ts";

export type UserStatus = "approved" | "pending" | "denied";

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  authProvider: "local" | "cloudflare";
  role: "admin" | "member";
  status: UserStatus;
  createdAt: number;
}

export interface AuthServerConfig {
  inviteRequired: boolean;
  cfAccessEnabled: boolean;
  accountsEnabled: boolean;
  requireLogin: boolean;
  requireApproval: boolean;
  allowRegistration: boolean;
  hasUsers?: boolean;
  ai?: PublicAiConfig;
  scriptures?: ScriptureCatalogPayload;
}

export interface AdminAccessSettingsView {
  source: "database" | "env";
  requireLogin: boolean;
  requireApproval: boolean;
  allowRegistration: boolean;
  updatedAt: number | null;
  updatedBy: string | null;
}

export interface AdminAccessSettingsInput {
  requireLogin: boolean;
  requireApproval: boolean;
  allowRegistration: boolean;
}

export interface SyncedReadingPrefs {
  translation: TranslationId;
  compareBibleTranslation: TranslationId | null;
  reader: ReaderPrefs;
  readingOrder: ReadingOrder;
  bookIndex: number;
  chapter: number;
  verse: number | null;
  quranTranslation: QuranTranslationId;
  quranArabic: boolean;
  surah: number;
  ayah: number | null;
  theme: ThemeMode;
  mobileNavTabs?: CustomizableMobileTab[];
  updatedAt: number;
}
