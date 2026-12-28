export type TableAlignment = "left" | "center" | "right";

export type MarkdownBlock =
  | { kind: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; headers: string[]; alignments: TableAlignment[]; rows: string[][] }
  | { kind: "code"; lang: string; content: string }
  | { kind: "blockquote"; text: string }
  | { kind: "hr" };

const FENCE_RE = /^```([\w+-]*)\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const HR_RE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const BULLET_RE = /^[-*+]\s+(.+)$/;
const ORDERED_RE = /^\d+[.)]\s+(.+)$/;
const SEPARATOR_CELL_RE = /^:?-{1,}:?$/;

/** Returns true if `line` contains at least one unescaped pipe outside inline code spans. */
function hasUnescapedPipe(line: string): boolean {
  let inCode = false;
  let tickCount = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\\" && !inCode && i + 1 < line.length) {
      i += 1;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (i + run < line.length && line[i + run] === "`") run += 1;
      if (!inCode) {
        inCode = true;
        tickCount = run;
      } else if (run === tickCount) {
        inCode = false;
        tickCount = 0;
      }
      i += run - 1;
      continue;
    }
    if (ch === "|" && !inCode) return true;
  }
  return false;
}

/**
 * Splits a GFM table row into trimmed cell strings while respecting escaped pipes (`\|`)
 * and pipes inside backtick inline code spans (`` `a | b` ``).
 */
