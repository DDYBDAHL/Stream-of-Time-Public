import type { UserStatus } from "./auth-types.ts";

export type AiProviderKind = "ollama" | "openai";

export type AiThinkingMode = "off" | "default" | "on";

export interface PublicAiEndpoint {
  id: string;
  label: string;
  provider: AiProviderKind;
  model: string;
}

export interface PublicAiConfig {
  enabled: boolean;
  requireAuth: boolean;
  webSearchEnabled: boolean;
  activeEndpointId: string;
  allowUserEndpointSwitch: boolean;
  endpoints: PublicAiEndpoint[];
}

export interface AdminAiEndpoint {
  id: string;
  label: string;
  provider: AiProviderKind;
  baseUrl: string;
  model: string;
  hasApiKey: boolean;
  apiKeyPreview: string;
  thinking: AiThinkingMode;
  numCtx: number;
}

export interface AdminAiEndpointInput {
  id: string;
  label: string;
  provider: AiProviderKind;
  baseUrl: string;
  model: string;
  apiKey?: string;
  clearApiKey?: boolean;
  thinking: AiThinkingMode;
  numCtx?: number;
}

export interface AdminAiSettingsView {
  source: "database" | "env" | "none";
  envConfigured: boolean;
  enabled: boolean;
  activeEndpointId: string;
  allowUserEndpointSwitch: boolean;
  endpoints: AdminAiEndpoint[];
  searxngUrl: string;
  searxngEnabled: boolean;
  requireAuth: boolean;
  maxTurns: number;
  maxTokens: number;
  systemPromptExtra: string;
  updatedAt: number | null;
  updatedBy: string | null;
}

export interface AdminAiSettingsInput {
  enabled: boolean;
  activeEndpointId: string;
  allowUserEndpointSwitch: boolean;
  endpoints: AdminAiEndpointInput[];
  searxngUrl: string;
  searxngEnabled: boolean;
  requireAuth: boolean;
  maxTurns: number;
  maxTokens: number;
  systemPromptExtra: string;
}

export interface AskChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AskWebSource {
  title: string;
  url: string;
  snippet: string;
}

export interface AskContextPayload {
  selectedRecordId?: string | null;
  bibleBookIndex?: number;
  bibleChapter?: number;
  bibleVerse?: number | null;
  bibleTranslation?: string;
  quranSurah?: number;
  quranAyah?: number | null;
  quranTranslation?: string;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  authProvider: "local" | "cloudflare";
  role: "admin" | "member";
  status: UserStatus;
  requestNote: string | null;
  createdAt: number;
  lastSeenAt: number | null;
  activeSessions: number;
  studyUpdatedAt: number;
  prefsUpdatedAt: number;
  bookmarkCount: number;
  highlightCount: number;
  noteCount: number;
  aiAskCount: number;
}

export interface AdminOverviewStats {
  totalUsers: number;
  pendingUsers: number;
  activeSessions: number;
  totalStudyItems: number;
  aiAsks24h: number;
  aiAsksTotal: number;
}

export interface ActivityLogEntry {
  id: number;
  userId: string | null;
  username: string | null;
  action: string;
  detail: string | null;
  meta: Record<string, unknown> | null;
  createdAt: number;
}
