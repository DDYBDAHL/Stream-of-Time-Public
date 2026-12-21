/**
 * Parent, mother, and spouse links for the family tree.
 * People with `uncharted` are named in the text but have no lifespan bar.
 * Ids that match a timeline record open that record when chosen.
 */
import { quranParallel, type QuranParallel } from "./quran.ts";

export interface KinMember {
  id: string;
  name: string;
  fatherId?: string;
  motherId?: string;
  spouseIds?: string[];
  /** Why this name has no line on the time chart. */
  uncharted?: string;
  /** Extra note shown when this person is the one open in the tree. */
  aside?: string;
  /** Passage links. These names have no year, so the link does not move the chart. */
  refs?: string[];
  quran?: QuranParallel;
}

const RAW_KIN: KinMember[] = [
  { id: "adam", name: "Adam", spouseIds: ["eve-created"] },
  {
    id: "eve-created",
    name: "Eve",
    spouseIds: ["adam"],
    uncharted: "Genesis 2 names her. It gives no lifespan, so she is not a line on the chart.",
  },
  {
    id: "cain",
    name: "Cain",
    fatherId: "adam",
    motherId: "eve-created",
    uncharted:
      "Genesis 4. No age at death is given, so he is not a line on the chart. His wife is not named (Genesis 4:17). The names under him are that chapter, not the Genesis 5 line through Seth.",
    refs: ["Gen.4.1-17"],
  },
  {
    id: "abel",
    name: "Abel",
    fatherId: "adam",
    motherId: "eve-created",
    uncharted:
      "Killed by Cain (Genesis 4:8). Genesis names no child of Abel, so that line ends. No lifespan is given.",
    refs: ["Gen.4.2-8"],
  },
  {
    id: "cain-enoch",
    name: "Enoch",
    fatherId: "cain",
    uncharted:
      "Son of Cain (Genesis 4:17). Cain built a city and named it after him. This is not the Enoch of Genesis 5, Jared’s son, who walked with God. No age is given. His mother is Cain’s wife; the text does not name her.",
    refs: ["Gen.4.17"],
  },
  {
    id: "irad",
    name: "Irad",
    fatherId: "cain-enoch",
    uncharted: "Son of Cain’s Enoch (Genesis 4:18). No age is given.",
    refs: ["Gen.4.18"],
  },
  {
    id: "mehujael",
    name: "Mehujael",
    fatherId: "irad",
    uncharted: "Son of Irad (Genesis 4:18). No age is given.",
    refs: ["Gen.4.18"],
  },
  {
    id: "methushael",
    name: "Methushael",
    fatherId: "mehujael",
    uncharted:
      "Son of Mehujael (Genesis 4:18). WEB spells this Methushael; the KJV spells it Methusael. Not Methuselah. No age is given.",
    refs: ["Gen.4.18"],
  },
  {
    id: "cain-lamech",
    name: "Lamech",
    fatherId: "methushael",
    spouseIds: ["adah", "zillah"],
    uncharted:
      "Son of Methushael (Genesis 4:18–24). Two wives, Adah and Zillah, and the speech in Genesis 4:23–24. This is not Lamech, Noah’s father, in Genesis 5. No age is given.",
    refs: ["Gen.4.19-24"],
  },
  {
    id: "adah",
    name: "Adah",
    spouseIds: ["cain-lamech"],
    uncharted: "One of Lamech’s two wives (Genesis 4:19). Mother of Jabal and Jubal. No lifespan is given.",
    refs: ["Gen.4.19-20"],
  },
  {
    id: "zillah",
    name: "Zillah",
    spouseIds: ["cain-lamech"],
    uncharted: "Lamech’s other wife (Genesis 4:19). Mother of Tubal-cain and Naamah. No lifespan is given.",
    refs: ["Gen.4.19", "Gen.4.22"],
  },
  {
    id: "jabal",
    name: "Jabal",
    fatherId: "cain-lamech",
    motherId: "adah",
    uncharted:
      "Son of Lamech and Adah (Genesis 4:20). Called the father of those who live in tents and keep livestock. No age is given.",
    refs: ["Gen.4.20"],
  },
  {
    id: "jubal",
    name: "Jubal",
    fatherId: "cain-lamech",
    motherId: "adah",
    uncharted:
      "Son of Lamech and Adah, brother of Jabal (Genesis 4:21). Called the father of those who play the harp and pipe. No age is given.",
    refs: ["Gen.4.21"],
  },
  {
    id: "tubal-cain",
    name: "Tubal-cain",
    fatherId: "cain-lamech",
    motherId: "zillah",
    uncharted:
      "Son of Lamech and Zillah (Genesis 4:22). WEB writes Tubal Cain. Called a forger of bronze and iron tools. No age is given.",
    refs: ["Gen.4.22"],
  },
  {
    id: "naamah",
    name: "Naamah",
    fatherId: "cain-lamech",
    motherId: "zillah",
    uncharted: "Daughter of Lamech and Zillah, sister of Tubal-cain (Genesis 4:22). No age is given.",
    refs: ["Gen.4.22"],
  },
  { id: "seth", name: "Seth", fatherId: "adam", motherId: "eve-created" },
  { id: "enosh", name: "Enosh", fatherId: "seth" },
  { id: "kenan", name: "Kenan", fatherId: "enosh" },
  { id: "mahalalel", name: "Mahalalel", fatherId: "kenan" },
  { id: "jared", name: "Jared", fatherId: "mahalalel" },
  { id: "enoch", name: "Enoch", fatherId: "jared", aside: "Genesis 5 is this lifespan. 1, 2, and 3 Enoch are later books that use his name. They are not this line, and they are not in the 66-book reader. Open 1 Enoch from Related on his chart entry." },
  { id: "methuselah", name: "Methuselah", fatherId: "enoch" },
  { id: "lamech", name: "Lamech", fatherId: "methuselah" },
  { id: "noah", name: "Noah", fatherId: "lamech" },
  { id: "shem", name: "Shem", fatherId: "noah" },
  {
    id: "ham",
    name: "Ham",
    fatherId: "noah",
    uncharted: "Named with Shem and Japheth (Genesis 5:32). Genesis gives him no lifespan, so he has no line. His sons are listed in Genesis 10.",
  },
  {
    id: "japheth",
    name: "Japheth",
    fatherId: "noah",
    uncharted: "Named with Shem and Ham (Genesis 5:32). No lifespan is given. His sons are listed in Genesis 10. This chart follows the numbered line, which is Shem’s.",
  },
  { id: "arphaxad", name: "Arphaxad", fatherId: "shem" },
  { id: "shelah", name: "Shelah", fatherId: "arphaxad" },
  { id: "eber", name: "Eber", fatherId: "shelah" },
  { id: "peleg", name: "Peleg", fatherId: "eber" },
  { id: "reu", name: "Reu", fatherId: "peleg" },
  { id: "serug", name: "Serug", fatherId: "reu" },
  { id: "nahor", name: "Nahor", fatherId: "serug" },
  { id: "terah", name: "Terah", fatherId: "nahor" },
  {
    id: "haran",
    name: "Haran",
    fatherId: "terah",
    uncharted: "Terah’s son, and Lot’s father (Genesis 11:26–28). He dies in Ur. No lifespan is given.",
  },
  {
    id: "nahor-brother",
    name: "Nahor",
    fatherId: "terah",
    uncharted: "Abraham’s brother (Genesis 11:26). Not the Nahor who is Terah’s father — that older Nahor has the lifespan line.",
  },
  { id: "abraham", name: "Abraham", fatherId: "terah", spouseIds: ["sarah"] },
  { id: "sarah", name: "Sarah", spouseIds: ["abraham"] },
  {
    id: "hagar",
    name: "Hagar",
    uncharted: "Sarah’s Egyptian servant, mother of Ishmael (Genesis 16). No lifespan is given.",
  },
  { id: "ishmael", name: "Ishmael", fatherId: "abraham", motherId: "hagar" },
  { id: "isaac", name: "Isaac", fatherId: "abraham", motherId: "sarah", spouseIds: ["rebekah"] },
  {
    id: "rebekah",
    name: "Rebekah",
    spouseIds: ["isaac"],
    uncharted: "Isaac’s wife, mother of Esau and Jacob (Genesis 24–25). No lifespan is given.",
  },
  {
    id: "esau",
    name: "Esau",
    fatherId: "isaac",
    motherId: "rebekah",
    uncharted: "Jacob’s older brother (Genesis 25:26). Genesis does not give a lifespan to draw.",
  },
  { id: "jacob", name: "Jacob", fatherId: "isaac", motherId: "rebekah", spouseIds: ["rachel"] },
  {
    id: "rachel",
    name: "Rachel",
    spouseIds: ["jacob"],
    uncharted: "Jacob’s wife, mother of Joseph and Benjamin (Genesis 30 and 35). No lifespan is given.",
  },
  {
    id: "joseph",
    name: "Joseph",
    fatherId: "jacob",
    motherId: "rachel",
    aside: "Joseph is the son whose years Genesis numbers. Jacob’s other sons are listed in Genesis 35 and 49. They are not each given a lifespan on this chart.",
  },
  {
    id: "amram",
    name: "Amram",
    uncharted: "Father of Miriam, Aaron, and Moses (Exodus 6:20). The years between Levi and Moses are not a named generation chart here.",
  },
  {
    id: "jochebed",
    name: "Jochebed",
    uncharted: "Mother of Miriam, Aaron, and Moses (Exodus 6:20). No lifespan is given.",
  },
  { id: "miriam", name: "Miriam", fatherId: "amram", motherId: "jochebed", uncharted: "Named in Exodus 15 and Numbers 20. No lifespan is given." },
  { id: "aaron", name: "Aaron", fatherId: "amram", motherId: "jochebed" },
  { id: "moses", name: "Moses", fatherId: "amram", motherId: "jochebed" },
  {
    id: "elkanah",
    name: "Elkanah",
    spouseIds: ["hannah"],
    uncharted: "Samuel’s father (1 Samuel 1). No lifespan is given.",
  },
  {
    id: "hannah",
    name: "Hannah",
    spouseIds: ["elkanah"],
    uncharted: "Samuel’s mother (1 Samuel 1). No lifespan is given.",
  },
  { id: "samuel", name: "Samuel", fatherId: "elkanah", motherId: "hannah" },
  {
    id: "jesse",
    name: "Jesse",
    uncharted: "David’s father (Ruth 4:17, 1 Samuel 16). No lifespan is given.",
  },
  { id: "david", name: "David", fatherId: "jesse" },
  {
    id: "solomon",
    name: "Solomon",
    fatherId: "david",
    aside: "Bathsheba is his mother (2 Samuel 12:24). She is not given a lifespan here.",
  },
  { id: "rehoboam", name: "Rehoboam", fatherId: "solomon" },
  {
    id: "zechariah-priest",
    name: "Zechariah",
    spouseIds: ["elizabeth"],
    uncharted: "A priest, father of John the Baptist (Luke 1). Not the prophet Zechariah.",
  },
  {
    id: "elizabeth",
    name: "Elizabeth",
    spouseIds: ["zechariah-priest"],
    uncharted: "John’s mother, and a relative of Mary (Luke 1:36). No lifespan is given.",
  },
  { id: "john-baptist", name: "John the Baptist", fatherId: "zechariah-priest", motherId: "elizabeth" },
  {
    id: "mary",
    name: "Mary",
    spouseIds: ["joseph-nazareth"],
    aside: "Jesus’ mother (Luke 1–2). Her marker sits at 5 BC, the birth year on this chart; no lifespan is given.",
  },
  {
    id: "joseph-nazareth",
    name: "Joseph",
    spouseIds: ["mary"],
    uncharted: "Mary’s husband in Matthew 1 and Luke 3. Not the patriarch Joseph, son of Jacob.",
  },
  {
    id: "jesus",
    name: "Jesus",
    motherId: "mary",
    aside: "Matthew 1 and Luke 3 trace a family line through Joseph back to David, Abraham, and Adam. Those generations are not each a lifespan on this chart. This tree shows his parents, not a made-up chain of missing names.",
  },
];

