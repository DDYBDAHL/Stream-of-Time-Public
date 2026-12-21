export const BANDS = [
  { id: "patriarchs", label: "Patriarchs", hint: "Adam through Joseph" },
  { id: "israel", label: "Israel", hint: "Exodus to Samaria" },
  { id: "judah", label: "Judah", hint: "Division to AD 70" },
  { id: "egypt", label: "Egypt", hint: "Biblical contact" },
  { id: "assyria", label: "Assyria", hint: "Neo-Assyrian era" },
  { id: "babylon", label: "Babylon", hint: "Babel to Cyrus" },
  { id: "persia", label: "Persia", hint: "Cyrus to Alexander" },
  { id: "greece", label: "Greece", hint: "Olympiad to Rome" },
  { id: "rome", label: "Rome", hint: "753 BC to AD 476" },
  { id: "later", label: "Later world", hint: "After Rome" },
] as const;

export type BandId = (typeof BANDS)[number]["id"];

export const RULER_H = 56;
export const BAND_H = 46;
export const MAP_BODY_H = RULER_H + BANDS.length * BAND_H;
