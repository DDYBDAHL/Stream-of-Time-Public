import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyVerseTap,
  computeVerseScrollTop,
  contiguousRange,
  createEmptyVerseSelection,
  formatBiblePassageCopy,
  formatBibleRangeLabel,
  formatQuranPassageCopy,
  formatQuranRangeLabel,
  formatRangeNoteText,
  formatVerseSegments,
  startRangeSelection,
  toggleRangeMode,
} from "./reader-selection.ts";

describe("reader multi-verse selection state", () => {
  it("keeps single tap selecting one verse when range mode is off", () => {
    let state = createEmptyVerseSelection();
    state = applyVerseTap(state, 4);
    assert.deepEqual(state, {
      active: false,
      anchor: 4,
      verses: [4],
      rangeEstablished: false,
    });

    state = applyVerseTap(state, 6);
    assert.deepEqual(state, {
      active: false,
      anchor: 6,
      verses: [6],
      rangeEstablished: false,
    });
  });

  it("supports entering range mode via long-press or Select Range toggle and builds forward/backward contiguous ranges", () => {
    let state = startRangeSelection(4);
    assert.deepEqual(state, {
      active: true,
      anchor: 4,
      verses: [4],
      rangeEstablished: false,
    });

    // Forward range 4 -> 7
    state = applyVerseTap(state, 7);
    assert.deepEqual(state, {
      active: true,
      anchor: 4,
      verses: [4, 5, 6, 7],
      rangeEstablished: true,
    });

    // Backward range 7 -> 4 via toggleRangeMode from single verse 7
    let backward = applyVerseTap(createEmptyVerseSelection(), 7);
    backward = toggleRangeMode(backward, 7);
    assert.equal(backward.active, true);
    backward = applyVerseTap(backward, 4);
    assert.deepEqual(backward, {
      active: true,
      anchor: 7,
      verses: [4, 5, 6, 7],
      rangeEstablished: true,
    });

    // Tapping toggle off collapses back to anchor
    const collapsed = toggleRangeMode(backward, null);
    assert.deepEqual(collapsed, {
      active: false,
      anchor: 7,
      verses: [7],
      rangeEstablished: false,
    });

    // Tapping the sole anchor in pending range mode exits range mode
    const pending = startRangeSelection(3);
    const exited = applyVerseTap(pending, 3);
    assert.deepEqual(exited, {
      active: false,
      anchor: 3,
      verses: [3],
      rangeEstablished: false,
    });
  });

  it("supports desktop Shift+click from an anchor or empty selection and Ctrl/Cmd+click toggles", () => {
    // Shift+click from empty selection enters range mode at clicked verse
    let state = applyVerseTap(createEmptyVerseSelection(), 4, { shiftKey: true });
    assert.deepEqual(state, {
      active: true,
      anchor: 4,
      verses: [4],
      rangeEstablished: false,
    });

    // Shift+click with existing anchor selects contiguous range
    state = applyVerseTap(state, 7, { shiftKey: true });
    assert.deepEqual(state, {
      active: true,
      anchor: 4,
      verses: [4, 5, 6, 7],
      rangeEstablished: true,
    });

    // Shift+click again extends/changes range from anchor
    state = applyVerseTap(state, 9, { shiftKey: true });
    assert.deepEqual(state.verses, [4, 5, 6, 7, 8, 9]);

    // Ctrl/Cmd+click toggles individual verses
    let toggled = applyVerseTap(createEmptyVerseSelection(), 2);
    toggled = applyVerseTap(toggled, 5, { toggleKey: true });
    assert.deepEqual(toggled.verses, [2, 5]);
    assert.equal(toggled.active, true);
    assert.equal(toggled.rangeEstablished, true);

    toggled = applyVerseTap(toggled, 2, { toggleKey: true });
    toggled = applyVerseTap(toggled, 5, { toggleKey: true });
    assert.deepEqual(toggled, createEmptyVerseSelection());
  });

  it("refines an established range by tapping individual verses", () => {
    let state = startRangeSelection(4);
    state = applyVerseTap(state, 7); // [4, 5, 6, 7]

    // Remove inner verse 5
    state = applyVerseTap(state, 5);
    assert.deepEqual(state.verses, [4, 6, 7]);
    assert.equal(state.rangeEstablished, true);

    // Add verse 9
    state = applyVerseTap(state, 9);
    assert.deepEqual(state.verses, [4, 6, 7, 9]);

    // Refine down to 1 verse -> returns to waiting-for-end state
    state = applyVerseTap(state, 4);
    state = applyVerseTap(state, 6);
    state = applyVerseTap(state, 9);
    assert.deepEqual(state, {
      active: true,
      anchor: 7,
      verses: [7],
      rangeEstablished: false,
    });

    assert.deepEqual(contiguousRange(0, 4), []);
    assert.deepEqual(contiguousRange(5, 3), [3, 4, 5]);
  });
});

