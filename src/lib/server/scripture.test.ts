import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { saveAdminAccessSettings } from "./access-config.ts";
import {
  AuthError,
  SESSION_COOKIE_NAME,
  createSession,
  getAuthServerConfig,
  registerUser,
} from "./auth.ts";
import { createDb } from "./db.ts";
import {
  authorizeScriptureRequest,
  clearScriptureScanCache,
  deleteAdminCustomScripture,
  getAdminScripturesView,
  getPublicScriptureCatalog,
  resolveScriptureFilePath,
  resolveScriptureRoot,
  saveAdminCustomScripture,
  serveScriptureResponse,
  updateAdminCustomScripture,
} from "./scripture.ts";

let db: DatabaseSync;
let tempCustomDir: string;
const origRequireLogin = process.env.REQUIRE_LOGIN;
const origRequireApproval = process.env.REQUIRE_APPROVAL;
const origAllowRegistration = process.env.ALLOW_REGISTRATION;
const origCustomScriptureDir = process.env.CUSTOM_SCRIPTURE_DIR;

beforeEach(() => {
  db = createDb(":memory:");
  tempCustomDir = mkdtempSync(join(tmpdir(), "sot-scripture-test-"));
  process.env.CUSTOM_SCRIPTURE_DIR = tempCustomDir;
  clearScriptureScanCache();
  delete process.env.REQUIRE_LOGIN;
  delete process.env.REQUIRE_APPROVAL;
  delete process.env.ALLOW_REGISTRATION;
});

afterEach(() => {
  db.close();
  clearScriptureScanCache();
  rmSync(tempCustomDir, { recursive: true, force: true });
  if (origRequireLogin !== undefined) process.env.REQUIRE_LOGIN = origRequireLogin;
  else delete process.env.REQUIRE_LOGIN;
  if (origRequireApproval !== undefined) process.env.REQUIRE_APPROVAL = origRequireApproval;
  else delete process.env.REQUIRE_APPROVAL;
  if (origAllowRegistration !== undefined) process.env.ALLOW_REGISTRATION = origAllowRegistration;
  else delete process.env.ALLOW_REGISTRATION;
  if (origCustomScriptureDir !== undefined) process.env.CUSTOM_SCRIPTURE_DIR = origCustomScriptureDir;
  else delete process.env.CUSTOM_SCRIPTURE_DIR;
});