export const KIN: KinMember[] = RAW_KIN.map((member) => {
  const quran = quranParallel(member.id);
  return quran ? { ...member, quran } : member;
});

const byId = new Map(KIN.map((member) => [member.id, member]));

const childLists = new Map<string, KinMember[]>();
for (const member of KIN) {
  for (const parentId of [member.fatherId, member.motherId]) {
    if (!parentId) continue;
    const list = childLists.get(parentId) ?? [];
    if (!list.some((child) => child.id === member.id)) list.push(member);
    childLists.set(parentId, list);
  }
}

export function kinMember(id: string): KinMember | undefined {
  return byId.get(id);
}

export function hasKin(id: string): boolean {
  return byId.has(id);
}

function unique(members: KinMember[]): KinMember[] {
  const seen = new Set<string>();
  return members.filter((member) => {
    if (seen.has(member.id)) return false;
    seen.add(member.id);
    return true;
  });
}

export function spousesOf(id: string): KinMember[] {
  const self = byId.get(id);
  const direct = (self?.spouseIds ?? []).map((spouseId) => byId.get(spouseId)).filter((member) => member != null);
  const inverse = KIN.filter((member) => member.spouseIds?.includes(id));
  return unique([...direct, ...inverse]);
}

export function childrenOf(id: string): KinMember[] {
  return childLists.get(id) ?? [];
}

