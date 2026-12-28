import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { journeyById } from "./journeys.ts";
import { readingPlanById } from "./reading-plans.ts";
import {
  STUDY_NOTE_TEMPLATES,
  buildJourneyStepNote,
  buildNoteFromTemplate,
  buildReadingPlanNote,
  studyNoteTemplateById,
} from "./study-templates.ts";
import { sanitizeStudyNoteReference } from "../lib/study-data.ts";

describe("STUDY_NOTE_TEMPLATES integrity and builders", () => {
  it("defines 11 unique templates with non-empty metadata and bodies", () => {
    assert.equal(STUDY_NOTE_TEMPLATES.length, 11);
    const seen = new Set<string>();
    for (const tpl of STUDY_NOTE_TEMPLATES) {
      assert.ok(!seen.has(tpl.id), `Duplicate template id: ${tpl.id}`);
      seen.add(tpl.id);
      assert.equal(studyNoteTemplateById(tpl.id)?.id, tpl.id);
      assert.ok(tpl.name.trim().length > 0);
      assert.ok(tpl.shortLabel.trim().length > 0);
      assert.ok(tpl.description.trim().length > 0);
      assert.ok(tpl.defaultTitlePrefix.trim().length > 0);
      assert.ok(tpl.body.trim().length > 0);
    }
    assert.equal(studyNoteTemplateById("missing-template"), undefined);
  });

  it("builds notes from templates with and without context references", () => {
    const soap = studyNoteTemplateById("soap");
    assert.ok(soap);

    const blank = buildNoteFromTemplate(soap);
    assert.equal(blank.title, "SOAP Study");
    assert.equal(blank.ref, null);
    assert.equal(blank.text, soap.body);

    const withRef = buildNoteFromTemplate(soap, {
      ref: { kind: "bible", bookIndex: 0, chapter: 1, verse: 1 },
    });
    assert.equal(withRef.title, "SOAP — Genesis 1:1");
    assert.deepEqual(withRef.ref, { kind: "bible", bookIndex: 0, chapter: 1, verse: 1 });
    assert.ok(sanitizeStudyNoteReference(withRef.ref));
    assert.equal(withRef.text, soap.body);
  });

  it("builds journey step notes for both passage-linked and record-only steps", () => {
    const exodus = journeyById("exodus-and-egypt");
    assert.ok(exodus);
    const sinaiStep = exodus.steps.find((s) => s.recordId === "sinai");
    assert.ok(sinaiStep);

    const passageNote = buildJourneyStepNote(exodus, sinaiStep);
    assert.equal(passageNote.ref.kind, "bible");
    assert.ok(sanitizeStudyNoteReference(passageNote.ref));
    assert.ok(passageNote.title.includes(exodus.title));
    assert.ok(passageNote.text.includes("Passage:"));
    assert.ok(passageNote.text.includes("Reflection Question"));
    assert.ok(passageNote.text.includes("## Observations"));

    const abraham = journeyById("abraham-contemporaries");
    assert.ok(abraham);
    const urStep = abraham.steps.find((s) => s.recordId === "ur");
    assert.ok(urStep);

    const recordNote = buildJourneyStepNote(abraham, urStep);
    assert.deepEqual(recordNote.ref, { kind: "record", recordId: "ur" });
    assert.ok(sanitizeStudyNoteReference(recordNote.ref));
    assert.ok(!recordNote.text.includes("Passage:"));
    assert.ok(recordNote.text.includes("## Takeaway"));
  });

  it("builds reading plan notes with valid bible references and reflection prompts", () => {
    const plan = readingPlanById("foundations-in-7");
    assert.ok(plan);
    const day1 = plan.entries[0];
    const note = buildReadingPlanNote(plan, day1);

    assert.equal(note.ref.kind, "bible");
    assert.ok(sanitizeStudyNoteReference(note.ref));
    assert.ok(note.title.includes("Day 1"));
    assert.ok(note.text.includes(day1.focus));
    assert.ok(note.text.includes(day1.reflectionPrompt));
    assert.ok(note.text.includes("## Notes"));
    assert.ok(note.text.includes("## Application"));
  });
});
