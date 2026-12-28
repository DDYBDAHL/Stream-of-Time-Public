import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  formatTableAsCsv,
  formatTableAsMarkdown,
  parseAskMarkdown,
  splitTableRow,
} from "./ask-markdown.ts";

describe("ask-markdown parser", () => {
  it("parses standard GFM tables with left, center, and right alignments", () => {
    const md = [
      "| Figure | Date | Tradition |",
      "| :--- | :---: | ---: |",
      "| **Moses** | 1571 BC | `Exod.2` |",
      "| **Musa** | Quran<br>Surah 20 | [Ref](https://example.com) |",
    ].join("\n");

    const blocks = parseAskMarkdown(md);
    assert.deepEqual(blocks, [
      {
        kind: "table",
        headers: ["Figure", "Date", "Tradition"],
        alignments: ["left", "center", "right"],
        rows: [
          ["**Moses**", "1571 BC", "`Exod.2`"],
          ["**Musa**", "Quran<br>Surah 20", "[Ref](https://example.com)"],
        ],
      },
    ]);
  });

  it("parses GFM tables without outer leading or trailing pipes", () => {
    const md = [
      "King | Reign | Capital",
      "--- | --- | ---",
      "David | 1055–1015 BC | Jerusalem",
      "Solomon | 1015–975 BC | Jerusalem",
    ].join("\n");

    const blocks = parseAskMarkdown(md);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].kind, "table");
    if (blocks[0].kind === "table") {
      assert.deepEqual(blocks[0].headers, ["King", "Reign", "Capital"]);
      assert.equal(blocks[0].rows.length, 2);
      assert.deepEqual(blocks[0].rows[0], ["David", "1055–1015 BC", "Jerusalem"]);
    }
  });

  it("respects escaped pipes and pipes inside backtick inline code spans", () => {
    assert.deepEqual(splitTableRow("| A \\| B | `x | y` | plain |"), ["A | B", "`x | y`", "plain"]);
  });

  it("pads uneven body rows and ends cleanly before prose or lists", () => {
    const md = [
      "| A | B | C |",
      "| --- | --- | --- |",
      "| 1 | 2 |",
      "| 3 | 4 | 5 |",
      "Afterward follows prose.",
      "- And a bullet",
    ].join("\n");

    const blocks = parseAskMarkdown(md);
    assert.equal(blocks.length, 3);
    assert.deepEqual(blocks[0], {
      kind: "table",
      headers: ["A", "B", "C"],
      alignments: ["left", "left", "left"],
      rows: [
        ["1", "2", ""],
        ["3", "4", "5"],
      ],
    });
    assert.deepEqual(blocks[1], { kind: "paragraph", text: "Afterward follows prose." });
    assert.deepEqual(blocks[2], { kind: "list", ordered: false, items: ["And a bullet"] });
  });

  it("handles streaming partial tables and unclosed code fences gracefully", () => {
    const partialTable = "| Name | Year |\n| --- | --- |\n| Noah | 2948 BC |";
    const tBlocks = parseAskMarkdown(partialTable);
    assert.equal(tBlocks.length, 1);
    assert.equal(tBlocks[0].kind, "table");

    const unclosedCode = "```json\n{\"key\": \"value\"}";
    const cBlocks = parseAskMarkdown(unclosedCode);
    assert.deepEqual(cBlocks, [{ kind: "code", lang: "json", content: '{"key": "value"}' }]);
  });

  it("parses h1-h6 headings, blockquotes, horizontal rules, code fences, and lists", () => {
    const md = [
      "#### Chronology Note",
      "> Line one",
      "> Line two",
      "---",
      "```",
      "4004 BC -> 2348 BC",
      "```",
      "**Bold** lead sentence.",
      "1. First",
      "2. Second",
    ].join("\n");

    const blocks = parseAskMarkdown(md);
    assert.deepEqual(blocks, [
      { kind: "heading", level: 4, text: "Chronology Note" },
      { kind: "blockquote", text: "Line one\nLine two" },
      { kind: "hr" },
      { kind: "code", lang: "", content: "4004 BC -> 2348 BC" },
      { kind: "paragraph", text: "**Bold** lead sentence." },
      { kind: "list", ordered: true, items: ["First", "Second"] },
    ]);
  });

  it("serializes tables cleanly to GFM Markdown and RFC 4180 CSV", () => {
    const headers = ["Event", "Date", "Notes"];
    const alignments = ["left", "center", "right"] as const;
    const rows = [
      ["Exodus | Red Sea", "1446 BC", 'Moses, "Aaron"<br>Exod. 14'],
      ["Sinai", "1446 BC", "Ten Words"],
    ];

    assert.equal(
      formatTableAsMarkdown(headers, alignments, rows),
      [
        "| Event | Date | Notes |",
        "| :--- | :---: | ---: |",
        '| Exodus \\| Red Sea | 1446 BC | Moses, "Aaron"<br>Exod. 14 |',
        "| Sinai | 1446 BC | Ten Words |",
      ].join("\n"),
    );

    assert.equal(
      formatTableAsCsv(headers, rows),
      [
        "Event,Date,Notes",
        'Exodus | Red Sea,1446 BC,"Moses, ""Aaron"" Exod. 14"',
        "Sinai,1446 BC,Ten Words",
      ].join("\n"),
    );
  });
});