/** How many descendants are named. Used so a short line can be drawn in full. */
export function descendantCount(id: string): number {
  const seen = new Set<string>();
  const walk = (current: string): number => {
    let count = 0;
    for (const child of childrenOf(current)) {
      if (seen.has(child.id)) continue;
      seen.add(child.id);
      count += 1 + walk(child.id);
    }
    return count;
  };
  return walk(id);
}

export function siblingsOf(id: string): KinMember[] {
  const self = byId.get(id);
  if (!self) return [];
  const parentId = self.fatherId ?? self.motherId;
  if (!parentId) return [];
  return (childLists.get(parentId) ?? []).filter((member) => member.id !== id);
}

/** Oldest ancestor first, walking fathers (or the mother, if no father is named). */
export function ancestorsOf(id: string): KinMember[] {
  const chain: KinMember[] = [];
  const seen = new Set<string>([id]);
  let current = byId.get(id);
  while (current) {
    const nextId = current.fatherId ?? current.motherId;
    if (!nextId || seen.has(nextId)) break;
    const next = byId.get(nextId);
    if (!next) break;
    seen.add(nextId);
    chain.push(next);
    current = next;
  }
  return chain.reverse();
}

/** Charted people in the immediate household: parents, spouses, siblings, children. */
export function nearbyKinIds(id: string): string[] {
  const self = byId.get(id);
  if (!self) return [];
  const ids = new Set<string>();
  if (self.fatherId) ids.add(self.fatherId);
  if (self.motherId) ids.add(self.motherId);
  for (const spouse of spousesOf(id)) ids.add(spouse.id);
  for (const sibling of siblingsOf(id)) ids.add(sibling.id);
  for (const child of childrenOf(id)) ids.add(child.id);
  ids.delete(id);
  return [...ids];
}

