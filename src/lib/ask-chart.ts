import {
  ancestorsOf,
  childrenOf,
  KIN,
  kinMember,
  siblingsOf,
  spousesOf,
  type KinMember,
} from "../data/kinship.ts";
import { atThisTime, recordById, RECORDS, type TimelineRecord } from "../data/timeline.ts";
import { hasPhrase, matchChartRecords, normalizeQuestion, type ChartSource } from "./chart-notes.ts";
import {
  formatAnnoMundi,
  formatSpan,
  formatYear,
  parseYearQuery,
  RANGE_END,
  RANGE_START,
  yearsBetween,
} from "./years.ts";

export interface AskResult {
  ok: boolean;
  answer: string;
  sources: ChartSource[];
}

const QURAN_INTENT_RE = /\b(?:quran|qur['’]an|islamic|islam|surah|sura|ayah|compare|comparison|parallel|muslim)\b/i;
const ALIVE_INTENT_RE = /\b(?:alive|lived|living|contemporar\w*|same time|overlap\w*|during the time of|at the time of|in the days of|in the lifetime of)\b/i;
const RULER_INTENT_RE = /\b(?:ruling|ruled|ruler|rulers|king|kings|reign|reigned|reigning|emperor|emperors|pharaoh|pharaohs|judge|judges|monarch|monarchs|throne)\b/i;
const KIN_INTENT_RE = /\b(?:father|mother|parent|parents|son|sons|daughter|daughters|child|children|wife|wives|husband|spouse|spouses|married|brother|brothers|sister|sisters|sibling|siblings|family|ancestor|ancestors|descendant|descendants|lineage|genealogy|forefather)\b/i;
const WHEN_INTENT_RE = /\b(?:when|what year|which year|date|dated|how long|how old|lifespan|born|died|age)\b/i;
const EVENT_INTENT_RE = /\b(?:what happened|events?|occurred|took place)\b/i;
const CONTEXT_PRONOUN_RE = /\b(?:this|that|him|her|them|then|here)\b/i;

const NO_MATCH_ANSWER =
  'Nothing on the chart matches that. Try a name, reign, event, or year drawn on the map — for example, "Who was alive during the time of Noah?", "Who was ruling when Isaiah was preaching?", or "701 BC".';

export function askChart(rawQuestion: string, selectedId?: string | null): AskResult {
  const question = typeof rawQuestion === "string" ? rawQuestion.trim() : "";
  if (question.length < 2 || question.length > 400) {
    return {
      ok: false,
      answer: "Keep the question to a sentence or two.",
      sources: [],
    };
  }

  const normalized = normalizeQuestion(question);
  const explicitYear = extractYearFromQuestion(question);
  const matches = matchChartRecords(question, 6);
  const kinMatches = matchKinMembers(normalized);

  const wantsQuran = QURAN_INTENT_RE.test(question);
  const wantsAlive = ALIVE_INTENT_RE.test(question);
  const wantsRulers = RULER_INTENT_RE.test(question);
  const wantsKin = KIN_INTENT_RE.test(question);
  const wantsWhen = WHEN_INTENT_RE.test(question);
  const wantsEvents = EVENT_INTENT_RE.test(question);

  let primary: TimelineRecord | undefined;
  if (wantsQuran) {
    primary = matches.find((record) => record.quran != null && record.id !== "quran") ?? matches[0];
  } else {
    primary = matches[0];
  }

  if (explicitYear != null && (matches.length === 0 || matches.every((record) => record.type === "nation"))) {
    return answerForYear(explicitYear, { wantsRulers, wantsAlive });
  }

  const hasContextualIntent =
    wantsAlive ||
    wantsRulers ||
    wantsKin ||
    wantsQuran ||
    wantsWhen ||
    wantsEvents ||
    CONTEXT_PRONOUN_RE.test(question);

  if (!primary && kinMatches.length === 0 && selectedId && hasContextualIntent) {
    primary = recordById(selectedId);
  }

  const kinTarget =
    (primary ? kinMember(primary.id) : undefined) ??
    (wantsQuran ? kinMatches.find((member) => member.quran != null) : undefined) ??
    kinMatches[0];

  if (wantsQuran && (primary?.quran || kinTarget?.quran)) {
    return answerQuranParallel(primary, kinTarget);
  }

  if (wantsKin && kinTarget) {
    return answerKinship(question, kinTarget, primary);
  }

  if (wantsRulers && primary) {
    return answerRulers(primary);
  }

  if (wantsAlive && primary) {
    return answerAlive(primary);
  }

  if (wantsWhen && primary) {
    return answerWhen(primary);
  }

  if (primary) {
    const extraMatches = matches
      .filter((record) => record.id !== primary.id && record.id !== "quran")
      .slice(0, 2);
    return answerGeneral(primary, extraMatches);
  }

  if (kinTarget) {
    return answerUnchartedKin(kinTarget);
  }

  return {
    ok: true,
    answer: NO_MATCH_ANSWER,
    sources: [],
  };
}

function extractYearFromQuestion(question: string): number | null {
  const direct = parseYearQuery(question);
  if (direct != null && direct >= RANGE_START && direct <= RANGE_END) {
    return direct;
  }

  const amMatch = /\bAM\s*(\d{1,4})\b/i.exec(question);
  if (amMatch) {
    const year = Number(amMatch[1]) - 4004;
    if (year >= RANGE_START && year <= RANGE_END) return year;
  }

  const bcSuffix = /\b(\d{1,4})\s*(?:B\.?C\.?E?\.?)\b/i.exec(question);
  if (bcSuffix) {
    const year = -Number(bcSuffix[1]);
    if (year >= RANGE_START && year <= RANGE_END) return year;
  }

  const bcPrefix = /\b(?:B\.?C\.?E?\.?)\s*(\d{1,4})\b/i.exec(question);
  if (bcPrefix) {
    const year = -Number(bcPrefix[1]);
    if (year >= RANGE_START && year <= RANGE_END) return year;
  }

  const adPrefix = /\b(?:A\.?D\.?|C\.?E\.?)\s*(\d{1,4})\b/i.exec(question);
  if (adPrefix) {
    const year = Number(adPrefix[1]);
    if (year >= 1 && year <= RANGE_END) return year;
  }

  const adSuffix = /\b(\d{1,4})\s*(?:A\.?D\.?|C\.?E\.?)\b/i.exec(question);
  if (adSuffix) {
    const year = Number(adSuffix[1]);
    if (year >= 1 && year <= RANGE_END) return year;
  }

  return null;
}

function matchKinMembers(normalizedQuestion: string): KinMember[] {
  const hits: { member: KinMember; charted: boolean; nameLen: number }[] = [];
  for (const member of KIN) {
    const nameNorm = normalizeQuestion(member.name);
    if (nameNorm.length < 3 && nameNorm !== "ur") continue;
    if (!hasPhrase(normalizedQuestion, nameNorm)) continue;
    hits.push({
      member,
      charted: recordById(member.id) != null,
      nameLen: nameNorm.length,
    });
  }
  hits.sort((a, b) => {
    if (a.nameLen !== b.nameLen) return b.nameLen - a.nameLen;
    if (a.charted !== b.charted) return a.charted ? -1 : 1;
    return 0;
  });
  return hits.map((hit) => hit.member);
}

function spanRange(record: TimelineRecord): [number, number] {
  const end = record.endYear ?? record.startYear;
  return [Math.min(record.startYear, end), Math.max(record.startYear, end)];
}

function byStartAsc(a: TimelineRecord, b: TimelineRecord): number {
  return a.startYear - b.startYear || a.rank - b.rank;
}

function dedupeSources(records: (TimelineRecord | undefined)[], limit = 16): ChartSource[] {
  const seen = new Set<string>();
  const out: ChartSource[] = [];
  for (const record of records) {
    if (!record || seen.has(record.id)) continue;
    seen.add(record.id);
    out.push({ id: record.id, name: record.name });
    if (out.length >= limit) break;
  }
  return out;
}

function firstPara(summary: string, max = 420): string {
  const para = (summary.split(/\n\n+/)[0] ?? summary).trim();
  return para.length > max ? `${para.slice(0, max - 1)}…` : para;
}

function answerForYear(
  year: number,
  opts: { wantsRulers: boolean; wantsAlive: boolean },
): AskResult {
  const exact = RECORDS.filter((record) => {
    if (record.type === "nation") return false;
    const [lo, hi] = spanRange(record);
    return lo <= year && hi >= year;
  });

  const reigns = exact.filter((r) => r.spanKind === "reign").sort(byStartAsc);
  const people = exact
    .filter((r) => r.type === "person" && r.spanKind !== "reign")
    .sort(byStartAsc);
  const events = exact.filter((r) => r.type === "event").sort((a, b) => a.rank - b.rank || byStartAsc(a, b));
  const books = exact.filter((r) => r.type === "book").sort(byStartAsc);

  const label = `**${formatYear(year)}** (${formatAnnoMundi(year)})`;

  if (exact.length === 0) {
    const nearby = RECORDS.filter((record) => {
      if (record.type === "nation") return false;
      const [lo, hi] = spanRange(record);
      return Math.abs(lo - year) <= 10 || Math.abs(hi - year) <= 10;
    }).sort((a, b) => Math.abs(a.startYear - year) - Math.abs(b.startYear - year));

    if (nearby.length === 0) {
      return {
        ok: true,
        answer: `No charted events, reigns, or lifespans fall at ${label}.`,
        sources: [],
      };
    }

    const lines = nearby.slice(0, 8).map((r) => `- **${r.name}** (${formatSpan(r.startYear, r.endYear)})`);
    return {
      ok: true,
      answer: `Nothing falls on ${label} directly. Nearest chart entries:\n\n${lines.join("\n")}`,
      sources: dedupeSources(nearby),
    };
  }

  const sections: string[] = [`On the chart at ${label}:`];
  const orderedSources: TimelineRecord[] = [];

  if (opts.wantsRulers) {
    if (reigns.length > 0) {
      sections.push(
        `**Reigns & rulers (${reigns.length}):**\n${reigns
          .slice(0, 16)
          .map((r) => `- **${r.name}** (${formatSpan(r.startYear, r.endYear)}, ${r.band})`)
          .join("\n")}`,
      );
      orderedSources.push(...reigns);
    } else {
      sections.push(`No charted reigns or judges overlap ${label}.`);
    }
    if (people.length > 0) {
      sections.push(
        `**Charted lives (${people.length}):** ${people
          .slice(0, 8)
          .map((p) => `**${p.name}** (${formatSpan(p.startYear, p.endYear)})`)
          .join(", ")}.`,
      );
      orderedSources.push(...people);
    }
  } else if (opts.wantsAlive) {
    if (people.length > 0) {
      sections.push(
        `**Charted lifespans (${people.length}):**\n${people
          .slice(0, 16)
          .map((p) => `- **${p.name}** (${formatSpan(p.startYear, p.endYear)})`)
          .join("\n")}`,
      );
      orderedSources.push(...people);
    }
    if (reigns.length > 0) {
      sections.push(
        `**Overlapping reigns (${reigns.length}):**\n${reigns
          .slice(0, 12)
          .map((r) => `- **${r.name}** (${formatSpan(r.startYear, r.endYear)})`)
          .join("\n")}`,
      );
      orderedSources.push(...reigns);
    }
  } else {
    if (events.length > 0) {
      sections.push(
        `**Events:**\n${events
          .slice(0, 10)
          .map((e) => `- **${e.name}** (${formatSpan(e.startYear, e.endYear)}): ${firstPara(e.summary, 180)}`)
          .join("\n")}`,
      );
      orderedSources.push(...events);
    }
    if (reigns.length > 0) {
      sections.push(
        `**Ruling:** ${reigns
          .slice(0, 10)
          .map((r) => `**${r.name}** (${formatSpan(r.startYear, r.endYear)})`)
          .join(", ")}.`,
      );
      orderedSources.push(...reigns);
    }
    if (people.length > 0) {
      sections.push(
        `**Alive on the chart:** ${people
          .slice(0, 12)
          .map((p) => `**${p.name}** (${formatSpan(p.startYear, p.endYear)})`)
          .join(", ")}.`,
      );
      orderedSources.push(...people);
    }
    if (books.length > 0 && events.length === 0) {
      sections.push(
        `**Books placed here:** ${books.slice(0, 6).map((b) => `**${b.name}**`).join(", ")}.`,
      );
      orderedSources.push(...books);
    }
  }

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources([...orderedSources, ...events, ...reigns, ...people, ...books]),
  };
}

function answerQuranParallel(primary?: TimelineRecord, kinTarget?: KinMember): AskResult {
  const quran = primary?.quran ?? kinTarget?.quran;
  if (!quran) {
    return primary ? answerGeneral(primary, []) : answerUnchartedKin(kinTarget!);
  }

  const name = primary?.name ?? kinTarget?.name ?? quran.quranicName;
  const sections: string[] = [];

  if (primary) {
    sections.push(
      `**${primary.name}** (${formatSpan(primary.startYear, primary.endYear)} · ${formatAnnoMundi(primary.startYear)}): ${firstPara(primary.summary, 320)}`,
    );
  } else if (kinTarget) {
    sections.push(
      `**${kinTarget.name}** (named in scripture; no charted lifespan): ${kinTarget.uncharted ?? ""}`,
    );
  }

  sections.push(
    `**Quran parallel — ${quran.quranicName}**${quran.arabicName ? ` (${quran.arabicName})` : ""} · ${quran.surahRefs.join(", ")}`,
  );

  if (quran.sharedTeachings.length > 0) {
    sections.push(
      `**Shared teachings (${name}):**\n${quran.sharedTeachings.map((item) => `- ${item}`).join("\n")}`,
    );
  }

  if (quran.distinctions.length > 0) {
    sections.push(
      `**Key distinctions:**\n${quran.distinctions.map((item) => `- ${item}`).join("\n")}`,
    );
  }

  const related = (primary?.relatedIds ?? [])
    .map((id) => recordById(id))
    .filter((r): r is TimelineRecord => Boolean(r));
  const quranRecord = recordById("quran");

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources([primary, quranRecord, ...related], 10),
  };
}