export function splitTableRow(rawLine: string): string[] {
  const line = rawLine.trim();
  const cells: string[] = [];
  let current = "";
  let inCode = false;
  let tickCount = 0;

  // Strip a single unescaped leading pipe.
  let start = 0;
  if (line.startsWith("|")) start = 1;

  // Strip a single unescaped trailing pipe.
  let end = line.length;
  if (end > start && line[end - 1] === "|") {
    let backslashes = 0;
    for (let k = end - 2; k >= start && line[k] === "\\"; k -= 1) {
      backslashes += 1;
    }
    if (backslashes % 2 === 0) end -= 1;
  }

  for (let i = start; i < end; i += 1) {
    const ch = line[i];
    if (ch === "\\" && !inCode && i + 1 < end && line[i + 1] === "|") {
      current += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (i + run < end && line[i + run] === "`") run += 1;
      current += "`".repeat(run);
      if (!inCode) {
        inCode = true;
        tickCount = run;
      } else if (run === tickCount) {
        inCode = false;
        tickCount = 0;
      }
      i += run - 1;
      continue;
    }
    if (ch === "|" && !inCode) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function parseSeparatorRow(rawLine: string): TableAlignment[] | null {
  if (!hasUnescapedPipe(rawLine)) {
    // Also allow single-column separators like `| --- |`? Those already have unescaped pipes.
    return null;
  }
  const cells = splitTableRow(rawLine);
  if (cells.length === 0) return null;
  const alignments: TableAlignment[] = [];
  for (const cell of cells) {
    const trimmed = cell.replace(/\s+/g, "");
    if (!SEPARATOR_CELL_RE.test(trimmed)) return null;
    const left = trimmed.startsWith(":");
    const right = trimmed.endsWith(":");
    if (left && right) alignments.push("center");
    else if (right) alignments.push("right");
    else alignments.push("left");
  }
  return alignments;
}

function isNonTableBlockStart(line: string): boolean {
  return (
    FENCE_RE.test(line) ||
    HEADING_RE.test(line) ||
    HR_RE.test(line) ||
    BLOCKQUOTE_RE.test(line)
  );
}

export function parseAskMarkdown(markdown: string): MarkdownBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: MarkdownBlock[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let quoteLines: string[] = [];

  const flushPara = () => {
    const body = para.join(" ").trim();
    para = [];
    if (body) blocks.push({ kind: "paragraph", text: body });
  };

  const flushList = () => {
    if (!list) return;
    blocks.push({ kind: "list", ordered: list.ordered, items: list.items });
    list = null;
  };

  const flushQuote = () => {
    if (quoteLines.length === 0) return;
    const body = quoteLines.join("\n").trim();
    quoteLines = [];
    if (body) blocks.push({ kind: "blockquote", text: body });
  };

  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i] ?? "";
    const line = raw.trim();

    if (!line) {
      flushAll();
      continue;
    }

    // Fenced code blocks (handles unclosed fences gracefully while streaming).
    const fence = FENCE_RE.exec(line);
    if (fence) {
      flushAll();
      const lang = fence[1] ?? "";
      const codeLines: string[] = [];
      let j = i + 1;
      while (j < lines.length) {
        const nextRaw = lines[j] ?? "";
        if (/^```\s*$/.test(nextRaw.trim())) {
          break;
        }
        codeLines.push(nextRaw);
        j += 1;
      }
      blocks.push({ kind: "code", lang, content: codeLines.join("\n") });
      i = j;
      continue;
    }

    // GFM tables: header row + separator row (+ 0 or more body rows).
    if (i + 1 < lines.length && hasUnescapedPipe(line)) {
      const nextLine = (lines[i + 1] ?? "").trim();
      const sepAlignments = nextLine ? parseSeparatorRow(nextLine) : null;
      if (sepAlignments) {
        const rawHeaders = splitTableRow(line);
        if (rawHeaders.length === sepAlignments.length) {
          flushAll();
          const rows: string[][] = [];
          let colCount = rawHeaders.length;
          let j = i + 2;
          while (j < lines.length) {
            const rowTrimmed = (lines[j] ?? "").trim();
            if (!rowTrimmed || isNonTableBlockStart(rowTrimmed) || !hasUnescapedPipe(rowTrimmed)) {
              break;
            }
            const cells = splitTableRow(rowTrimmed);
            if (cells.length > colCount) colCount = cells.length;
            rows.push(cells);
            j += 1;
          }

          const headers = [...rawHeaders];
          while (headers.length < colCount) headers.push("");
          const alignments = [...sepAlignments];
          while (alignments.length < colCount) alignments.push("left");
          const normalizedRows = rows.map((row) => {
            const copy = [...row];
            while (copy.length < colCount) copy.push("");
            return copy;
          });

          blocks.push({ kind: "table", headers, alignments, rows: normalizedRows });
          i = j - 1;
          continue;
        }
      }
    }

    // Headings (h1–h6).
    const heading = HEADING_RE.exec(line);
    if (heading) {
      flushAll();
      const level = Math.min(Math.max(heading[1].length, 1), 6) as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ kind: "heading", level, text: heading[2] ?? "" });
      continue;
    }

    // Horizontal rule.
    if (HR_RE.test(line)) {
      flushAll();
      blocks.push({ kind: "hr" });
      continue;
    }

    // Blockquotes.
    const quote = BLOCKQUOTE_RE.exec(line);
    if (quote) {
      flushPara();
      flushList();
      quoteLines.push(quote[1] ?? "");
      continue;
    }
    flushQuote();

    // Unordered list (avoid misclassifying `**bold**` lines as bullet items).
    const bullet = BULLET_RE.exec(line);
    if (bullet && !line.startsWith("**")) {
      flushPara();
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1] ?? "");
      continue;
    }

    // Ordered list.
    const ordered = ORDERED_RE.exec(line);
    if (ordered) {
      flushPara();
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[1] ?? "");
      continue;
    }

    flushList();
    para.push(line);
  }

  flushAll();
  return blocks;
}

function escapeMarkdownTableCell(cell: string): string {
  return cell.replace(/\r?\n/g, "<br>").replace(/\|/g, "\\|").trim();
}

function alignmentSeparator(align: TableAlignment): string {
  if (align === "center") return ":---:";
  if (align === "right") return "---:";
  return ":---";
}

/** Serializes a parsed table back to clean GFM Markdown for copying. */
export function formatTableAsMarkdown(
  headers: readonly string[],
  alignments: readonly TableAlignment[],
  rows: readonly (readonly string[])[],
): string {
  const colCount = headers.length;
  const headerLine = `| ${headers.map(escapeMarkdownTableCell).join(" | ")} |`;
  const sepLine = `| ${Array.from({ length: colCount }, (_, i) => alignmentSeparator(alignments[i] ?? "left")).join(" | ")} |`;
  const bodyLines = rows.map(
    (row) =>
      `| ${Array.from({ length: colCount }, (_, i) => escapeMarkdownTableCell(row[i] ?? "")).join(" | ")} |`,
  );
  return [headerLine, sepLine, ...bodyLines].join("\n");
}

function escapeCsvCell(cell: string): string {
  const normalized = cell.replace(/<br\s*\/?>/gi, " ").replace(/\r?\n/g, " ").trim();
  if (/[",\r\n]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

/** Serializes a parsed table to RFC 4180 CSV with `<br>` breaks flattened to spaces. */
export function formatTableAsCsv(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  const colCount = headers.length;
  const headerLine = headers.map(escapeCsvCell).join(",");
  const bodyLines = rows.map((row) =>
    Array.from({ length: colCount }, (_, i) => escapeCsvCell(row[i] ?? "")).join(","),
  );
  return [headerLine, ...bodyLines].join("\n");
}
