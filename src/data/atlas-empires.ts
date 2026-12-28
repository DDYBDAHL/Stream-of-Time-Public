import type { BandId } from "./bands.ts";
import type { AtlasEraId } from "../lib/atlas-viewport.ts";

export interface AtlasEmpire {
  id: string;
  name: string;
  subtitle: string;
  eraIds: readonly Exclude<AtlasEraId, "all">[];
  startYear: number;
  endYear: number;
  band: BandId;
  labelCoord: readonly [number, number];
  minZoom?: number;
  rings: readonly (readonly (readonly [number, number])[])[];
}

/**
 * Simplified historical realm extents ordered largest-first within each era
 * so smaller polities (Israel, Judah, Herodian Judaea) paint crisply on top.
 * Coastlines are clipped against Natural Earth 1:50m land in Canvas2D, so
 * polygons focus on inland frontiers and extend safely into adjacent seas.
 */
export const ATLAS_EMPIRES: readonly AtlasEmpire[] = [
  // === Patriarchs (4004–1600 BC) ===
  {
    id: "egypt-old-middle",
    name: "Egypt",
    subtitle: "Old & Middle Kingdoms · c. 3100–1650 BC",
    eraIds: ["patriarchs"],
    startYear: -3100,
    endYear: -1650,
    band: "egypt",
    labelCoord: [30.5, 26.8],
    rings: [
      [
        [28.6, 32.1],
        [33.8, 31.8],
        [34.3, 29.5],
        [35.8, 25.0],
        [36.4, 21.8],
        [30.5, 21.5],
        [29.4, 24.5],
        [28.7, 28.5],
        [28.6, 32.1],
      ],
    ],
  },
  {
    id: "sumer-babylon",
    name: "Sumer & Old Babylon",
    subtitle: "Early Dynastic & Hammurabi · c. 2900–1595 BC",
    eraIds: ["patriarchs"],
    startYear: -2900,
    endYear: -1595,
    band: "babylon",
    labelCoord: [44.2, 32.4],
    rings: [
      [
        [37.4, 37.3],
        [42.2, 37.6],
        [45.8, 35.6],
        [49.4, 31.8],
        [49.4, 29.3],
        [46.5, 29.5],
        [42.2, 31.6],
        [38.6, 33.8],
        [37.4, 37.3],
      ],
    ],
  },
  {
    id: "canaan-levant",
    name: "Canaan",
    subtitle: "Bronze Age city-states · c. 2200–1550 BC",
    eraIds: ["patriarchs"],
    startYear: -2200,
    endYear: -1550,
    band: "patriarchs",
    labelCoord: [35.45, 32.3],
    minZoom: 3.4,
    rings: [
      [
        [34.0, 31.1],
        [34.8, 33.8],
        [36.4, 34.4],
        [36.6, 32.4],
        [36.0, 30.8],
        [34.4, 30.6],
        [34.0, 31.1],
      ],
    ],
  },

  // === Exodus & Judges (1600–1095 BC) ===
  {
    id: "egypt-new-kingdom",
    name: "New Kingdom Egypt",
    subtitle: "Dynasties XVIII–XX · c. 1550–1070 BC",
    eraIds: ["exodus-judges"],
    startYear: -1550,
    endYear: -1070,
    band: "egypt",
    labelCoord: [30.6, 26.4],
    rings: [
      [
        [27.2, 32.3],
        [33.8, 32.2],
        [35.8, 35.1],
        [37.3, 35.0],
        [37.0, 31.3],
        [35.2, 29.2],
        [36.6, 25.0],
        [37.4, 21.0],
        [35.5, 18.2],
        [30.0, 18.2],
        [29.4, 23.0],
        [28.1, 27.6],
        [27.2, 32.3],
      ],
    ],
  },
  {
    id: "hittite-empire",
    name: "Hittite Empire",
    subtitle: "Anatolia & Northern Syria · c. 1600–1180 BC",
    eraIds: ["exodus-judges"],
    startYear: -1600,
    endYear: -1180,
    band: "later",
    labelCoord: [34.2, 39.2],
    rings: [
      [
        [26.2, 40.3],
        [29.8, 42.2],
        [36.5, 42.2],
        [40.4, 40.4],
        [39.8, 37.2],
        [37.8, 35.3],
        [35.2, 35.5],
        [28.5, 36.2],
        [26.0, 38.0],
        [26.2, 40.3],
      ],
    ],
  },
  {
    id: "middle-assyria",
    name: "Assyria & Mitanni",
    subtitle: "Upper Mesopotamia · c. 1500–1100 BC",
    eraIds: ["exodus-judges"],
    startYear: -1500,
    endYear: -1100,
    band: "assyria",
    labelCoord: [42.0, 36.3],
    rings: [
      [
        [37.8, 37.6],
        [41.4, 38.4],
        [45.6, 37.4],
        [46.0, 34.4],
        [43.4, 33.4],
        [39.6, 34.8],
        [37.6, 35.8],
        [37.8, 37.6],
      ],
    ],
  },

  // === Kingdoms (1095–586 BC) ===
  {
    id: "neo-assyria",
    name: "Neo-Assyrian Empire",
    subtitle: "Height under Tiglath-pileser to Ashurbanipal · c. 911–609 BC",
    eraIds: ["kingdoms"],
    startYear: -911,
    endYear: -609,
    band: "assyria",
    labelCoord: [40.6, 34.8],
    rings: [
      [
        [33.8, 37.9],
        [39.2, 39.2],
        [45.6, 38.8],
        [48.2, 35.6],
        [49.5, 31.2],
        [48.8, 29.5],
        [44.6, 30.8],
        [38.8, 31.4],
        [35.2, 30.0],
        [33.4, 32.0],
        [34.2, 35.2],
        [33.8, 37.9],
      ],
    ],
  },
  {
    id: "late-egypt",
    name: "Egypt",
    subtitle: "Third Intermediate & Late Period · c. 1070–525 BC",
    eraIds: ["kingdoms"],
    startYear: -1070,
    endYear: -525,
    band: "egypt",
    labelCoord: [30.5, 26.2],
    rings: [
      [
        [27.6, 32.2],
        [33.6, 32.0],
        [34.0, 29.5],
        [36.0, 24.8],
        [36.6, 21.8],
        [30.2, 21.6],
        [29.1, 24.5],
        [28.2, 28.4],
        [27.6, 32.2],
      ],
    ],
  },
  {
    id: "kingdom-israel",
    name: "Israel",
    subtitle: "Northern Kingdom · c. 930–722 BC",
    eraIds: ["kingdoms"],
    startYear: -1050,
    endYear: -722,
    band: "israel",
    labelCoord: [35.42, 32.52],
    minZoom: 4.0,
    rings: [
      [
        [34.72, 32.08],
        [35.02, 33.15],
        [35.88, 33.25],
        [36.06, 32.55],
        [35.92, 31.86],
        [35.38, 31.88],
        [34.9, 31.95],
        [34.72, 32.08],
      ],
    ],
  },
  {
    id: "kingdom-judah",
    name: "Judah",
    subtitle: "Southern Kingdom · c. 930–586 BC",
    eraIds: ["kingdoms"],
    startYear: -1050,
    endYear: -586,
    band: "judah",
    labelCoord: [35.15, 31.32],
    minZoom: 4.0,
    rings: [
      [
        [34.38, 31.22],
        [34.68, 31.86],
        [35.46, 31.88],
        [35.56, 31.2],
        [35.32, 30.6],
        [34.62, 30.72],
        [34.38, 31.22],
      ],
    ],
  },

  // === Exile & Persia (605–330 BC) ===
  {
    id: "achaemenid-persia",
    name: "Persian Empire",
    subtitle: "Achaemenid Empire · 550–330 BC",
    eraIds: ["exile-persia"],
    startYear: -550,
    endYear: -330,
    band: "persia",
    labelCoord: [51.6, 32.4],
    rings: [
      [
        [23.2, 42.2],
        [30.0, 42.8],
        [40.6, 42.2],
        [49.2, 42.2],
        [56.0, 43.0],
        [69.5, 42.0],
        [72.2, 35.0],
        [68.4, 24.4],
        [57.2, 24.6],
        [48.2, 29.0],
        [37.2, 29.8],
        [36.0, 22.8],
        [26.8, 22.6],
        [21.6, 30.8],
        [24.0, 35.8],
        [23.2, 42.2],
      ],
    ],
  },
  {
    id: "neo-babylon",
    name: "Neo-Babylonia",
    subtitle: "Nebuchadnezzar II & Exile · 626–539 BC",
    eraIds: ["exile-persia"],
    startYear: -626,
    endYear: -539,
    band: "babylon",
    labelCoord: [43.2, 32.9],
    rings: [
      [
        [33.8, 36.8],
        [37.6, 37.8],
        [43.4, 37.0],
        [47.8, 34.4],
        [49.4, 30.2],
        [47.0, 29.0],
        [40.8, 30.6],
        [35.2, 29.8],
        [33.8, 31.6],
        [34.2, 34.5],
        [33.8, 36.8],
      ],
    ],
  },
  {
    id: "classical-greece",
    name: "Classical Greece",
    subtitle: "Aegean Poleis & Macedonia · c. 500–330 BC",
    eraIds: ["exile-persia"],
    startYear: -500,
    endYear: -330,
    band: "greece",
    labelCoord: [22.2, 39.0],
    rings: [
      [
        [19.4, 41.6],
        [24.8, 41.8],
        [28.6, 39.6],
        [28.6, 35.6],
        [23.2, 34.6],
        [19.4, 36.8],
        [19.4, 41.6],
      ],
    ],
  },

  // === Gospels & Acts (63 BC–AD 100) ===
  {
    id: "roman-empire",
    name: "Roman Empire",
    subtitle: "Mediterranean Pax Romana · 63 BC–AD 395",
    eraIds: ["gospels-acts"],
    startYear: -63,
    endYear: 395,
    band: "rome",
    labelCoord: [18.2, 44.2],
    rings: [
      [
        [-10.4, 43.2],
        [-5.8, 55.2],
        [3.4, 53.0],
        [10.2, 48.2],
        [20.2, 47.6],
        [29.8, 46.2],
        [39.8, 42.8],
        [41.2, 38.6],
        [38.6, 34.8],
        [36.4, 29.8],
        [35.4, 23.0],
        [25.6, 23.0],
        [10.8, 29.2],
        [-6.6, 31.0],
        [-10.4, 36.6],
        [-10.4, 43.2],
      ],
    ],
  },
  {
    id: "parthian-empire",
    name: "Parthian Empire",
    subtitle: "Arsacid Iran & Mesopotamia · 247 BC–AD 224",
    eraIds: ["gospels-acts"],
    startYear: -247,
    endYear: 224,
    band: "persia",
    labelCoord: [52.4, 34.2],
    rings: [
      [
        [38.8, 37.8],
        [46.8, 40.6],
        [56.2, 40.2],
        [63.2, 36.8],
        [62.2, 27.6],
        [56.8, 24.8],
        [48.0, 29.0],
        [41.2, 32.0],
        [38.4, 35.4],
        [38.8, 37.8],
      ],
    ],
  },
  {
    id: "herodian-judaea",
    name: "Judaea & Galilee",
    subtitle: "Herodian Kingdom & Province · 37 BC–AD 70",
    eraIds: ["gospels-acts"],
    startYear: -37,
    endYear: 70,
    band: "judah",
    labelCoord: [35.24, 31.95],
    minZoom: 4.8,
    rings: [
      [
        [34.26, 31.18],
        [34.86, 33.1],
        [35.98, 33.32],
        [36.24, 32.5],
        [35.88, 31.32],
        [35.42, 30.86],
        [34.55, 30.92],
        [34.26, 31.18],
      ],
    ],
  },

  // === Later History (AD 100–1900) ===
  {
    id: "byzantine-empire",
    name: "Byzantine Empire",
    subtitle: "Eastern Roman Empire · AD 330–1453",
    eraIds: ["later"],
    startYear: 330,
    endYear: 1453,
    band: "greece",
    labelCoord: [30.8, 39.2],
    rings: [
      [
        [15.8, 41.6],
        [21.6, 43.2],
        [28.6, 43.4],
        [38.2, 42.4],
        [41.6, 38.6],
        [37.4, 34.4],
        [32.6, 34.6],
        [24.2, 34.2],
        [17.6, 36.2],
        [15.8, 41.6],
      ],
    ],
  },
  {
    id: "islamic-caliphate",
    name: "Islamic Caliphates",
    subtitle: "Umayyad & Abbasid Era · AD 632–1258",
    eraIds: ["later"],
    startYear: 632,
    endYear: 1258,
    band: "persia",
    labelCoord: [44.2, 27.6],
    rings: [
      [
        [-9.8, 40.2],
        [0.4, 41.2],
        [6.2, 37.8],
        [15.4, 34.6],
        [26.2, 32.8],
        [35.2, 35.8],
        [42.2, 38.6],
        [52.4, 39.6],
        [66.0, 41.8],
        [71.5, 34.2],
        [66.5, 23.4],
        [58.8, 20.6],
        [49.0, 14.0],
        [37.5, 19.2],
        [30.5, 21.8],
        [18.2, 26.5],
        [-2.8, 28.0],
        [-10.2, 32.5],
        [-9.8, 40.2],
      ],
    ],
  },
  {
    id: "reformation-europe",
    name: "Christendom & Reformation Europe",
    subtitle: "Latin West & Reformation · AD 800–1700",
    eraIds: ["later"],
    startYear: 800,
    endYear: 1700,
    band: "later",
    labelCoord: [9.2, 48.4],
    rings: [
      [
        [-10.4, 58.6],
        [3.6, 56.2],
        [12.2, 59.2],
        [19.2, 55.2],
        [22.4, 49.0],
        [17.4, 43.2],
        [13.4, 37.4],
        [2.6, 40.8],
        [-6.6, 44.2],
        [-9.8, 51.2],
        [-10.4, 58.6],
      ],
    ],
  },
];

export function atlasEraForYear(year: number): Exclude<AtlasEraId, "all"> {
  if (year <= -1600) return "patriarchs";
  if (year <= -1095) return "exodus-judges";
  if (year <= -586) return "kingdoms";
  if (year <= -330) return "exile-persia";
  if (year <= 100) return "gospels-acts";
  return "later";
}

export function empiresForAtlasContext(
  eraId: AtlasEraId,
  pinnedYear: number | null,
): readonly AtlasEmpire[] {
  if (pinnedYear != null) {
    return ATLAS_EMPIRES.filter(
      (empire) => empire.startYear <= pinnedYear && empire.endYear >= pinnedYear,
    );
  }
  if (eraId === "all") return [];
  return ATLAS_EMPIRES.filter((empire) => empire.eraIds.includes(eraId));
}
