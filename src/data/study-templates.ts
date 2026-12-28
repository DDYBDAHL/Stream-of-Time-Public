import type { GuidedJourney, JourneyStep } from "./journeys.ts";
import type { BibleReadingPlan, ReadingPlanEntry } from "./reading-plans.ts";
import { formatParsedRef, parseRef } from "../lib/refs.ts";
import {
  formatStudyNoteReference,
  sanitizeNoteTitle,
  type StudyNoteReference,
} from "../lib/study-data.ts";

export type StudyNoteTemplateCategory =
  | "devotional"
  | "exposition"
  | "history"
  | "biography"
  | "comparative"
  | "group";

export interface StudyNoteTemplate {
  id: string;
  name: string;
  shortLabel: string;
  category: StudyNoteTemplateCategory;
  description: string;
  defaultTitlePrefix: string;
  body: string;
}

export const STUDY_NOTE_TEMPLATES: readonly StudyNoteTemplate[] = [
  {
    id: "soap",
    name: "S.O.A.P. Devotional",
    shortLabel: "S.O.A.P.",
    category: "devotional",
    description: "Scripture, Observation, Application, and Prayer.",
    defaultTitlePrefix: "SOAP",
    body: [
      "## Scripture",
      "Key verse or phrase that stood out:",
      "",
      "## Observation",
      "What is happening here? Who is speaking, and what repeats?",
      "",
      "## Application",
      "How does this invite a concrete shift in thought, habit, or relationship?",
      "",
      "## Prayer",
      "",
    ].join("\n"),
  },
  {
    id: "inductive",
    name: "Inductive Study (O.I.A.)",
    shortLabel: "Inductive",
    category: "exposition",
    description: "Context, Observation, Interpretation, and Application.",
    defaultTitlePrefix: "Inductive",
    body: [
      "## Context & Genre",
      "Literary form, surrounding chapters, and original audience:",
      "",
      "## Observation (What does it say?)",
      "- Repeated words, contrasts, or structure:",
      "- People, places, and time markers:",
      "",
      "## Interpretation (What did it mean?)",
      "Main point for its first readers and links across Scripture:",
      "",
      "## Application (What changes now?)",
      "",
    ].join("\n"),
  },
  {
    id: "historical-context",
    name: "Historical & Timeline Context",
    shortLabel: "History",
    category: "history",
    description: "Era, contemporaries, political backdrop, and chronology notes.",
    defaultTitlePrefix: "Historical Context",
    body: [
      "## Era & Contemporaries",
      "Date on chart, neighboring empires, and overlapping figures:",
      "",
      "## Political & Cultural Backdrop",
      "Geography, treaties, customs, or tensions shaping the moment:",
      "",
      "## Archaeology & Chronology Notes",
      "Inscriptions, manuscripts, or date differences (e.g., Ussher vs. Assyrian-aligned):",
      "",
      "## Why History Clarifies the Text",
      "",
    ].join("\n"),
  },
  {
    id: "character-study",
    name: "Character / Biography Study",
    shortLabel: "Character",
    category: "biography",
    description: "Lifespan, turning points, character lessons, and wider place in the story.",
    defaultTitlePrefix: "Character Study",
    body: [
      "## Overview & Lifespan",
      "Era, family line, calling, and key relationships:",
      "",
      "## Key Turning Points",
      "- Early faithfulness or struggle:",
      "- Defining test or failure:",
      "- Later growth or legacy:",
      "",
      "## Character & Faith Lessons",
      "Strengths worth imitating and blind spots worth watching:",
      "",
      "## Place in the Wider Story",
      "",
    ].join("\n"),
  },
  {
    id: "comparative-scripture",
    name: "Bible & Quran Comparison",
    shortLabel: "Compare",
    category: "comparative",
    description: "Side-by-side comparison of shared narratives and key divergences.",
    defaultTitlePrefix: "Comparison",
    body: [
      "## Biblical Account",
      "Passage(s), setting, and main emphasis:",
      "",
      "## Quranic Parallel",
      "Surah / ayah reference(s) and narrative focus:",
      "",
      "## Shared Threads",
      "Events, themes, or moral lessons echoed in both:",
      "",
      "## Key Divergences",
      "Theological, historical, or narrative differences worth noting carefully:",
      "",
    ].join("\n"),
  },
  {
    id: "sermon-group",
    name: "Small Group / Teaching Outline",
    shortLabel: "Group / Outline",
    category: "group",
    description: "Big idea, key movements, discussion questions, and takeaways.",
    defaultTitlePrefix: "Outline",
    body: [
      "## Big Idea",
      "One clear sentence summarizing the passage:",
      "",
      "## Key Movements",
      "1. ",
      "2. ",
      "3. ",
      "",
      "## Discussion Questions",
      "- Observation: ",
      "- Meaning: ",
      "- Life today: ",
      "",
      "## Closing Takeaway & Prayer Requests",
      "",
    ].join("\n"),
  },
  {
    id: "psalm-wisdom",
    name: "Psalm & Wisdom Meditation",
    shortLabel: "Psalm / Wisdom",
    category: "devotional",
    description: "Setting, imagery, portrait of God, and personal response.",
    defaultTitlePrefix: "Meditation",
    body: [
      "## Setting & Mood",
      "Historical backdrop (if known) and emotional tone (lament, praise, trust, wonder):",
      "",
      "## Imagery & Parallelism",
      "Metaphors, repeated lines, or turning points:",
      "",
      "## Portrait of God",
      "What attributes, promises, or actions are highlighted?",
      "",
      "## Personal Response",
      "A line to carry with me or pray back today:",
      "",
    ].join("\n"),
  },
  {
    id: "word-translation-study",
    name: "Word & Translation Study",
    shortLabel: "Word Study",
    category: "exposition",
    description: "Compare a key word or phrase across WEB, BSB, ASV, and KJV.",
    defaultTitlePrefix: "Word Study",
    body: [
      "## Key Word / Phrase",
      "Verse reference and focus word:",
      "",
      "## Across Translations",
      "- WEB: ",
      "- BSB: ",
      "- ASV: ",
      "- KJV: ",
      "",
      "## Context & Cross-References",
      "How the surrounding sentences and other passages use this idea:",
      "",
      "## Meaning & Takeaway",
      "What nuance becomes clearer after comparing?",
      "",
    ].join("\n"),
  },
  {
    id: "parable-narrative",
    name: "Parable & Story Study",
    shortLabel: "Parable",
    category: "exposition",
    description: "Audience, characters, surprise twist, and core kingdom truth.",
    defaultTitlePrefix: "Parable",
    body: [
      "## Audience & Setting",
      "Who is listening, and what question or tension prompted the story?",
      "",
      "## Characters & Surprise Twist",
      "Who behaves unexpectedly? Where does the story subvert normal assumptions?",
      "",
      "## Core Kingdom Truth",
      "Main truth the story illuminates about God, grace, or human hearts:",
      "",
      "## Personal Response",
      "Which character do I resemble most right now?",
      "",
    ].join("\n"),
  },
  {
    id: "chapter-summary",
    name: "Chapter Summary & Cross-Refs",
    shortLabel: "Chapter",
    category: "exposition",
    description: "One-line summary, timeline links, main flow, and cross-references.",
    defaultTitlePrefix: "Chapter Summary",
    body: [
      "## One-Line Summary & Key Verse",
      "",
      "## People, Places & Timeline",
      "Key figures, locations, and where this chapter sits on the chart:",
      "",
      "## Main Flow",
      "1. ",
      "2. ",
      "3. ",
      "",
      "## Cross-References",
      "Related OT/NT passages or themes:",
      "",
      "## Reflection",
      "",
    ].join("\n"),
  },
  {
    id: "lectio-divina",
    name: "Lectio Divina (Slow Reading)",
    shortLabel: "Lectio",
    category: "devotional",
    description: "Read, meditate, pray, and rest slowly with a short passage.",
    defaultTitlePrefix: "Lectio",
    body: [
      "## 1. Read (Lectio)",
      "Read slowly twice. Copy the single word or line that lingered:",
      "",
      "## 2. Meditate (Meditatio)",
      "Why might this phrase be meeting me today?",
      "",
      "## 3. Pray (Oratio)",
      "An honest prayer responding to what surfaced:",
      "",
      "## 4. Rest & Carry Forward (Contemplatio)",
      "One quiet posture or practice to carry into the rest of the day:",
      "",
    ].join("\n"),
  },
];