describe("scripture gating & delivery", () => {
  it("enforces login by default, allows cookie/Bearer auth, blocks cross-site cookies, and respects requireLogin=false", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const { token } = createSession(db, admin.id);

    assert.throws(
      () => authorizeScriptureRequest(db, new Request("https://bible.example.com/api/scripture/bibles/web")),
      (err: unknown) => err instanceof AuthError && err.status === 401,
    );

    const cookieUser = authorizeScriptureRequest(
      db,
      new Request("https://bible.example.com/api/scripture/bibles/web", {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
          "sec-fetch-site": "same-origin",
        },
      }),
    );
    assert.equal(cookieUser?.id, admin.id);

    const bearerUser = authorizeScriptureRequest(
      db,
      new Request("https://bible.example.com/api/scripture/bibles/web", {
        headers: {
          authorization: `Bearer ${token}`,
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    assert.equal(bearerUser?.id, admin.id);

    assert.throws(
      () =>
        authorizeScriptureRequest(
          db,
          new Request("https://bible.example.com/api/scripture/bibles/web", {
            headers: {
              cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
              "sec-fetch-site": "cross-site",
            },
          }),
        ),
      (err: unknown) => err instanceof AuthError && err.status === 403 && err.code === "CSRF_BLOCKED",
    );

    saveAdminAccessSettings(db, admin, {
      requireLogin: false,
      requireApproval: true,
      allowRegistration: true,
    });
    const anonUser = authorizeScriptureRequest(
      db,
      new Request("https://bible.example.com/api/scripture/bibles/web"),
    );
    assert.equal(anonUser, null);
  });

  it("serves allowlisted Bible and Quran datasets with security headers and ETag 304 caching", async () => {
    const webReq = new Request("https://bible.example.com/api/scripture/bibles/web");
    const webRes = await serveScriptureResponse(webReq, "bibles", "web");
    assert.equal(webRes.status, 200);
    assert.equal(webRes.headers.get("cache-control"), "private, no-cache");
    assert.equal(webRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(webRes.headers.get("vary"), "Cookie, Authorization, Origin");
    const etag = webRes.headers.get("etag");
    assert.ok(etag);
    const webJson = (await webRes.json()) as { id: string };
    assert.equal(webJson.id, "WEB");

    const bsbRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/bibles/bsb"),
      "bibles",
      "bsb",
    );
    assert.equal(bsbRes.status, 200);
    const bsbJson = (await bsbRes.json()) as { id: string };
    assert.equal(bsbJson.id, "BSB");

    const notModifiedRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/bibles/web", {
        headers: { "if-none-match": etag },
      }),
      "bibles",
      "web",
    );
    assert.equal(notModifiedRes.status, 304);
    assert.equal(await notModifiedRes.text(), "");

    const itaniRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/quran/itani"),
      "quran",
      "itani",
    );
    assert.equal(itaniRes.status, 200);
    const itaniJson = (await itaniRes.json()) as { id: string };
    assert.equal(itaniJson.id, "ITANI");

    const pickthallRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/quran/pickthall"),
      "quran",
      "pickthall",
    );
    assert.equal(pickthallRes.status, 200);
    const pickthallJson = (await pickthallRes.json()) as { id: string };
    assert.equal(pickthallJson.id, "PICKTHALL");

    const arabicRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/quran/arabic"),
      "quran",
      "arabic",
    );
    assert.equal(arabicRes.status, 200);
    const arabicJson = (await arabicRes.json()) as { id: string };
    assert.equal(arabicJson.id, "ARABIC");
  });

  it("rejects missing custom translations, unknown collections, unknown IDs, and path traversal attempts", async () => {
    for (const [col, id] of [
      ["other", "web"],
      ["bibles", "niv"],
      ["bibles", "esv"],
      ["bibles", "nlt"],
      ["quran", "sahih"],
      ["quran", "clear"],
      ["bibles", "../package"],
      ["bibles", "..%2f..%2fetc/passwd"],
      ["quran", "../bibles/web"],
    ] as const) {
      assert.throws(
        () => resolveScriptureFilePath(col, id, resolveScriptureRoot(), tempCustomDir),
        (err: unknown) => err instanceof AuthError && err.status === 404,
      );
      await assert.rejects(
        () =>
          serveScriptureResponse(new Request("https://bible.example.com/api/scripture/x/y"), col, id, {
            customRootDir: tempCustomDir,
          }),
        (err: unknown) => err instanceof AuthError && err.status === 404,
      );
    }
  });
});

