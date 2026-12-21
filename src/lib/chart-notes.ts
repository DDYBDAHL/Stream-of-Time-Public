import { atThisTime, recordById, RECORDS, type TimeCompany, type TimelineRecord } from "../data/timeline.ts";
import { exportStudyJson, exportStudyMarkdown, type StudyData } from "./study-data.ts";
import { formatSpan } from "./years.ts";

export { exportStudyJson, exportStudyMarkdown };

export type StudyExportFormat = "json" | "markdown";

export interface StudyExportPayload {
  filename: string;
  mime: string;
  content: string;
}

function formatExportDate(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function exportStudyNotes(
  data: StudyData,
  format: StudyExportFormat,
  now: Date = new Date(),
): StudyExportPayload {
  const dateStamp = formatExportDate(now);
  if (format === "json") {
    return {
      filename: `stream-of-time-study-${dateStamp}.json`,
      mime: "application/json",
      content: exportStudyJson(data),
    };
  }
  return {
    filename: `stream-of-time-notes-${dateStamp}.md`,
    mime: "text/markdown;charset=utf-8",
    content: exportStudyMarkdown(data),
  };
}

const STOP = new Set([
  "who", "what", "when", "where", "why", "how", "was", "were", "is", "are", "the", "and", "for",
  "with", "during", "about", "that", "this", "then", "from", "his", "her", "their", "have", "has",
  "had", "which", "into", "over", "after", "before", "while", "than", "just", "can", "could",
  "would", "should", "please", "tell", "did", "does", "not", "but", "you", "your", "there",
  "alive", "lived", "living", "live", "time", "times", "ruling", "ruled", "ruler", "rulers",
  "reign", "reigned", "reigning", "preaching", "preached", "happened", "happen", "compare",
  "comparison", "parallel", "people", "person", "someone", "anyone", "else", "many", "much",
  "long", "old", "born", "died", "death", "birth", "life", "lifespan", "contemporary",
  "contemporaries", "bible", "biblical", "scripture", "chart", "map", "father", "mother",
  "parent", "parents", "son", "sons", "daughter", "daughters", "child", "children", "wife",
  "wives", "husband", "spouse", "spouses", "brother", "brothers", "sister", "sisters",
  "sibling", "siblings", "family", "ancestor", "ancestors", "descendant", "descendants",
  "lineage", "genealogy", "year", "years", "date", "dates",
]);

const BOOK_INTENT_RE = /\b(?:book|books|gospel|epistle|letter|psalm|written|wrote)\b/i;

export interface ChartSource {
  id: string;
  name: string;
}

export function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/([a-z])['’](?=\s|$|[?.!,;:])/g, "$1");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasPhrase(haystack: string, phrase: string): boolean {
  if (!phrase) return false;
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(phrase)}(?:$|[^a-z0-9])`).test(haystack);
}

function coreName(record: TimelineRecord): string {
  const norm = normalizeQuestion(record.name);
  return norm.startsWith("the ") ? norm.slice(4) : norm;
}

export function matchChartRecords(question: string, limit = 5): TimelineRecord[] {
  const normalized = normalizeQuestion(question);
  const wantsBook = BOOK_INTENT_RE.test(normalized);
  const tokens = normalized
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((token) => (token.length >= 3 || token === "ur") && !STOP.has(token));

  const rankedAll = RECORDS.map((record) => ({
    record,
    score: scoreRecord(record, tokens, normalized),
  }))
    .filter((item) => item.score >= 9)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (wantsBook && a.record.type !== b.record.type) {
        if (a.record.type === "book") return -1;
        if (b.record.type === "book") return 1;
      } else if (!wantsBook && a.record.type !== b.record.type) {
        if (a.record.type === "book") return 1;
        if (b.record.type === "book") return -1;
      }
      return a.record.rank - b.record.rank;
    });

  const best = rankedAll[0]?.score ?? 0;
  const ranked = best >= 28 ? rankedAll.filter((item) => item.score >= best / 2) : rankedAll;
  const scored: TimelineRecord[] = [];
  for (const item of ranked) {
    if (scored.length >= limit) break;
    if (!wantsBook && item.record.type === "book") {
      const targetCore = coreName(item.record);
      if (scored.some((kept) => kept.type !== "book" && coreName(kept) === targetCore)) continue;
    }
    scored.push(item.record);
  }
  return scored;
}

export function chartNotes(question: string, selectedId?: string | null): { notes: string; sources: ChartSource[] } {
  const scored = matchChartRecords(question, 5);
  const selected = selectedId ? recordById(selectedId) : undefined;
  const primary = scored[0] ?? selected;
  const around = primary ? atThisTime(primary) : null;
  const related = primary
    ? primary.relatedIds
        .map((id) => recordById(id))
        .filter((record): record is TimelineRecord => Boolean(record))
        .slice(0, 5)
    : [];
  const company = around ? companySample(around) : [];
  const chosen: TimelineRecord[] = [];
  const seen = new Set<string>();
  for (const record of [...(selected ? [selected] : []), ...scored, ...related, ...company]) {
    if (seen.has(record.id)) continue;
    seen.add(record.id);
    chosen.push(record);
  }
  const focused = chosen.slice(0, 8);
  if (focused.length === 0) return { notes: "", sources: [] };

  const named = new Set(focused.map((record) => record.id));
  const extras = around ? overlapLine(around, named) : "";
  const notes = focused
    .map((record, index) => {
      const text = index < 5 ? brief(record.summary, 650) : brief(record.summary, 180);
      const quranLine =
        index < 5 && record.quran
          ? `\nQuran (${record.quran.quranicName}; ${record.quran.surahRefs.join(", ")}): ${record.quran.sharedTeachings[0]} Key distinction: ${record.quran.distinctions[0]}`
          : "";
      return `## ${record.name} (${record.spanKind}, ${formatSpan(record.startYear, record.endYear)})\n${text}${quranLine}`;
    })
    .join("\n\n");
  return {
    notes: extras ? `${notes}\n\n${extras}` : notes,
    sources: focused.map((record) => ({ id: record.id, name: record.name })),
  };
}