function formatKinLabel(member: KinMember): string {
  const rec = recordById(member.id);
  if (rec) return `**${member.name}** (${formatSpan(rec.startYear, rec.endYear)})`;
  return `**${member.name}** (no charted lifespan)`;
}

function answerKinship(
  question: string,
  member: KinMember,
  primaryRecord?: TimelineRecord,
): AskResult {
  const father = member.fatherId ? kinMember(member.fatherId) : undefined;
  const mother = member.motherId ? kinMember(member.motherId) : undefined;
  const spouses = spousesOf(member.id);
  const children = childrenOf(member.id);
  const siblings = siblingsOf(member.id);
  const ancestors = ancestorsOf(member.id);

  const asksFather = /\bfather\b/i.test(question);
  const asksMother = /\bmother\b/i.test(question);
  const asksParents = /\bparents?\b/i.test(question);
  const asksChildren = /\b(?:son|sons|daughter|daughters|child|children)\b/i.test(question);
  const asksSpouse = /\b(?:wife|wives|husband|spouse|spouses|married)\b/i.test(question);
  const asksSiblings = /\b(?:brother|brothers|sister|sisters|sibling|siblings)\b/i.test(question);
  const asksAncestors = /\b(?:ancestor|ancestors|lineage|genealogy|forefather)\b/i.test(question);

  const hasSpecificRelation =
    asksFather || asksMother || asksParents || asksChildren || asksSpouse || asksSiblings || asksAncestors;

  const header = primaryRecord
    ? `**${primaryRecord.name}** (${formatSpan(primaryRecord.startYear, primaryRecord.endYear)}):`
    : `**${member.name}** (family tree entry):`;

  const lines: string[] = [];

  if (asksFather) {
    lines.push(father ? `**Father:** ${formatKinLabel(father)}.` : `No father is recorded for ${member.name} in the chart's family tree.`);
  }
  if (asksMother) {
    lines.push(mother ? `**Mother:** ${formatKinLabel(mother)}.` : `No mother is recorded for ${member.name} in the chart's family tree.`);
  }
  if (asksParents) {
    const parents = [father && `Father: ${formatKinLabel(father)}`, mother && `Mother: ${formatKinLabel(mother)}`].filter(Boolean);
    lines.push(parents.length > 0 ? `**Parents:** ${parents.join("; ")}.` : `No parents are recorded for ${member.name} in the chart's family tree.`);
  }
  if (asksSpouse) {
    lines.push(
      spouses.length > 0
        ? `**Spouse:** ${spouses.map(formatKinLabel).join(", ")}.`
        : `No spouse is recorded for ${member.name} in the chart's family tree.`,
    );
  }
  if (asksChildren) {
    lines.push(
      children.length > 0
        ? `**Children:**\n${children.map((child) => `- ${formatKinLabel(child)}`).join("\n")}`
        : `No children are recorded for ${member.name} in the chart's family tree.`,
    );
  }
  if (asksSiblings) {
    lines.push(
      siblings.length > 0
        ? `**Siblings:** ${siblings.map(formatKinLabel).join(", ")}.`
        : `No siblings are recorded for ${member.name} in the chart's family tree.`,
    );
  }
  if (asksAncestors) {
    lines.push(
      ancestors.length > 0
        ? `**Lineage:** ${[...ancestors, member].map((a) => `**${a.name}**`).join(" → ")}.`
        : `No earlier ancestors are recorded for ${member.name} in the chart's family tree.`,
    );
  }

  if (!hasSpecificRelation) {
    if (father) lines.push(`**Father:** ${formatKinLabel(father)}`);
    if (mother) lines.push(`**Mother:** ${formatKinLabel(mother)}`);
    if (spouses.length > 0) lines.push(`**Spouse:** ${spouses.map(formatKinLabel).join(", ")}`);
    if (siblings.length > 0) lines.push(`**Siblings:** ${siblings.map(formatKinLabel).join(", ")}`);
    if (children.length > 0) lines.push(`**Children:** ${children.map(formatKinLabel).join(", ")}`);
    if (lines.length === 0) {
      lines.push(`No parent, spouse, or child links are recorded for ${member.name} in the chart's family tree.`);
    }
  }

  if (member.aside) lines.push(member.aside);
  else if (member.uncharted) lines.push(member.uncharted);

  const sourceIds: (string | undefined)[] = [member.id];
  if (asksFather || asksParents || !hasSpecificRelation) sourceIds.push(father?.id);
  if (asksMother || asksParents || !hasSpecificRelation) sourceIds.push(mother?.id);
  if (asksSpouse || !hasSpecificRelation) sourceIds.push(...spouses.map((s) => s.id));
  if (asksChildren || !hasSpecificRelation) sourceIds.push(...children.map((c) => c.id));
  if (asksSiblings || !hasSpecificRelation) sourceIds.push(...siblings.map((s) => s.id));
  if (asksAncestors) sourceIds.push(...ancestors.map((a) => a.id));
  const sourceRecords = sourceIds
    .map((id) => (id ? recordById(id) : undefined))
    .filter((r): r is TimelineRecord => Boolean(r));

  return {
    ok: true,
    answer: [header, ...lines].join("\n\n"),
    sources: dedupeSources([primaryRecord, ...sourceRecords], 16),
  };
}

