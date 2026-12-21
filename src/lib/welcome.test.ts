import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  WELCOME_DISMISSED_KEY,
  readWelcomeDismissed,
  shouldShowWelcomeOnFirstVisit,
  writeWelcomeDismissed,
} from "./welcome.ts";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

describe("welcome persistence", () => {
  it("shows on first visit when storage has no dismissed flag", () => {
    const storage = createMemoryStorage();
    assert.equal(readWelcomeDismissed(storage), false);
    assert.equal(shouldShowWelcomeOnFirstVisit(storage), true);
  });

  it("persists dismissed flag and clears it when re-enabled", () => {
    const storage = createMemoryStorage();
    writeWelcomeDismissed(true, storage);
    assert.equal(storage.getItem(WELCOME_DISMISSED_KEY), "1");
    assert.equal(readWelcomeDismissed(storage), true);
    assert.equal(shouldShowWelcomeOnFirstVisit(storage), false);

    writeWelcomeDismissed(false, storage);
    assert.equal(storage.getItem(WELCOME_DISMISSED_KEY), null);
    assert.equal(readWelcomeDismissed(storage), false);
    assert.equal(shouldShowWelcomeOnFirstVisit(storage), true);
  });

  it("treats legacy 'true' value as dismissed", () => {
    const storage = createMemoryStorage({ [WELCOME_DISMISSED_KEY]: "true" });
    assert.equal(readWelcomeDismissed(storage), true);
    assert.equal(shouldShowWelcomeOnFirstVisit(storage), false);
  });

  it("fails safely with null or throwing storage", () => {
    assert.equal(readWelcomeDismissed(null), false);
    assert.equal(shouldShowWelcomeOnFirstVisit(null), false);
    assert.doesNotThrow(() => writeWelcomeDismissed(true, null));

    const brokenStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };
    assert.equal(readWelcomeDismissed(brokenStorage), false);
    assert.equal(shouldShowWelcomeOnFirstVisit(brokenStorage), false);
    assert.doesNotThrow(() => writeWelcomeDismissed(true, brokenStorage));
    assert.doesNotThrow(() => writeWelcomeDismissed(false, brokenStorage));
  });
});
