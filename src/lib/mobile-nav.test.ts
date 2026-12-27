import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_MOBILE_NAV_TABS,
  MOBILE_NAV_PRESETS,
  MOBILE_PRIMARY_TABS,
  MOBILE_RAIL_TABS,
  MOBILE_TAB_LABELS,
  buildMobileBottomTabs,
  hiddenMobileTabs,
  sameMobileNavTabs,
  sanitizeMobileNavTabs,
} from "./mobile-nav.ts";
import { sanitizeSyncedReadingPrefs } from "./prefs.ts";

describe("mobile bottom nav customization", () => {
  it("exposes all 5 core study sources in MOBILE_PRIMARY_TABS and all 6 tabs in MOBILE_RAIL_TABS", () => {
    assert.deepEqual(MOBILE_PRIMARY_TABS, ["map", "bible", "quran", "study", "ask"]);
    assert.equal(new Set(MOBILE_PRIMARY_TABS).size, 5);
    assert.deepEqual(MOBILE_RAIL_TABS, ["map", "bible", "quran", "study", "ask", "you"]);
    assert.equal(MOBILE_TAB_LABELS.map, "Timeline");
    assert.equal(MOBILE_TAB_LABELS.bible, "Bible");
    assert.equal(MOBILE_TAB_LABELS.quran, "Quran");
    assert.equal(MOBILE_TAB_LABELS.study, "Study");
    assert.equal(MOBILE_TAB_LABELS.ask, "Ask");
    assert.equal(MOBILE_TAB_LABELS.you, "You");
  });

  it("falls back to default middle tabs when input is missing or invalid", () => {
    assert.deepEqual(sanitizeMobileNavTabs(undefined), [...DEFAULT_MOBILE_NAV_TABS]);
    assert.deepEqual(sanitizeMobileNavTabs(null), ["quran", "ask"]);
    assert.deepEqual(sanitizeMobileNavTabs("study"), ["quran", "ask"]);
    assert.deepEqual(sanitizeMobileNavTabs([]), ["quran", "ask"]);
    assert.deepEqual(sanitizeMobileNavTabs(["map", "you", "bogus"]), ["quran", "ask"]);
  });

  it("deduplicates and clamps customized middle tabs to at most 2", () => {
    assert.deepEqual(sanitizeMobileNavTabs(["study", "study", "ask", "quran"]), ["study", "ask"]);
    assert.deepEqual(sanitizeMobileNavTabs(["study"]), ["study"]);
    assert.deepEqual(sanitizeMobileNavTabs(["map", "study", "bible", "quran"]), ["study", "quran"]);
  });

  it("builds 4-tab and 5-tab bottom navigation bars with fixed Map, Bible, and You", () => {
    assert.deepEqual(buildMobileBottomTabs(["study"]), ["map", "bible", "study", "you"]);
    assert.deepEqual(buildMobileBottomTabs(["study", "ask"]), [
      "map",
      "bible",
      "study",
      "ask",
      "you",
    ]);
    assert.deepEqual(hiddenMobileTabs(["study", "ask"]), ["quran"]);
    assert.deepEqual(hiddenMobileTabs(["study"]), ["quran", "ask"]);
    assert.ok(MOBILE_NAV_PRESETS.length >= 4);
    assert.equal(sameMobileNavTabs(["study", "ask"], ["study", "ask"]), true);
    assert.equal(sameMobileNavTabs(["study", "ask"], ["ask", "study"]), false);
  });

  it("round-trips mobileNavTabs through sanitizeSyncedReadingPrefs", () => {
    const prefs = sanitizeSyncedReadingPrefs({
      translation: "KJV",
      mobileNavTabs: ["study", "ask"],
      updatedAt: 1234,
    });
    assert.ok(prefs);
    assert.deepEqual(prefs.mobileNavTabs, ["study", "ask"]);

    const fallback = sanitizeSyncedReadingPrefs({
      translation: "WEB",
      updatedAt: 1234,
    });
    assert.ok(fallback);
    assert.deepEqual(fallback.mobileNavTabs, ["quran", "ask"]);
  });
});
