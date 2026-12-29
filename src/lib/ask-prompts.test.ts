import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { placeForRecord } from "../data/places.ts";
import { recordById } from "../data/timeline.ts";
import {
  buildAskComparePrompt,
  buildAskKinPrompt,
  buildAskPassagePrompt,
  buildAskRecordPrompt,
  buildAskYearPrompt,
} from "./ask-prompts.ts";

describe("ask-prompts", () => {
  it("builds record prompts for located and unlocated entries", () => {
    const cyrus = recordById("cyrus");
    assert.ok(cyrus);
    const cyrusPlace = placeForRecord(cyrus.id);
    assert.ok(cyrusPlace);
    assert.equal(
      buildAskRecordPrompt(cyrus, cyrusPlace),
      `Give me the biblical and historical context for ${cyrus.name} (539 BC – 530 BC) associated with ${cyrusPlace.name}.`,
    );

    assert.equal(
      buildAskRecordPrompt(cyrus, null),
      `Give me the biblical and historical context for ${cyrus.name} (539 BC – 530 BC).`,
    );
  });

  it("builds kin prompts with and without an anchor record", () => {
    assert.equal(
      buildAskKinPrompt("Sarah", "Abraham"),
      "Give me the biblical context and family connections for Sarah (related to Abraham).",
    );
    assert.equal(
      buildAskKinPrompt("Sarah"),
      "Give me the biblical context and family connections for Sarah.",
    );
    assert.equal(
      buildAskKinPrompt("Sarah", "   "),
      "Give me the biblical context and family connections for Sarah.",
    );
  });

  it("builds compare prompts with both spans", () => {
    const cyrus = recordById("cyrus");
    const daniel = recordById("daniel");
    assert.ok(cyrus && daniel);
    const prompt = buildAskComparePrompt(cyrus, daniel);
    assert.ok(prompt.includes(cyrus.name));
    assert.ok(prompt.includes(daniel.name));
    assert.ok(prompt.includes("539 BC – 530 BC"));
    assert.ok(prompt.includes("Compare "));
  });

  it("builds passage prompts for Bible verses and Quran ayahs", () => {
    assert.equal(
      buildAskPassagePrompt("James 1:1", "verse"),
      "Explain the biblical and historical context for James 1:1.",
    );
    assert.equal(
      buildAskPassagePrompt("Al-Fatiha 1:1", "ayah"),
      "Explain the historical context and any biblical parallels for Al-Fatiha 1:1.",
    );
  });

  it("builds year prompts with up to three notable entries", () => {
    assert.equal(
      buildAskYearPrompt(-539),
      "What major biblical and historical events were happening around 539 BC?",
    );
    assert.equal(
      buildAskYearPrompt(-539, ["Cyrus", "Daniel", "Zerubbabel", "Babylon falls to Cyrus"]),
      "What major biblical and historical events were happening around 539 BC? Notable entries: Cyrus, Daniel, Zerubbabel.",
    );
    assert.equal(
      buildAskYearPrompt(62, ["  ", ""]),
      "What major biblical and historical events were happening around AD 62?",
    );
  });
});
