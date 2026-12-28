import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BOOKS } from "../data/books.ts";
import {
  buildJourneyShareUrl,
  buildPassageShareUrl,
  buildPlaceShareUrl,
  buildReadingPlanShareUrl,
  buildRecordShareUrl,
  buildYearShareUrl,
  parseDeepLink,
} from "./deep-link.ts";

describe("deep-link URL parsing and building", () => {
  it("round-trips record and comparison links", () => {
    const url = buildRecordShareUrl("https://stream.example.com/", "david", "confucius");
    const parsed = parseDeepLink(new URL(url).search);
    assert.deepEqual(parsed, { recordId: "david", compareId: "confucius" });

    const single = buildRecordShareUrl("https://stream.example.com/app", "gilgamesh", "gilgamesh");
    assert.deepEqual(parseDeepLink(new URL(single).search), { recordId: "gilgamesh" });
  });

  it("round-trips pinned year links and rejects out-of-range or zero years", () => {
    const url = buildYearShareUrl("https://stream.example.com/?old=1#hash", -480);
    assert.equal(url, "https://stream.example.com/?year=-480");
    assert.deepEqual(parseDeepLink(new URL(url).search), { year: -480 });

    assert.equal(parseDeepLink("?year=0"), null);
    assert.equal(parseDeepLink("?year=-5000"), null);
    assert.equal(parseDeepLink("?year=2025"), null);
    assert.equal(parseDeepLink("?year=notayear"), null);
  });

  it("round-trips Bible passage links with translation and parses Quran + lens links", () => {
    const genIdx = BOOKS.findIndex((b) => b.id === "gen");
    const url = buildPassageShareUrl("https://stream.example.com/", genIdx, 1, 1, "BSB");
    assert.deepEqual(parseDeepLink(new URL(url).search), {
      passage: { bookIndex: genIdx, chapter: 1, verse: 1 },
      translation: "BSB",
    });

    assert.deepEqual(parseDeepLink("?quran=19:16-20&lens=quran"), {
      quran: { surah: 19, ayahStart: 16, ayahEnd: 20 },
      lens: "quran",
    });
  });

  it("round-trips guided journey links and rejects unknown IDs", () => {
    const url = buildJourneyShareUrl("https://stream.example.com/", "myths-beside-history");
    assert.deepEqual(parseDeepLink(new URL(url).search), {
      journeyId: "myths-beside-history",
    });

    const genIdx = BOOKS.findIndex((b) => b.id === "gen");
    assert.deepEqual(parseDeepLink("?passage=Gen.1.1&t=ESV"), {
      passage: { bookIndex: genIdx, chapter: 1, verse: 1 },
      translation: "ESV",
    });

    assert.equal(parseDeepLink(""), null);
    assert.equal(parseDeepLink("?record=does-not-exist&journey=nope&t=bad/id"), null);
  });

  it("round-trips reading plan links with clamped day and rejects unknown plan IDs", () => {
    const url = buildReadingPlanShareUrl("https://stream.example.com/", "foundations-in-7", 4);
    assert.deepEqual(parseDeepLink(new URL(url).search), {
      planId: "foundations-in-7",
      planDay: 4,
    });

    const noDayUrl = buildReadingPlanShareUrl("https://stream.example.com/", "foundations-in-7");
    assert.deepEqual(parseDeepLink(new URL(noDayUrl).search), {
      planId: "foundations-in-7",
    });

    assert.deepEqual(parseDeepLink("?plan=foundations-in-7&day=999"), {
      planId: "foundations-in-7",
      planDay: 7,
    });
    assert.deepEqual(parseDeepLink("?plan=foundations-in-7&day=0"), {
      planId: "foundations-in-7",
      planDay: 1,
    });
    assert.equal(parseDeepLink("?plan=does-not-exist&day=2"), null);
  });

  it("round-trips atlas place links and view params", () => {
    const url = buildPlaceShareUrl("https://stream.example.com/", "jerusalem");
    assert.equal(url, "https://stream.example.com/?view=atlas&place=jerusalem");
    assert.deepEqual(parseDeepLink(new URL(url).search), {
      view: "atlas",
      placeId: "jerusalem",
    });

    assert.deepEqual(parseDeepLink("?view=timeline"), { view: "timeline" });
    assert.equal(parseDeepLink("?place=unknown-city&view=bogus"), null);
  });
});
