import type { DatabaseSync } from "node:sqlite";

export interface ActivityLogInput {
  userId?: string | null;
  username?: string | null;
  action: string;
  detail?: string | null;
  meta?: Record<string, unknown> | null;
  throttleMs?: number;
}

const MAX_ACTIVITY_ROWS = 2000;
const TRIM_CHECK_THRESHOLD = 2500;

export function logActivity(db: DatabaseSync, entry: ActivityLogInput): void {
  const action = typeof entry.action === "string" ? entry.action.trim().slice(0, 64) : "";
  if (!action) return;

  const now = Date.now();
  const userId = entry.userId?.trim() || null;
  const username = entry.username?.trim().slice(0, 64) || null;
  const detail = entry.detail ? String(entry.detail).trim().slice(0, 500) : null;
  const metaJson =
    entry.meta && typeof entry.meta === "object" ? JSON.stringify(entry.meta).slice(0, 4000) : null;

  if (entry.throttleMs && entry.throttleMs > 0 && userId) {
    const cutoff = now - entry.throttleMs;
    const recent = db
      .prepare(
        "SELECT 1 FROM activity_logs WHERE user_id = ? AND action = ? AND created_at >= ? LIMIT 1",
      )
      .get(userId, action, cutoff);
    if (recent) return;
  }

  db.prepare(
    `INSERT INTO activity_logs (user_id, username, action, detail, meta_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(userId, username, action, detail, metaJson, now);

  const countRow = db.prepare("SELECT COUNT(*) AS count FROM activity_logs").get() as
    | { count: number }
    | undefined;
  if ((countRow?.count ?? 0) > TRIM_CHECK_THRESHOLD) {
    db.prepare(
      `DELETE FROM activity_logs
       WHERE id NOT IN (SELECT id FROM activity_logs ORDER BY id DESC LIMIT ?)`,
    ).run(MAX_ACTIVITY_ROWS);
  }
}