function answerRulers(primary: TimelineRecord): AskResult {
  const [lo, hi] = spanRange(primary);
  const reigns = RECORDS.filter((other) => {
    if (other.id === primary.id || other.spanKind !== "reign") return false;
    const [oLo, oHi] = spanRange(other);
    return oLo <= hi && oHi >= lo;
  }).sort(byStartAsc);

  if (reigns.length === 0) {
    const around = atThisTime(primary);
    const extras = [...around.people, ...around.events].slice(0, 5);
    const note =
      extras.length > 0
        ? ` Concurrent chart entries: ${extras.map((r) => `**${r.name}** (${formatSpan(r.startYear, r.endYear)})`).join(", ")}.`
        : "";
    return {
      ok: true,
      answer: `No charted reigns or judges overlap **${primary.name}** (${formatSpan(primary.startYear, primary.endYear)}).${note}`,
      sources: dedupeSources([primary, ...extras]),
    };
  }

  const maxShown = 18;
  const shown = reigns.slice(0, maxShown);
  const list = shown
    .map((r) => `- **${r.name}** (${formatSpan(r.startYear, r.endYear)}, ${r.band})`)
    .join("\n");
  const remainder =
    reigns.length > maxShown
      ? `\n\nShowing the first ${maxShown} of ${reigns.length} overlapping reigns across this span.`
      : "";

  return {
    ok: true,
    answer: `During **${primary.name}** (${formatSpan(primary.startYear, primary.endYear)}), ${reigns.length} charted ${reigns.length === 1 ? "reign overlaps" : "reigns overlap"} these years:\n\n${list}${remainder}`,
    sources: dedupeSources([primary, ...reigns], 16),
  };
}