export type KinRelationStep = "father" | "mother" | "child" | "spouse";

export interface KinPathNode {
  member: KinMember;
  relationFromPrev: KinRelationStep | null;
}

export interface KinshipPath {
  steps: KinPathNode[];
  degrees: number;
  summary: string;
}

function summarizeKinPath(steps: KinPathNode[]): string {
  const degrees = steps.length - 1;
  if (degrees <= 0) return "";
  const first = steps[0].member;
  const last = steps[steps.length - 1].member;
  if (degrees === 1) {
    const rel = steps[1].relationFromPrev;
    if (rel === "spouse") return "Spouses";
    if (rel === "father") return "Father and child";
    if (rel === "mother") return "Mother and child";
    if (last.fatherId === first.id) return "Father and child";
    if (last.motherId === first.id) return "Mother and child";
    return "Parent and child";
  }

  const relations = steps.slice(1).map((step) => step.relationFromPrev);
  const allAscend = relations.every((rel) => rel === "father" || rel === "mother");
  const allDescend = relations.every((rel) => rel === "child");
  if (allAscend || allDescend) {
    const chain =
      steps.length <= 3
        ? steps.map((step) => step.member.name).join(" → ")
        : `${first.name} → … → ${last.name}`;
    return `${degrees} generations apart (${chain})`;
  }

  return `Connected in ${degrees} steps (${steps.map((step) => step.member.name).join(" → ")})`;
}

export function findKinshipPath(fromId: string, toId: string): KinshipPath | null {
  if (!fromId || !toId || fromId === toId) return null;
  const start = byId.get(fromId);
  const goal = byId.get(toId);
  if (!start || !goal) return null;

  const visited = new Set<string>([fromId]);
  const parent = new Map<string, { prevId: string; relation: KinRelationStep }>();
  const queue: string[] = [fromId];

  let found = false;
  for (let head = 0; head < queue.length && !found; head++) {
    const currentId = queue[head];
    const current = byId.get(currentId);
    if (!current) continue;

    const neighbors: { id: string; relation: KinRelationStep }[] = [];
    if (current.fatherId) neighbors.push({ id: current.fatherId, relation: "father" });
    if (current.motherId) neighbors.push({ id: current.motherId, relation: "mother" });
    for (const child of childrenOf(currentId)) {
      neighbors.push({ id: child.id, relation: "child" });
    }
    for (const spouse of spousesOf(currentId)) {
      neighbors.push({ id: spouse.id, relation: "spouse" });
    }

    for (const next of neighbors) {
      if (visited.has(next.id) || !byId.has(next.id)) continue;
      visited.add(next.id);
      parent.set(next.id, { prevId: currentId, relation: next.relation });
      if (next.id === toId) {
        found = true;
        break;
      }
      queue.push(next.id);
    }
  }

  if (!found) return null;

  const reversed: KinPathNode[] = [];
  let cursor: string | undefined = toId;
  while (cursor) {
    const member = byId.get(cursor);
    if (!member) break;
    const edge = parent.get(cursor);
    reversed.push({ member, relationFromPrev: edge ? edge.relation : null });
    cursor = edge?.prevId;
  }
  const steps = reversed.reverse();
  const degrees = steps.length - 1;
  return {
    steps,
    degrees,
    summary: summarizeKinPath(steps),
  };
}
