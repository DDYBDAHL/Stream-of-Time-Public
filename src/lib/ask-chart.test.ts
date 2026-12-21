import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { askChart } from "./ask-chart.ts";
import { readPrefs } from "./prefs.ts";

describe("askChart offline local query engine", () => {
  it('answers "Who was alive during the time of Noah" with overlapping lifespans, household notes, and clickable sources', () => {
    const result = askChart("Who was alive during the time of Noah");
    assert.equal(result.ok, true);
    assert.match(result.answer, /Noah.*2948 BC – 1998 BC/);

    for (const name of [
      "Enosh",
      "Kenan",
      "Mahalalel",
      "Jared",
      "Methuselah",
      "Lamech",
      "Shem",
      "Arphaxad",
      "Shelah",
      "Eber",
      "Peleg",
      "Reu",
      "Serug",
      "Nahor",
      "Terah",
    ]) {
      assert.ok(result.answer.includes(name), `expected contemporary ${name} in answer`);
    }

    assert.ok(result.answer.includes("Ham"));
    assert.ok(result.answer.includes("Japheth"));

    const sourceIds = result.sources.map((s) => s.id);
    assert.ok(sourceIds.includes("noah"));
    assert.ok(sourceIds.includes("methuselah"));
    assert.ok(sourceIds.includes("shem"));
  });

  it('answers "Who lived during the Flood?" with Flood date and overlapping figures', () => {
    const result = askChart("Who lived during the Flood?");
    assert.equal(result.ok, true);
    assert.match(result.answer, /The Flood.*2348 BC/);
    assert.ok(result.answer.includes("Methuselah"));
    assert.ok(result.answer.includes("Noah"));
    assert.ok(result.answer.includes("Shem"));
  });

  it('answers "Who was ruling when Isaiah was preaching?" with overlapping reigns', () => {
    const result = askChart("Who was ruling when Isaiah was preaching?");
    assert.equal(result.ok, true);
    assert.ok(result.answer.includes("Isaiah"));
    for (const ruler of ["Uzziah", "Jotham", "Ahaz", "Hezekiah", "Pekah", "Hoshea"]) {
      assert.ok(result.answer.includes(ruler), `expected ruler ${ruler}`);
    }
  });

  it('answers "What happened during the Exodus?" with event details and Moses', () => {
    const result = askChart("What happened during the Exodus?");
    assert.equal(result.ok, true);
    assert.match(result.answer, /The Exodus.*1491 BC/);
    assert.ok(result.answer.includes("Moses"));
  });

  it('answers "Compare Moses in the Bible and Quran" with Moses Quran parallel rather than generic Quran entry', () => {
    const result = askChart("Compare Moses in the Bible and Quran");
    assert.equal(result.ok, true);
    assert.ok(result.answer.includes("Moses"));
    assert.ok(result.answer.includes("Musa"));
    assert.ok(result.answer.includes("28:3–43"));
    assert.ok(result.answer.includes("Shared teachings"));
    assert.ok(result.answer.includes("Key distinctions"));
    assert.equal(result.sources[0]?.id, "moses");
  });

  it("answers kinship questions across charted and uncharted family members", () => {
    const noahFather = askChart("Who was Noah's father?");
    assert.equal(noahFather.ok, true);
    assert.ok(noahFather.answer.includes("Lamech"));
    assert.deepEqual(
      noahFather.sources.map((s) => s.id),
      ["noah", "lamech"],
    );

    const noahSons = askChart("Who were Noah's sons?");
    assert.equal(noahSons.ok, true);
    assert.ok(noahSons.answer.includes("Shem"));
    assert.ok(noahSons.answer.includes("Ham"));
    assert.ok(noahSons.answer.includes("Japheth"));

    const abrahamChildren = askChart("Who were Abraham's children?");
    assert.equal(abrahamChildren.ok, true);
    assert.ok(abrahamChildren.answer.includes("Ishmael"));
    assert.ok(abrahamChildren.answer.includes("Isaac"));
    assert.deepEqual(
      abrahamChildren.sources.map((s) => s.id),
      ["abraham", "ishmael", "isaac"],
    );

    const maryHusband = askChart("Who was Mary's husband?");
    assert.equal(maryHusband.ok, true);
    assert.ok(maryHusband.answer.includes("Mary"));
    assert.ok(maryHusband.answer.includes("Joseph"));
  });

  it("handles explicit year and Anno Mundi lookups", () => {
    const y701 = askChart("What happened in 701 BC?");
    assert.equal(y701.ok, true);
    assert.ok(y701.answer.includes("701 BC"));
    assert.ok(y701.answer.includes("Sennacherib"));
    assert.ok(y701.answer.includes("Hezekiah"));

    const y2000 = askChart("Who was alive in 2000 BC?");
    assert.equal(y2000.ok, true);
    assert.ok(y2000.answer.includes("Noah"));
    assert.ok(y2000.answer.includes("Shem"));
    assert.ok(y2000.answer.includes("Terah"));

    const am1656 = askChart("AM 1656");
    assert.equal(am1656.ok, true);
    assert.ok(am1656.answer.includes("2348 BC"));
    assert.ok(am1656.answer.includes("The Flood"));
  });

  it('answers date/"When" questions cleanly', () => {
    const whenNoah = askChart("When did Noah live?");
    assert.equal(whenNoah.ok, true);
    assert.ok(whenNoah.answer.includes("2948 BC"));
    assert.ok(whenNoah.answer.includes("1998 BC"));
    assert.ok(whenNoah.answer.includes("950 years"));
    assert.ok(whenNoah.answer.includes("Key markers"));
  });

  it("uses selectedId only for contextual queries and returns clean no-match message for unrelated queries", () => {
    const contextual = askChart("Who was alive then?", "noah");
    assert.equal(contextual.ok, true);
    assert.ok(contextual.answer.includes("Noah"));
    assert.ok(contextual.answer.includes("Methuselah"));

    const unrelated = askChart("quantum entanglement", "noah");
    assert.equal(unrelated.ok, true);
    assert.deepEqual(unrelated.sources, []);
    assert.match(unrelated.answer, /^Nothing on the chart matches that\./);
  });
});