function answerAlive(primary: TimelineRecord): AskResult {
  const [lo, hi] = spanRange(primary);
  const overlapping = RECORDS.filter((other) => {
    if (other.id === primary.id || other.type !== "person" || other.endYear == null) return false;
    const [oLo, oHi] = spanRange(other);
    return oLo <= hi && oHi >= lo;
  }).sort(byStartAsc);

  const lives = overlapping.filter((r) => r.spanKind !== "reign");
  const reigns = overlapping.filter((r) => r.spanKind === "reign");

  const immediateKin: KinMember[] = [];
  const selfKin = kinMember(primary.id);
  if (selfKin) {
    if (selfKin.fatherId) {
      const f = kinMember(selfKin.fatherId);
      if (f) immediateKin.push(f);
    }
    if (selfKin.motherId) {
      const m = kinMember(selfKin.motherId);
      if (m) immediateKin.push(m);
    }
    immediateKin.push(...spousesOf(primary.id), ...siblingsOf(primary.id), ...childrenOf(primary.id));
  }
  const unchartedFamily = immediateKin.filter(
    (member, idx, arr) =>
      Boolean(member.uncharted) &&
      recordById(member.id) == null &&
      arr.findIndex((other) => other.id === member.id) === idx,
  );

  const amSpan =
    primary.endYear != null && primary.endYear !== primary.startYear
      ? `${formatAnnoMundi(primary.startYear)} – ${formatAnnoMundi(primary.endYear)}`
      : formatAnnoMundi(primary.startYear);

  const sections: string[] = [
    `**${primary.name}** (${formatSpan(primary.startYear, primary.endYear)} · ${amSpan}):`,
  ];

  if (lives.length > 0) {
    const shownLives = lives.slice(0, 20);
    const bullets = shownLives.map((p) => `- **${p.name}** (${formatSpan(p.startYear, p.endYear)})`).join("\n");
    const extra = lives.length > 20 ? `\n\n…and ${lives.length - 20} more charted lifespans.` : "";
    sections.push(`**Charted lifespans overlapping these years (${lives.length}):**\n${bullets}${extra}`);
  }

  if (reigns.length > 0) {
    const shownReigns = reigns.slice(0, 16);
    const bullets = shownReigns
      .map((r) => `- **${r.name}** (${formatSpan(r.startYear, r.endYear)}, ${r.band})`)
      .join("\n");
    const extra = reigns.length > 16 ? `\n\n…and ${reigns.length - 16} more overlapping reigns.` : "";
    sections.push(`**Overlapping reigns & ministries (${reigns.length}):**\n${bullets}${extra}`);
  }

  if (lives.length === 0 && reigns.length === 0) {
    sections.push(
      `No other charted lifespans or reigns overlap ${primary.name} (${formatSpan(primary.startYear, primary.endYear)}) on this chart.`,
    );
  }

  if (unchartedFamily.length > 0) {
    sections.push(
      `Named in ${primary.name}’s immediate family without charted lifespans: ${unchartedFamily.map((m) => `**${m.name}**`).join(", ")}.`,
    );
  }

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources([primary, ...lives, ...reigns], 16),
  };
}

