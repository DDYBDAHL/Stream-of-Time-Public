import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  getSystemTheme,
  isThemeMode,
  readStoredTheme,
  resolveTheme,
  type ThemeDocumentLike,
} from "./theme.ts";

describe("theme utilities", () => {
  it("validates theme modes with isThemeMode", () => {
    assert.equal(isThemeMode("light"), true);
    assert.equal(isThemeMode("dark"), true);
    assert.equal(isThemeMode("darker"), true);
    assert.equal(isThemeMode("oled"), false);
    assert.equal(isThemeMode(""), false);
    assert.equal(isThemeMode(null), false);
    assert.equal(isThemeMode(undefined), false);
    assert.equal(isThemeMode(42), false);
  });

  it("reads valid stored theme values and ignores missing, invalid, or throwing storage", () => {
    assert.equal(
      readStoredTheme({
        getItem: (key) => (key === THEME_STORAGE_KEY ? "darker" : null),
      }),
      "darker",
    );
    assert.equal(
      readStoredTheme({
        getItem: () => "dark",
      }),
      "dark",
    );
    assert.equal(
      readStoredTheme({
        getItem: () => "invalid-theme",
      }),
      null,
    );
    assert.equal(
      readStoredTheme({
        getItem: () => null,
      }),
      null,
    );
    assert.equal(
      readStoredTheme({
        getItem: () => {
          throw new Error("SecurityError");
        },
      }),
      null,
    );
    assert.equal(readStoredTheme(null), null);
  });

  it("resolves system theme from matchMedia", () => {
    assert.equal(
      getSystemTheme((query) => ({ matches: query === "(prefers-color-scheme: dark)" })),
      "dark",
    );
    assert.equal(
      getSystemTheme(() => ({ matches: false })),
      "light",
    );
    assert.equal(getSystemTheme(null), "light");
  });

  it("prioritizes stored theme over system preference and falls back when unset", () => {
    const darkSystem = (query: string) => ({ matches: query === "(prefers-color-scheme: dark)" });
    const lightSystem = () => ({ matches: false });

    assert.equal(
      resolveTheme({
        storage: { getItem: () => "light" },
        matchMedia: darkSystem,
      }),
      "light",
    );
    assert.equal(
      resolveTheme({
        storage: { getItem: () => "darker" },
        matchMedia: lightSystem,
      }),
      "darker",
    );
    assert.equal(
      resolveTheme({
        storage: { getItem: () => null },
        matchMedia: darkSystem,
      }),
      "dark",
    );
    assert.equal(
      resolveTheme({
        storage: { getItem: () => "bogus" },
        matchMedia: darkSystem,
      }),
      "dark",
    );
    assert.equal(
      resolveTheme({
        storage: { getItem: () => null },
        matchMedia: lightSystem,
      }),
      "light",
    );
  });

  it("applies dataset.theme and meta theme-color for all three themes", () => {
    const expected: Array<readonly ["light" | "dark" | "darker", string]> = [
      ["light", "#f4ead7"],
      ["dark", "#121417"],
      ["darker", "#000000"],
    ];

    for (const [mode, color] of expected) {
      let metaContent = "";
      const doc: ThemeDocumentLike = {
        documentElement: { dataset: {} },
        querySelector: (selector) =>
          selector === 'meta[name="theme-color"]'
            ? {
                setAttribute: (name, value) => {
                  if (name === "content") metaContent = value;
                },
              }
            : null,
      };
      applyThemeToDocument(mode, doc);
      assert.equal(doc.documentElement.dataset.theme, mode);
      assert.equal(metaContent, THEME_COLORS[mode]);
      assert.equal(metaContent, color);
    }
  });
});