describe("readPrefs localStorage hydration safety", () => {
  function withMockWindow(stored: string | null, fn: () => void) {
    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: {
        localStorage: {
          getItem: (key: string) => (key === "stream-of-time-v1" ? stored : null),
          setItem: () => {},
        },
      },
    });
    try {
      fn();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, "window", {
          configurable: true,
          writable: true,
          value: prevWindow,
        });
      }
    }
  }

  it("safely ignores leftover external provider or credential fields in stored prefs", () => {
    const legacy = JSON.stringify({
      translation: "WEB",
      bookIndex: 0,
      chapter: 6,
      verse: 9,
      originIndex: -24,
      pxPerYear: 0.5,
      mode: "split",
      split: 58,
      aiProvider: "external",
      providerSecret: "secret-leftover",
      llmModel: "legacy-model",
      customBaseUrl: "https://api.example.com",
    });
    withMockWindow(legacy, () => {
      const prefs = readPrefs();
      assert.ok(prefs);
      assert.equal(prefs.translation, "WEB");
      assert.equal(prefs.chapter, 6);
      assert.equal(prefs.verse, 9);
      assert.equal("aiProvider" in prefs, false);
      assert.equal("providerSecret" in prefs, false);
      assert.equal("llmModel" in prefs, false);
      assert.equal("customBaseUrl" in prefs, false);
    });
  });

  it("returns null on malformed or non-object JSON without throwing", () => {
    for (const raw of ["null", "[]", '"hello"', "{bad json"]) {
      withMockWindow(raw, () => {
        assert.equal(readPrefs(), null);
      });
    }
  });
});
