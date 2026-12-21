export type Testament = "OT" | "NT";

export interface BookMeta {
  id: string;
  name: string;
  abbr: string;
  testament: Testament;
  chapters: number;
  aliases: string[];
}

export const BOOKS: BookMeta[] = [
  { id: "gen", name: "Genesis", abbr: "Gen", testament: "OT", chapters: 50, aliases: ["genesis", "ge", "gn"] },
  { id: "exod", name: "Exodus", abbr: "Exod", testament: "OT", chapters: 40, aliases: ["exodus", "exo", "ex"] },
  { id: "lev", name: "Leviticus", abbr: "Lev", testament: "OT", chapters: 27, aliases: ["leviticus", "le", "lv"] },
  { id: "num", name: "Numbers", abbr: "Num", testament: "OT", chapters: 36, aliases: ["numbers", "nu", "nm"] },
  { id: "deut", name: "Deuteronomy", abbr: "Deut", testament: "OT", chapters: 34, aliases: ["deuteronomy", "dt", "de"] },
  { id: "josh", name: "Joshua", abbr: "Josh", testament: "OT", chapters: 24, aliases: ["joshua", "jos"] },
  { id: "judg", name: "Judges", abbr: "Judg", testament: "OT", chapters: 21, aliases: ["judges", "jdg", "jg"] },
  { id: "ruth", name: "Ruth", abbr: "Ruth", testament: "OT", chapters: 4, aliases: ["ru"] },
  { id: "1sam", name: "1 Samuel", abbr: "1 Sam", testament: "OT", chapters: 31, aliases: ["1samuel", "1sa", "1sm"] },
  { id: "2sam", name: "2 Samuel", abbr: "2 Sam", testament: "OT", chapters: 24, aliases: ["2samuel", "2sa", "2sm"] },
  { id: "1kgs", name: "1 Kings", abbr: "1 Kgs", testament: "OT", chapters: 22, aliases: ["1kings", "1ki", "1kg"] },
  { id: "2kgs", name: "2 Kings", abbr: "2 Kgs", testament: "OT", chapters: 25, aliases: ["2kings", "2ki", "2kg"] },
  { id: "1chr", name: "1 Chronicles", abbr: "1 Chr", testament: "OT", chapters: 29, aliases: ["1chronicles", "1ch"] },
  { id: "2chr", name: "2 Chronicles", abbr: "2 Chr", testament: "OT", chapters: 36, aliases: ["2chronicles", "2ch"] },
  { id: "ezra", name: "Ezra", abbr: "Ezra", testament: "OT", chapters: 10, aliases: ["ezr"] },
  { id: "neh", name: "Nehemiah", abbr: "Neh", testament: "OT", chapters: 13, aliases: ["nehemiah", "ne"] },
  { id: "esth", name: "Esther", abbr: "Esth", testament: "OT", chapters: 10, aliases: ["esther", "es"] },
  { id: "job", name: "Job", abbr: "Job", testament: "OT", chapters: 42, aliases: ["jb"] },
  { id: "ps", name: "Psalms", abbr: "Ps", testament: "OT", chapters: 150, aliases: ["psalm", "psalms", "psa"] },
  { id: "prov", name: "Proverbs", abbr: "Prov", testament: "OT", chapters: 31, aliases: ["proverbs", "pr", "prv"] },
  { id: "eccl", name: "Ecclesiastes", abbr: "Eccl", testament: "OT", chapters: 12, aliases: ["ecclesiastes", "ec", "qohelet"] },
  { id: "song", name: "Song of Solomon", abbr: "Song", testament: "OT", chapters: 8, aliases: ["songofsolomon", "songofsongs", "canticles", "so", "sos"] },
  { id: "isa", name: "Isaiah", abbr: "Isa", testament: "OT", chapters: 66, aliases: ["isaiah", "is"] },
  { id: "jer", name: "Jeremiah", abbr: "Jer", testament: "OT", chapters: 52, aliases: ["jeremiah", "je"] },
  { id: "lam", name: "Lamentations", abbr: "Lam", testament: "OT", chapters: 5, aliases: ["lamentations", "la"] },
  { id: "ezek", name: "Ezekiel", abbr: "Ezek", testament: "OT", chapters: 48, aliases: ["ezekiel", "eze"] },
  { id: "dan", name: "Daniel", abbr: "Dan", testament: "OT", chapters: 12, aliases: ["daniel", "da"] },
  { id: "hos", name: "Hosea", abbr: "Hos", testament: "OT", chapters: 14, aliases: ["hosea", "ho"] },
  { id: "joel", name: "Joel", abbr: "Joel", testament: "OT", chapters: 3, aliases: ["joe"] },
  { id: "amos", name: "Amos", abbr: "Amos", testament: "OT", chapters: 9, aliases: ["am"] },
  { id: "obad", name: "Obadiah", abbr: "Obad", testament: "OT", chapters: 1, aliases: ["obadiah", "ob"] },
  { id: "jonah", name: "Jonah", abbr: "Jonah", testament: "OT", chapters: 4, aliases: ["jnh"] },
  { id: "mic", name: "Micah", abbr: "Mic", testament: "OT", chapters: 7, aliases: ["micah"] },
  { id: "nah", name: "Nahum", abbr: "Nah", testament: "OT", chapters: 3, aliases: ["nahum"] },
  { id: "hab", name: "Habakkuk", abbr: "Hab", testament: "OT", chapters: 3, aliases: ["habakkuk"] },
  { id: "zeph", name: "Zephaniah", abbr: "Zeph", testament: "OT", chapters: 3, aliases: ["zephaniah", "zep"] },
  { id: "hag", name: "Haggai", abbr: "Hag", testament: "OT", chapters: 2, aliases: ["haggai"] },
  { id: "zech", name: "Zechariah", abbr: "Zech", testament: "OT", chapters: 14, aliases: ["zechariah", "zec"] },
  { id: "mal", name: "Malachi", abbr: "Mal", testament: "OT", chapters: 4, aliases: ["malachi"] },
  { id: "matt", name: "Matthew", abbr: "Matt", testament: "NT", chapters: 28, aliases: ["matthew", "mt"] },
  { id: "mark", name: "Mark", abbr: "Mark", testament: "NT", chapters: 16, aliases: ["mr", "mk"] },
  { id: "luke", name: "Luke", abbr: "Luke", testament: "NT", chapters: 24, aliases: ["lk", "lu"] },
  { id: "john", name: "John", abbr: "John", testament: "NT", chapters: 21, aliases: ["jn", "joh"] },
  { id: "acts", name: "Acts", abbr: "Acts", testament: "NT", chapters: 28, aliases: ["ac"] },
  { id: "rom", name: "Romans", abbr: "Rom", testament: "NT", chapters: 16, aliases: ["romans", "ro"] },
  { id: "1cor", name: "1 Corinthians", abbr: "1 Cor", testament: "NT", chapters: 16, aliases: ["1corinthians", "1co"] },
  { id: "2cor", name: "2 Corinthians", abbr: "2 Cor", testament: "NT", chapters: 13, aliases: ["2corinthians", "2co"] },
  { id: "gal", name: "Galatians", abbr: "Gal", testament: "NT", chapters: 6, aliases: ["galatians"] },
  { id: "eph", name: "Ephesians", abbr: "Eph", testament: "NT", chapters: 6, aliases: ["ephesians"] },
  { id: "phil", name: "Philippians", abbr: "Phil", testament: "NT", chapters: 4, aliases: ["philippians", "php"] },
  { id: "col", name: "Colossians", abbr: "Col", testament: "NT", chapters: 4, aliases: ["colossians"] },
  { id: "1thess", name: "1 Thessalonians", abbr: "1 Thess", testament: "NT", chapters: 5, aliases: ["1thessalonians", "1th"] },
  { id: "2thess", name: "2 Thessalonians", abbr: "2 Thess", testament: "NT", chapters: 3, aliases: ["2thessalonians", "2th"] },
  { id: "1tim", name: "1 Timothy", abbr: "1 Tim", testament: "NT", chapters: 6, aliases: ["1timothy", "1ti"] },
  { id: "2tim", name: "2 Timothy", abbr: "2 Tim", testament: "NT", chapters: 4, aliases: ["2timothy", "2ti"] },
  { id: "titus", name: "Titus", abbr: "Titus", testament: "NT", chapters: 3, aliases: ["tit"] },
  { id: "phlm", name: "Philemon", abbr: "Phlm", testament: "NT", chapters: 1, aliases: ["philemon", "phm"] },
  { id: "heb", name: "Hebrews", abbr: "Heb", testament: "NT", chapters: 13, aliases: ["hebrews"] },
  { id: "jas", name: "James", abbr: "Jas", testament: "NT", chapters: 5, aliases: ["james", "jm"] },
  { id: "1pet", name: "1 Peter", abbr: "1 Pet", testament: "NT", chapters: 5, aliases: ["1peter", "1pe"] },
  { id: "2pet", name: "2 Peter", abbr: "2 Pet", testament: "NT", chapters: 3, aliases: ["2peter", "2pe"] },
  { id: "1john", name: "1 John", abbr: "1 John", testament: "NT", chapters: 5, aliases: ["1jn"] },
  { id: "2john", name: "2 John", abbr: "2 John", testament: "NT", chapters: 1, aliases: ["2jn"] },
  { id: "3john", name: "3 John", abbr: "3 John", testament: "NT", chapters: 1, aliases: ["3jn"] },
  { id: "jude", name: "Jude", abbr: "Jude", testament: "NT", chapters: 1, aliases: ["jud"] },
  { id: "rev", name: "Revelation", abbr: "Rev", testament: "NT", chapters: 22, aliases: ["revelation", "revelations", "apoc"] },
];

const index = new Map<string, number>();
BOOKS.forEach((book, i) => {
  index.set(book.id, i);
  index.set(book.abbr.toLowerCase().replace(/\s+/g, ""), i);
  index.set(book.name.toLowerCase().replace(/\s+/g, ""), i);
  for (const alias of book.aliases) index.set(alias, i);
});

export function bookIndexFromKey(key: string): number | null {
  const found = index.get(key.toLowerCase().replace(/\s+/g, ""));
  return found == null ? null : found;
}