function companySample(around: TimeCompany): TimelineRecord[] {
  return [...spread(around.reigns, 3), ...around.people.slice(0, 2), ...around.events.slice(0, 2)];
}

function overlapLine(around: TimeCompany, named: Set<string>): string {
  const rulers = around.reigns.filter((record) => !named.has(record.id)).slice(0, 8);
  const people = around.people.filter((record) => !named.has(record.id)).slice(0, 5);
  const lines: string[] = [];
  if (rulers.length > 0) {
    lines.push(`Other rulers overlapping these years: ${nameYears(rulers)}.`);
  }
  if (people.length > 0) {
    lines.push(`Also in these years: ${nameYears(people)}.`);
  }
  return lines.join("\n");
}

function nameYears(records: TimelineRecord[]): string {
  return records.map((record) => `${record.name} (${formatSpan(record.startYear, record.endYear)})`).join("; ");
}

function spread<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const out: T[] = [];
  const used = new Set<number>();
  for (let i = 0; i < max; i++) {
    const index = Math.round((i * (items.length - 1)) / (max - 1));
    if (used.has(index)) continue;
    used.add(index);
    out.push(items[index]!);
  }
  return out;
}

function scoreRecord(record: TimelineRecord, tokens: string[], normalized: string): number {
  const name = normalizeQuestion(record.name);
  const trimmedName = name.startsWith("the ") ? name.slice(4) : name;
  const aliases = (record.aka ?? []).map((alias) => normalizeQuestion(alias));
  const qName = normalizeQuestion(record.quran?.quranicName ?? "")
    .replace(/\s*\([^)]*\)/g, "")
    .trim();
  const summary = record.summary.toLowerCase();

  let score = 0;
  if ((name.length >= 3 || name === "ur") && hasPhrase(normalized, name)) {
    score += 36;
  } else if (trimmedName !== name && trimmedName.length >= 3 && hasPhrase(normalized, trimmedName)) {
    score += 32;
  }
  if (qName.length >= 3 && hasPhrase(normalized, qName)) {
    score += 28;
  }
  for (const alias of aliases) {
    if (alias.length >= 3 && hasPhrase(normalized, alias)) {
      score += 28;
    }
  }

  const nameWords = name.split(/[^a-z0-9]+/).filter(Boolean);
  const qWords = qName ? qName.split(/[^a-z0-9]+/).filter(Boolean) : [];
  const aliasWords = aliases.flatMap((alias) => alias.split(/[^a-z0-9]+/).filter(Boolean));

  for (const token of tokens) {
    if (nameWords.includes(token)) score += 16;
    else if (qWords.includes(token)) score += 14;
    else if (token.length >= 4 && name.includes(token)) score += 9;
    else if (
      aliasWords.includes(token) ||
      (token.length >= 4 && aliases.some((alias) => alias.includes(token)))
    ) {
      score += 8;
    } else if (record.type !== "book" && hasPhrase(summary, token)) {
      score += 2;
    }
  }
  return score;
}

function brief(summary: string, max: number): string {
  const first = summary.split(/\n\n+/)[0] ?? summary;
  return first.length > max ? `${first.slice(0, max)}…` : first;
}
