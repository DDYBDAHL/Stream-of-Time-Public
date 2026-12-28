import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ASK_WINDOW_STORAGE_KEY,
  DEFAULT_ASK_WINDOW_PREFS,
  clampDockWidth,
  clampFloatRect,
  readAskWindowPrefs,
  useAskWindow,
  writeAskWindowPrefs,
} from "./ask-window.ts";

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key) {
      return data.get(key) ?? null;
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    removeItem(key) {
      data.delete(key);
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
  };
}

describe("ask-window geometry and persistence", () => {
  it("defaults to dock-right so Bible and chart content are never overlapped", () => {
    assert.equal(DEFAULT_ASK_WINDOW_PREFS.placement, "dock-right");
    assert.equal(DEFAULT_ASK_WINDOW_PREFS.dockWidth, 400);
  });

  it("clamps dockWidth to [320, min(640, 50% viewport)]", () => {
    assert.equal(clampDockWidth(200, 1280), 320);
    assert.equal(clampDockWidth(480, 1280), 480);
    assert.equal(clampDockWidth(900, 1280), 640);
    assert.equal(clampDockWidth(500, 900), 450);
  });

  it("places initial floating window near the right edge and clamps inside viewport", () => {
    const initial = clampFloatRect(
      { x: null, y: null, width: 440, height: 580 },
      { width: 1280, height: 800, topBarHeight: 68 },
    );
    assert.equal(initial.x, 1280 - 440 - 16);
    assert.equal(initial.y, 76);
    assert.equal(initial.width, 440);
    assert.equal(initial.height, 580);

    const clamped = clampFloatRect(
      { x: 2000, y: -40, width: 900, height: 1200 },
      { width: 1000, height: 700 },
    );
    assert.equal(clamped.width, 760);
    assert.equal(clamped.height, 676);
    assert.equal(clamped.x, 1000 - 760 - 8);
    assert.equal(clamped.y, 8);
  });

  it("handles tiny viewports safely without throwing or inverting bounds", () => {
    const tiny = clampFloatRect(
      { x: 100, y: 100, width: 500, height: 500 },
      { width: 320, height: 340 },
    );
    assert.ok(tiny.width <= 304);
    assert.ok(tiny.height <= 316);
    assert.ok(tiny.x >= 8);
    assert.ok(tiny.y >= 8);
  });

  it("persists and restores preferences while resisting malformed JSON", () => {
    const storage = createMemoryStorage();
    assert.deepEqual(readAskWindowPrefs(storage), DEFAULT_ASK_WINDOW_PREFS);

    const custom = {
      placement: "float" as const,
      dockWidth: 480,
      floatX: 120,
      floatY: 96,
      floatWidth: 500,
      floatHeight: 620,
    };
    writeAskWindowPrefs(custom, storage);
    assert.deepEqual(readAskWindowPrefs(storage), custom);

    storage.setItem(ASK_WINDOW_STORAGE_KEY, "{not valid json");
    assert.deepEqual(readAskWindowPrefs(storage), DEFAULT_ASK_WINDOW_PREFS);
  });

  it("handles ephemeral prompt handoff without polluting persisted prefs", () => {
    useAskWindow.setState({ open: false, pendingPrompt: null, pendingPromptNonce: 0 });
    useAskWindow.getState().requestAskPrompt("   ");
    assert.equal(useAskWindow.getState().open, false);
    assert.equal(useAskWindow.getState().pendingPrompt, null);

    useAskWindow.getState().requestAskPrompt("  Summarize Jerusalem  ");
    assert.equal(useAskWindow.getState().open, true);
    assert.equal(useAskWindow.getState().pendingPrompt, "Summarize Jerusalem");
    assert.equal(useAskWindow.getState().pendingPromptNonce, 1);

    useAskWindow.getState().consumePendingPrompt();
    assert.equal(useAskWindow.getState().pendingPrompt, null);
    assert.equal(useAskWindow.getState().open, true);
  });
});