describe("reader range formatting and passage copy", () => {
  it("formats contiguous and non-contiguous verse labels cleanly", () => {
    assert.equal(formatVerseSegments([]), "");
    assert.equal(formatVerseSegments([4]), "4");
    assert.equal(formatVerseSegments([7, 4, 5, 6]), "4–7");
    assert.equal(formatVerseSegments([4, 6, 7, 9]), "4, 6–7, 9");

    assert.equal(formatBibleRangeLabel("Genesis", 1, [4, 5, 6, 7]), "Genesis 1:4–7");
    assert.equal(formatBibleRangeLabel("Genesis", 1, [4]), "Genesis 1:4");
    assert.equal(formatBibleRangeLabel("Genesis", 1, []), "Genesis 1");

    assert.equal(formatQuranRangeLabel(2, [255, 256, 257]), "Surah 2:255–257");
    assert.equal(formatQuranRangeLabel(2, [255]), "Surah 2:255");
    assert.equal(formatQuranRangeLabel(2, []), "Surah 2");
  });

  it("formats single and multi-verse Bible and Quran passages with citations", () => {
    assert.equal(
      formatBiblePassageCopy({
        bookName: "Genesis",
        chapter: 1,
        verses: [1],
        verseTexts: ["In the beginning God created the heavens and the earth."],
        translation: "WEB",
      }),
      "In the beginning God created the heavens and the earth.\n— Genesis 1:1 (WEB)",
    );

    assert.equal(
      formatBiblePassageCopy({
        bookName: "Genesis",
        chapter: 1,
        verses: [4, 5],
        verseTexts: ["God saw the light...", null],
        translation: "KJV",
      }),
      "4 God saw the light...\n5 [Verse omitted in KJV]\n— Genesis 1:4–5 (KJV)",
    );

    assert.equal(
      formatQuranPassageCopy({
        surah: 2,
        surahName: "Al-Baqarah",
        ayahs: [255, 256],
        ayahTexts: ["God - there is no god except Him...", "There shall be no compulsion in religion..."],
        arabicTexts: ["اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ", "لَا إِكْرَاهَ فِي الدِّينِ"],
        translationLabel: "Itani",
      }),
      "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ\n255 God - there is no god except Him...\nلَا إِكْرَاهَ فِي الدِّينِ\n256 There shall be no compulsion in religion...\n— Surah 2:255–256 (Al-Baqarah · Itani)",
    );
  });

  it("formats range note headers once without duplicating", () => {
    assert.equal(formatRangeNoteText("Genesis 1:4–7", "   "), "");
    assert.equal(
      formatRangeNoteText("Genesis 1:4–7", "Creation of light and sky."),
      "[Genesis 1:4–7]\nCreation of light and sky.",
    );
    assert.equal(
      formatRangeNoteText("Genesis 1:4–7", "[Genesis 1:4–7]\nEdited text."),
      "[Genesis 1:4–7]\nEdited text.",
    );
  });
});

describe("computeVerseScrollTop (no auto-centering)", () => {
  it("returns null when there is no overflow or the tapped verse is already visible", () => {
    assert.equal(
      computeVerseScrollTop({
        elementTop: 200,
        elementBottom: 260,
        containerTop: 0,
        containerBottom: 600,
        scrollTop: 0,
        clientHeight: 600,
        scrollHeight: 600,
      }),
      null,
    );

    // Verse is inside visible viewport below topInset and above bottomInset -> keep scroll intact
    assert.equal(
      computeVerseScrollTop({
        elementTop: 240,
        elementBottom: 310,
        containerTop: 0,
        containerBottom: 700,
        scrollTop: 500,
        clientHeight: 700,
        scrollHeight: 3000,
        topInset: 180,
        bottomInset: 60,
      }),
      null,
    );
  });

  it("returns null when a very long verse already fills the visible viewport", () => {
    assert.equal(
      computeVerseScrollTop({
        elementTop: 120,
        elementBottom: 720,
        containerTop: 0,
        containerBottom: 700,
        scrollTop: 400,
        clientHeight: 700,
        scrollHeight: 3000,
        topInset: 140,
        bottomInset: 40,
      }),
      null,
    );
  });

  it("scrolls up minimally when clipped by top header inset and down minimally when clipped at bottom", () => {
    // Clipped under top header (elementTop 120 < visibleTop 180)
    const scrollUp = computeVerseScrollTop({
      elementTop: 120,
      elementBottom: 170,
      containerTop: 0,
      containerBottom: 700,
      scrollTop: 500,
      clientHeight: 700,
      scrollHeight: 3000,
      topInset: 180,
      bottomInset: 0,
      margin: 16,
    });
    // delta = 120 - (180 + 16) = -76 -> 424
    assert.equal(scrollUp, 424);

    // Clipped below visible bottom (elementBottom 710 > visibleBottom 640)
    const scrollDown = computeVerseScrollTop({
      elementTop: 650,
      elementBottom: 710,
      containerTop: 0,
      containerBottom: 700,
      scrollTop: 500,
      clientHeight: 700,
      scrollHeight: 3000,
      topInset: 140,
      bottomInset: 60,
      margin: 16,
    });
    // delta = 710 - (640 - 16) = 86 -> 586
    assert.equal(scrollDown, 586);

    // Clamps cleanly at maxScrollTop
    const clamped = computeVerseScrollTop({
      elementTop: 820,
      elementBottom: 900,
      containerTop: 0,
      containerBottom: 700,
      scrollTop: 2280,
      clientHeight: 700,
      scrollHeight: 3000,
    });
    assert.equal(clamped, 2300);
  });
});
