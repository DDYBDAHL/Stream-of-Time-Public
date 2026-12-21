import { readingPlanById } from "../data/reading-plans.ts";

export const READING_PLANS_STORAGE_KEY = "stream-of-time-reading-plans-v1";

export interface StoredReadingPlanState {
  activePlanId: string | null;
  activeDay: number;
  completedDays: Record<string, number[]>;
}

export function createEmptyReadingPlanState(): StoredReadingPlanState {
  return {
    activePlanId: null,
    activeDay: 1,
    completedDays: {},
  };
}

function normalizeDays(planId: string, raw: unknown): number[] {
  const plan = readingPlanById(planId);
  if (!plan || !Array.isArray(raw)) return [];
  const maxDay = plan.entries.length;
  const valid = new Set<number>();
  for (const item of raw) {
    if (typeof item === "number" && Number.isInteger(item) && item >= 1 && item <= maxDay) {
      valid.add(item);
    }
  }
  return [...valid].sort((a, b) => a - b);
}

export function sanitizeReadingPlanState(raw: unknown): StoredReadingPlanState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createEmptyReadingPlanState();
  }
  const obj = raw as Record<string, unknown>;
  const completedDays: Record<string, number[]> = {};
  if (obj.completedDays && typeof obj.completedDays === "object" && !Array.isArray(obj.completedDays)) {
    for (const [planId, days] of Object.entries(obj.completedDays as Record<string, unknown>)) {
      const normalized = normalizeDays(planId, days);
      if (normalized.length > 0) {
        completedDays[planId] = normalized;
      }
    }
  }

  let activePlanId: string | null = null;
  let activeDay = 1;
  if (typeof obj.activePlanId === "string") {
    const plan = readingPlanById(obj.activePlanId);
    if (plan) {
      activePlanId = plan.id;
      const rawDay =
        typeof obj.activeDay === "number" && Number.isInteger(obj.activeDay) ? obj.activeDay : 1;
      activeDay = Math.min(Math.max(rawDay, 1), plan.entries.length);
    }
  }

  return {
    activePlanId,
    activeDay,
    completedDays,
  };
}

export function readReadingPlanState(): StoredReadingPlanState {
  if (typeof window === "undefined") return createEmptyReadingPlanState();
  try {
    const raw = window.localStorage.getItem(READING_PLANS_STORAGE_KEY);
    if (!raw) return createEmptyReadingPlanState();
    return sanitizeReadingPlanState(JSON.parse(raw));
  } catch {
    return createEmptyReadingPlanState();
  }
}

export function writeReadingPlanState(state: StoredReadingPlanState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      READING_PLANS_STORAGE_KEY,
      JSON.stringify(sanitizeReadingPlanState(state)),
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function toggleCompletedDay(
  map: Record<string, number[]>,
  planId: string,
  day: number,
): Record<string, number[]> {
  const plan = readingPlanById(planId);
  if (!plan || !Number.isInteger(day) || day < 1 || day > plan.entries.length) {
    return map;
  }
  const current = new Set(normalizeDays(planId, map[planId]));
  if (current.has(day)) {
    current.delete(day);
  } else {
    current.add(day);
  }
  const next = { ...map };
  const sorted = [...current].sort((a, b) => a - b);
  if (sorted.length === 0) {
    delete next[planId];
  } else {
    next[planId] = sorted;
  }
  return next;
}

export function isDayCompleted(
  map: Record<string, number[]>,
  planId: string,
  day: number,
): boolean {
  const days = map[planId];
  return Array.isArray(days) && days.includes(day);
}

export function planCompletionCount(map: Record<string, number[]>, planId: string): number {
  return normalizeDays(planId, map[planId]).length;
}

export function nextUnreadDay(map: Record<string, number[]>, planId: string): number {
  const plan = readingPlanById(planId);
  if (!plan || plan.entries.length === 0) return 1;
  const done = new Set(normalizeDays(planId, map[planId]));
  for (const entry of plan.entries) {
    if (!done.has(entry.day)) return entry.day;
  }
  return 1;
}
