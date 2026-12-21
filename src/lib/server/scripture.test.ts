import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { DatabaseSync } from "node:sqlite";
import { saveAdminAccessSettings } from "./access-config.ts";
import { AuthError, SESSION_COOKIE_NAME, createSession, registerUser } from "./auth.ts";
import { createDb } from "./db.ts";
import {
  authorizeScriptureRequest,
  resolveScriptureFilePath,
  serveScriptureResponse,
} from "./scripture.ts";

let db: DatabaseSync;
const origRequireLogin = process.env.REQUIRE_LOGIN;
const origRequireApproval = process.env.REQUIRE_APPROVAL;
const origAllowRegistration = process.env.ALLOW_REGISTRATION;

beforeEach(() => {
  db = createDb(":memory:");
  delete process.env.REQUIRE_LOGIN;
  delete process.env.REQUIRE_APPROVAL;
  delete process.env.ALLOW_REGISTRATION;
});

afterEach(() => {
  db.close();
  if (origRequireLogin !== undefined) process.env.REQUIRE_LOGIN = origRequireLogin;
  else delete process.env.REQUIRE_LOGIN;
  if (origRequireApproval !== undefined) process.env.REQUIRE_APPROVAL = origRequireApproval;
  else delete process.env.REQUIRE_APPROVAL;
  if (origAllowRegistration !== undefined) process.env.ALLOW_REGISTRATION = origAllowRegistration;
  else delete process.env.ALLOW_REGISTRATION;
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

  it("rejects removed translations, unknown collections, unknown IDs, and path traversal attempts", async () => {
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
        () => resolveScriptureFilePath(col, id),
        (err: unknown) => err instanceof AuthError && err.status === 404,
      );
      await assert.rejects(
        () => serveScriptureResponse(new Request("https://bible.example.com/api/scripture/x/y"), col, id),
        (err: unknown) => err instanceof AuthError && err.status === 404,
      );
    }
  });
});