function answerWhen(primary: TimelineRecord): AskResult {
  const duration =
    primary.endYear != null && (primary.spanKind === "life" || primary.spanKind === "reign")
      ? ` (${yearsBetween(primary.startYear, primary.endYear)} years)`
      : "";
  const am =
    primary.endYear != null && primary.endYear !== primary.startYear
      ? `${formatAnnoMundi(primary.startYear)} – ${formatAnnoMundi(primary.endYear)}`
      : formatAnnoMundi(primary.startYear);

  const sections: string[] = [
    `**${primary.name}** — ${formatSpan(primary.startYear, primary.endYear)}${duration} (${am}).`,
    firstPara(primary.summary, 420),
  ];

  if (primary.markers && primary.markers.length > 0) {
    sections.push(
      `**Key markers:**\n${primary.markers
        .slice(0, 6)
        .map((m) => `- ${formatYear(m.year)}: ${m.label}`)
        .join("\n")}`,
    );
  }

  const related = primary.relatedIds
    .map((id) => recordById(id))
    .filter((r): r is TimelineRecord => Boolean(r));

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources([primary, ...related], 8),
  };
}

function answerGeneral(primary: TimelineRecord, extraMatches: TimelineRecord[]): AskResult {
  const sections: string[] = [
    `**${primary.name}** (${formatSpan(primary.startYear, primary.endYear)} · ${formatAnnoMundi(primary.startYear)}): ${firstPara(primary.summary, 600)}`,
  ];

  if (primary.markers && primary.markers.length > 0) {
    sections.push(
      `**Markers:** ${primary.markers
        .slice(0, 5)
        .map((m) => `${formatYear(m.year)} (${m.label})`)
        .join(" · ")}.`,
    );
  }

  const around = atThisTime(primary);
  const aroundItems = [...around.reigns.slice(0, 3), ...around.people.slice(0, 3), ...around.events.slice(0, 2)];
  if (aroundItems.length > 0) {
    sections.push(
      `**At this time on the chart:** ${aroundItems
        .map((item) => `**${item.name}** (${formatSpan(item.startYear, item.endYear)})`)
        .join(", ")}.`,
    );
  }

  if (primary.quran) {
    sections.push(
      `**Quran parallel:** **${primary.quran.quranicName}** (${primary.quran.surahRefs.slice(0, 3).join(", ")}). ${primary.quran.sharedTeachings[0]}`,
    );
  }

  for (const extra of extraMatches) {
    sections.push(
      `**${extra.name}** (${formatSpan(extra.startYear, extra.endYear)}): ${firstPara(extra.summary, 240)}`,
    );
  }

  const related = primary.relatedIds
    .map((id) => recordById(id))
    .filter((r): r is TimelineRecord => Boolean(r));

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources([primary, ...extraMatches, ...related, ...aroundItems], 10),
  };
}