export function studyNoteTemplateById(id: string): StudyNoteTemplate | undefined {
  return STUDY_NOTE_TEMPLATES.find((template) => template.id === id);
}

export function buildNoteFromTemplate(
  template: StudyNoteTemplate,
  context?: { ref?: StudyNoteReference | null },
): { title: string; text: string; ref: StudyNoteReference | null } {
  const ref = context?.ref ?? null;
  const rawTitle = ref
    ? `${template.defaultTitlePrefix} — ${formatStudyNoteReference(ref)}`
    : `${template.defaultTitlePrefix} Study`;
  const title = sanitizeNoteTitle(rawTitle) ?? `${template.defaultTitlePrefix} Study`;
  return {
    title,
    text: template.body,
    ref,
  };
}

export function buildJourneyStepNote(
  journey: GuidedJourney,
  step: JourneyStep,
): { title: string; text: string; ref: StudyNoteReference } {
  const parsed = step.passageRef ? parseRef(step.passageRef) : null;
  const ref: StudyNoteReference = parsed
    ? {
        kind: "bible",
        bookIndex: parsed.bookIndex,
        chapter: parsed.chapter,
        ...(parsed.verseStart != null ? { verse: parsed.verseStart } : {}),
        ...(parsed.verseEnd != null && parsed.verseEnd > (parsed.verseStart ?? 0)
          ? { verseEnd: parsed.verseEnd }
          : {}),
      }
    : { kind: "record", recordId: step.recordId };

  const rawTitle = `${journey.title} — ${step.title}`;
  const title = sanitizeNoteTitle(rawTitle) ?? step.title;

  const lines: string[] = [
    `## Journey Context`,
    `${journey.title} · ${step.title}`,
    "",
    step.caption,
  ];
  if (parsed) {
    lines.push("", `Passage: ${formatParsedRef(parsed)}`);
  }
  if (step.studyPrompt) {
    lines.push("", "## Reflection Question", step.studyPrompt);
  }
  lines.push("", "## Observations", "", "## Takeaway", "");

  return {
    title,
    text: lines.join("\n"),
    ref,
  };
}

export function buildReadingPlanNote(
  plan: BibleReadingPlan,
  entry: ReadingPlanEntry,
): { title: string; text: string; ref: StudyNoteReference } {
  const ref: StudyNoteReference = {
    kind: "bible",
    bookIndex: entry.bookIndex,
    chapter: entry.chapter,
    ...(entry.verseStart != null ? { verse: entry.verseStart } : {}),
  };
  const rawTitle = `${plan.title} (Day ${entry.day}): ${entry.title}`;
  const title = sanitizeNoteTitle(rawTitle) ?? entry.title;

  const lines: string[] = [
    `## Reading ${entry.day} of ${plan.entries.length} — ${formatStudyNoteReference(ref)}`,
    `Focus: ${entry.focus}`,
    "",
    "## Reflection Question",
    entry.reflectionPrompt,
    "",
    "## Notes",
    "",
    "## Application",
    "",
  ];

  return {
    title,
    text: lines.join("\n"),
    ref,
  };
}
