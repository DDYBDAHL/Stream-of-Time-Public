import { recordById } from "@/data/timeline";
import {
  ancestorsOf,
  childrenOf,
  descendantCount,
  kinMember,
  siblingsOf,
  spousesOf,
  type KinMember,
} from "@/data/kinship";
import { useStream } from "@/lib/store";
import { yearsBetween } from "@/lib/years";

/** A short named line (Cain’s) can be drawn in full. A long one stays one generation deep. */
const FULL_LINE = 16;

export function FamilyTree({ focusId }: { focusId: string }) {
  const selectKin = useStream((state) => state.selectKin);
  const focus = kinMember(focusId);
  if (!focus) return null;

  const ancestors = ancestorsOf(focusId);
  const spouses = spousesOf(focusId);
  const siblings = siblingsOf(focusId);
  const children = childrenOf(focusId);
  const oldest = ancestors[0];
  const fullLine = descendantCount(focusId) > 0 && descendantCount(focusId) <= FULL_LINE;
  const focusRecord = recordById(focusId);
  const showPatriarchsNote = focusRecord?.band === "patriarchs";

  return (
    <section className="mt-4" aria-label="Family tree">
      <h3 className="font-serif text-lg">Family tree</h3>
      {showPatriarchsNote || oldest ? (
        <p className="mt-1 text-xs leading-relaxed text-fg-muted">
          {showPatriarchsNote
            ? "The Patriarchs row is a time lane. These lives overlap for centuries, so the generations cannot stack there. Names with no age stay off that lane."
            : null}
          {oldest
            ? `${showPatriarchsNote ? " " : ""}${ancestors.length} generation${ancestors.length === 1 ? "" : "s"} back to ${oldest.name}.`
            : ""}
        </p>
      ) : null}
      <div className="mt-3">
        {ancestors.map((member, index) => {
          const ancestorSpouses = spousesOf(member.id);
          return (
            <div key={member.id} className="flex items-stretch gap-2">
              <div className="flex w-4 shrink-0 flex-col items-center" aria-hidden="true">
                <span className={`w-px flex-1 ${index === 0 ? "bg-transparent" : "bg-border"}`} />
                <span className="size-2 shrink-0 rounded-full bg-accent" />
                <span className="w-px flex-1 bg-border" />
              </div>
              <div className="min-w-0 py-1">
                <KinNode member={member} onOpen={selectKin} />
                <SpouseLine spouses={ancestorSpouses} onOpen={selectKin} />
              </div>
            </div>
          );
        })}
        <div className="flex items-start gap-2">
          <div className="flex w-4 shrink-0 flex-col items-center" aria-hidden="true">
            <span className={`h-3 w-px ${ancestors.length ? "bg-border" : "bg-transparent"}`} />
            <span className="size-3 shrink-0 rounded-full bg-fg" />
            <span className={`w-px flex-1 ${children.length ? "bg-border" : "bg-transparent"}`} />
          </div>
          <div className="min-w-0 py-1">
            <KinNode member={focus} selected onOpen={selectKin} />
            {spouses.length > 0 ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-soft">
                <span>Spouse</span>
                <SpouseNames spouses={spouses} onOpen={selectKin} />
              </p>
            ) : null}
            {focus.aside ? <p className="mt-1 text-xs leading-relaxed text-fg-muted">{focus.aside}</p> : null}
          </div>
        </div>
        {siblings.length > 0 ? (
          <div className="mt-2 ml-6">
            <p className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
              Also of this household
            </p>
            <ul className="mt-1 space-y-1">
              {siblings.map((member) => (
                <li key={member.id}>
                  <KinNode member={member} onOpen={selectKin} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {children.length > 0 ? (
          <DescendantList parentId={focusId} full={fullLine} depth={0} onOpen={selectKin} />
        ) : null}
      </div>
    </section>
  );
}

function DescendantList({
  parentId,
  full,
  depth,
  onOpen,
}: {
  parentId: string;
  full: boolean;
  depth: number;
  onOpen: (id: string) => void;
}) {
  const children = childrenOf(parentId);
  if (children.length === 0 || depth > 8) return null;
  if (!full && depth > 1) return null;
  const mobileDepth = Math.min(depth, 3);
  const indentClass =
    mobileDepth < 3
      ? "mt-1 ml-2 pl-3"
      : depth <= 4
        ? "mt-1 ml-0 pl-2 desk:ml-2 desk:pl-3"
        : "mt-1 ml-0 pl-2 desk:ml-1 desk:pl-2";
  return (
    <ul className={`space-y-2 border-l border-border ${indentClass}`}>
      {children.map((child) => {
        const mother = child.motherId ? kinMember(child.motherId) : undefined;
        const childSpouses = spousesOf(child.id);
        const motherIsSpouse = mother ? childSpouses.some((spouse) => spouse.id === mother.id) : false;
        return (
          <li key={child.id} className="min-w-0">
            <KinNode member={child} onOpen={onOpen} />
            {mother && mother.id !== parentId && !motherIsSpouse ? (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                <span>Mother</span>
                <KinNode member={mother} inline onOpen={onOpen} />
              </p>
            ) : null}
            <SpouseLine spouses={childSpouses} onOpen={onOpen} />
            <DescendantList parentId={child.id} full={full} depth={depth + 1} onOpen={onOpen} />
          </li>
        );
      })}
    </ul>
  );
}

function SpouseLine({ spouses, onOpen }: { spouses: KinMember[]; onOpen: (id: string) => void }) {
  if (spouses.length === 0) return null;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-fg-muted">
      <span>and</span>
      <SpouseNames spouses={spouses} onOpen={onOpen} />
    </p>
  );
}

function SpouseNames({ spouses, onOpen }: { spouses: KinMember[]; onOpen: (id: string) => void }) {
  return spouses.map((spouse) => (
    <KinNode key={spouse.id} member={spouse} inline onOpen={onOpen} />
  ));
}

function KinNode({
  member,
  selected,
  inline,
  onOpen,
}: {
  member: KinMember;
  selected?: boolean;
  inline?: boolean;
  onOpen: (id: string) => void;
}) {
  const record = recordById(member.id);
  const years =
    record?.type === "person" && record.endYear != null
      ? `${yearsBetween(record.startYear, record.endYear)} years`
      : null;
  const label = years ? `${member.name}, ${years}` : member.name;

  if (inline) {
    return (
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 text-xs font-medium text-accent hover:bg-inset active:bg-inset desk:min-h-8 desk:px-2"
        onClick={() => onOpen(member.id)}
      >
        {member.name}
      </button>
    );
  }

  if (!record) {
    return (
      <button
        type="button"
        aria-current={selected ? "true" : undefined}
        className={`inline-flex min-h-11 max-w-full flex-col justify-center rounded-md border border-dashed px-3 py-2 text-left active:bg-inset/80 desk:min-h-9 ${
          selected ? "border-accent bg-highlight ring-2 ring-accent" : "border-border hover:bg-inset/50"
        }`}
        onClick={() => onOpen(member.id)}
      >
        <span className="font-serif text-sm text-fg">{member.name}</span>
        <span className="mt-1 block text-xs leading-relaxed text-fg-muted">
          {member.uncharted ?? "Named in the text. No lifespan is on this chart."}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      className={`inline-flex min-h-11 max-w-full items-center rounded-md border px-3 py-1 text-left active:bg-subtle/80 desk:min-h-9 ${
        selected ? "border-accent bg-highlight ring-2 ring-accent" : "border-border bg-inset hover:bg-subtle/70"
      }`}
      onClick={() => onOpen(member.id)}
    >
      <span className="font-serif text-sm text-fg">{label}</span>
    </button>
  );
}