describe("custom server scriptures (drop-in folder & admin CRUD)", () => {
  it("auto-discovers drop-in Bible and Quran files (case-insensitive), skips built-ins, serves ETag 304, and reports invalid files", async () => {
    const bundledRoot = resolveScriptureRoot();
    const biblesDir = join(tempCustomDir, "bibles");
    const quranDir = join(tempCustomDir, "quran");
    mkdirSync(biblesDir, { recursive: true });
    mkdirSync(quranDir, { recursive: true });

    // Copy built-ins alongside custom files to ensure built-ins are skipped cleanly
    copyFileSync(join(bundledRoot, "bibles", "asv.json"), join(biblesDir, "asv.json"));
    copyFileSync(join(bundledRoot, "bibles", "kjv.json"), join(biblesDir, "kjv.json"));
    copyFileSync(join(bundledRoot, "quran", "arabic.json"), join(quranDir, "arabic.json"));

    const bsbRaw = JSON.parse(readFileSync(join(bundledRoot, "bibles", "bsb.json"), "utf8")) as {
      id: string;
      books: (string | null)[][][];
    };
    const itaniRaw = JSON.parse(readFileSync(join(bundledRoot, "quran", "itani.json"), "utf8")) as {
      id: string;
      surahs: string[][];
    };

    // Canonical drop-in
    writeFileSync(join(biblesDir, "esv.json"), JSON.stringify({ id: "ESV", books: bsbRaw.books }));
    // Uppercase filename + alternate 66-book object array format
    writeFileSync(
      join(biblesDir, "NLT.json"),
      JSON.stringify(bsbRaw.books.map((chapters) => ({ chapters }))),
    );
    // Quran drop-ins
    writeFileSync(join(quranDir, "clear.json"), JSON.stringify({ id: "CLEAR", surahs: itaniRaw.surahs }));
    writeFileSync(join(quranDir, "sahih.json"), JSON.stringify({ id: "SAHIH", surahs: itaniRaw.surahs }));
    // Invalid drop-in file
    writeFileSync(join(biblesDir, "broken.json"), "{not-valid-json");

    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const view = getAdminScripturesView(db, { customRootDir: tempCustomDir, refresh: true });

    assert.deepEqual(
      view.bibles.map((b) => b.id),
      ["BSB", "WEB", "ASV", "KJV", "ESV", "NLT"],
    );
    assert.deepEqual(
      view.quran.map((q) => q.id),
      ["ITANI", "PICKTHALL", "SAHIH", "CLEAR"],
    );
    assert.equal(view.invalidFiles.length, 1);
    assert.equal(view.invalidFiles[0].filename, "broken.json");
    assert.equal(view.bibles.find((b) => b.id === "ESV")?.origin, "folder");
    assert.equal(view.quran.find((q) => q.id === "CLEAR")?.shortLabel, "Clear");

    // Serve canonical ESV + ETag 304
    const esvRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/bibles/esv"),
      "bibles",
      "esv",
      { customRootDir: tempCustomDir },
    );
    assert.equal(esvRes.status, 200);
    const esvEtag = esvRes.headers.get("etag");
    assert.ok(esvEtag);
    assert.equal(((await esvRes.json()) as { id: string }).id, "ESV");
    const esv304 = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/bibles/esv", {
        headers: { "if-none-match": esvEtag },
      }),
      "bibles",
      "esv",
      { customRootDir: tempCustomDir },
    );
    assert.equal(esv304.status, 304);

    // Serve uppercase alternate-format NLT.json normalized to canonical schema
    const nltRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/bibles/nlt"),
      "bibles",
      "nlt",
      { customRootDir: tempCustomDir },
    );
    assert.equal(nltRes.status, 200);
    const nltJson = (await nltRes.json()) as { id: string; books: unknown[] };
    assert.equal(nltJson.id, "NLT");
    assert.equal(nltJson.books.length, 66);

    // Serve Quran drop-ins
    const sahihRes = await serveScriptureResponse(
      new Request("https://bible.example.com/api/scripture/quran/sahih"),
      "quran",
      "sahih",
      { customRootDir: tempCustomDir },
    );
    assert.equal(sahihRes.status, 200);
    assert.equal(((await sahihRes.json()) as { id: string }).id, "SAHIH");

    // Broken file returns 404
    await assert.rejects(
      () =>
        serveScriptureResponse(
          new Request("https://bible.example.com/api/scripture/bibles/broken"),
          "bibles",
          "broken",
          { customRootDir: tempCustomDir },
        ),
      (err: unknown) => err instanceof AuthError && err.status === 404,
    );

    // Edit metadata on drop-in uppercase NLT.json
    const updatedNlt = updateAdminCustomScripture(
      db,
      admin,
      { collection: "bibles", id: "NLT", label: "NLT (2015)", note: "My NLT copy" },
      { customRootDir: tempCustomDir },
    );
    assert.equal(updatedNlt.label, "NLT (2015)");
    assert.equal(updatedNlt.origin, "folder");

    // Delete drop-in uppercase NLT.json
    deleteAdminCustomScripture(db, admin, "bibles", "NLT", { customRootDir: tempCustomDir });
    assert.equal(existsSync(join(biblesDir, "NLT.json")), false);
  });

  it("supports admin upload, overwrite conflict checks, metadata edit, deletion, and auth gating on catalog", async () => {
    const admin = await registerUser(db, { username: "admin", password: "berean-study-2026" });
    const bundledRoot = resolveScriptureRoot();
    const bsbRaw = JSON.parse(readFileSync(join(bundledRoot, "bibles", "bsb.json"), "utf8")) as {
      id: string;
      books: (string | null)[][][];
    };

    // Built-in IDs cannot be overwritten, edited, or deleted
    assert.throws(
      () =>
        saveAdminCustomScripture(
          db,
          admin,
          { collection: "bibles", id: "WEB", data: { id: "WEB", books: bsbRaw.books } },
          { customRootDir: tempCustomDir },
        ),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );
    assert.throws(
      () =>
        updateAdminCustomScripture(
          db,
          admin,
          { collection: "bibles", id: "WEB", label: "Hack" },
          { customRootDir: tempCustomDir },
        ),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );
    assert.throws(
      () => deleteAdminCustomScripture(db, admin, "bibles", "WEB", { customRootDir: tempCustomDir }),
      (err: unknown) => err instanceof AuthError && err.status === 400,
    );

    // Upload custom ESV
    const saved = saveAdminCustomScripture(
      db,
      admin,
      {
        collection: "bibles",
        id: "ESV",
        label: "ESV Custom",
        note: "Personal copy",
        data: { id: "ESV", books: bsbRaw.books },
      },
      { customRootDir: tempCustomDir },
    );
    assert.equal(saved.id, "ESV");
    assert.equal(saved.origin, "upload");
    assert.equal(existsSync(join(tempCustomDir, "bibles", "esv.json")), true);

    // Duplicate upload without overwrite throws 409
    assert.throws(
      () =>
        saveAdminCustomScripture(
          db,
          admin,
          { collection: "bibles", id: "ESV", data: { id: "ESV", books: bsbRaw.books } },
          { customRootDir: tempCustomDir },
        ),
      (err: unknown) => err instanceof AuthError && err.status === 409,
    );

    // Overwrite succeeds
    const replaced = saveAdminCustomScripture(
      db,
      admin,
      {
        collection: "bibles",
        id: "ESV",
        label: "ESV Updated",
        overwrite: true,
        data: { id: "ESV", books: bsbRaw.books },
      },
      { customRootDir: tempCustomDir },
    );
    assert.equal(replaced.label, "ESV Updated");

    // Auth config hides custom translations when requireLogin=true and unauthenticated
    const anonConfig = getAuthServerConfig(db, { authenticated: false });
    assert.equal(anonConfig.scriptures?.bibles.some((b) => b.id === "ESV"), false);
    const authedConfig = getAuthServerConfig(db, { authenticated: true });
    assert.equal(authedConfig.scriptures?.bibles.some((b) => b.id === "ESV"), true);

    // Public catalog when requireLogin=false exposes custom ESV
    saveAdminAccessSettings(db, admin, {
      requireLogin: false,
      requireApproval: true,
      allowRegistration: true,
    });
    const publicConfig = getAuthServerConfig(db, { authenticated: false });
    assert.equal(publicConfig.scriptures?.bibles.some((b) => b.id === "ESV"), true);

    // Update metadata
    const edited = updateAdminCustomScripture(
      db,
      admin,
      { collection: "bibles", id: "ESV", label: "ESV 2016", note: "Updated note" },
      { customRootDir: tempCustomDir },
    );
    assert.equal(edited.label, "ESV 2016");
    assert.equal(edited.note, "Updated note");

    // Delete
    deleteAdminCustomScripture(db, admin, "bibles", "ESV", { customRootDir: tempCustomDir });
    const afterCatalog = getPublicScriptureCatalog(db, { customRootDir: tempCustomDir });
    assert.equal(afterCatalog.bibles.some((b) => b.id === "ESV"), false);

    // Activity logs recorded add, update, delete
    const actions = db
      .prepare("SELECT action FROM activity_logs WHERE action LIKE 'admin_scripture_%'")
      .all() as { action: string }[];
    assert.ok(actions.some((a) => a.action === "admin_scripture_add"));
    assert.ok(actions.some((a) => a.action === "admin_scripture_update"));
    assert.ok(actions.some((a) => a.action === "admin_scripture_delete"));
  });
});