function answerUnchartedKin(member: KinMember): AskResult {
  const father = member.fatherId ? kinMember(member.fatherId) : undefined;
  const mother = member.motherId ? kinMember(member.motherId) : undefined;
  const spouses = spousesOf(member.id);
  const children = childrenOf(member.id);

  const sections: string[] = [
    `**${member.name}** (named in scripture; no charted lifespan): ${member.uncharted ?? "This figure appears in the family tree without a numbered lifespan on the timeline."}`,
  ];

  const familyParts = [
    father && `Father: ${formatKinLabel(father)}`,
    mother && `Mother: ${formatKinLabel(mother)}`,
    spouses.length > 0 && `Spouse: ${spouses.map(formatKinLabel).join(", ")}`,
    children.length > 0 && `Children: ${children.map(formatKinLabel).join(", ")}`,
  ].filter(Boolean);

  if (familyParts.length > 0) {
    sections.push(`**Family links:** ${familyParts.join("; ")}.`);
  }

  if (member.quran) {
    sections.push(
      `**Quran parallel:** **${member.quran.quranicName}** (${member.quran.surahRefs.slice(0, 3).join(", ")}). ${member.quran.sharedTeachings[0]}`,
    );
  }

  const sourceRecords = [father, mother, ...spouses, ...children]
    .map((rel) => (rel ? recordById(rel.id) : undefined))
    .filter((r): r is TimelineRecord => Boolean(r));

  return {
    ok: true,
    answer: sections.join("\n\n"),
    sources: dedupeSources(sourceRecords, 8),
  };
}
