export interface AtlasLake {
  id: string;
  name: string;
  minZoom: number;
  /** Closed polygon ring as [lon, lat] tuples. */
  points: readonly (readonly [number, number])[];
}

export interface AtlasRiver {
  id: string;
  name: string;
  tier: "major" | "regional" | "levant";
  minZoom: number;
  points: readonly (readonly [number, number])[];
}

export interface AtlasLabel {
  id: string;
  text: string;
  kind: "sea" | "region" | "subregion";
  lon: number;
  lat: number;
  minZoom: number;
  maxZoom: number;
  /** Optional clockwise rotation in degrees (for narrow seas / mountain corridors). */
  angle?: number;
}

export interface AtlasRoad {
  id: string;
  name: string;
  subtitle: string;
  tier: "major" | "regional";
  minZoom: number;
  points: readonly (readonly [number, number])[];
  labelCoord: readonly [number, number];
  labelAngle?: number;
}

export interface AtlasMountain {
  id: string;
  name: string;
  elevationM?: number;
  kind: "peak" | "range";
  lon: number;
  lat: number;
  minZoom: number;
  angle?: number;
}

export interface AtlasTerrainRegion {
  id: string;
  name: string;
  kind: "desert" | "highland";
  minZoom: number;
  maxZoom: number;
  points: readonly (readonly [number, number])[];
  labelCoord: readonly [number, number];
  labelAngle?: number;
}

/**
 * Bundled inland seas and sacred lakes absent from or coarse in Natural Earth 1:50m land.
 * Sea of Galilee and Dead Sea give the Jordan Rift Valley crisp cartographic identity.
 */
export const ATLAS_LAKES: readonly AtlasLake[] = [
  {
    id: "sea-of-galilee",
    name: "Sea of Galilee",
    minZoom: 4.5,
    points: [
      [35.565, 32.89],
      [35.61, 32.88],
      [35.645, 32.845],
      [35.64, 32.79],
      [35.615, 32.725],
      [35.575, 32.705],
      [35.545, 32.735],
      [35.525, 32.795],
      [35.525, 32.845],
      [35.545, 32.88],
    ],
  },
  {
    id: "dead-sea",
    name: "Dead Sea",
    minZoom: 3.8,
    points: [
      [35.50, 31.765],
      [35.56, 31.755],
      [35.575, 31.66],
      [35.56, 31.50],
      [35.55, 31.34],
      [35.48, 31.26],
      [35.51, 31.15],
      [35.46, 31.04],
      [35.38, 31.04],
      [35.36, 31.18],
      [35.37, 31.30],
      [35.39, 31.42],
      [35.40, 31.55],
      [35.44, 31.69],
    ],
  },
  {
    id: "lake-van",
    name: "Lake Van",
    minZoom: 3.4,
    points: [
      [42.26, 38.48],
      [42.45, 38.66],
      [42.85, 38.86],
      [43.25, 38.94],
      [43.42, 38.82],
      [43.36, 38.52],
      [43.05, 38.41],
      [42.68, 38.38],
      [42.36, 38.40],
    ],
  },
  {
    id: "lake-urmia",
    name: "Lake Urmia",
    minZoom: 3.4,
    points: [
      [45.10, 38.18],
      [45.45, 38.22],
      [45.65, 37.95],
      [45.78, 37.65],
      [45.82, 37.30],
      [45.55, 37.12],
      [45.28, 37.24],
      [45.12, 37.55],
      [45.06, 37.88],
    ],
  },
  {
    id: "lake-tuz",
    name: "Lake Tuz",
    minZoom: 4.4,
    points: [
      [33.24, 39.10],
      [33.50, 39.04],
      [33.66, 38.74],
      [33.48, 38.52],
      [33.22, 38.64],
      [33.16, 38.92],
    ],
  },
];

/** Historical and biblical river courses (simplified natural splines in [lon, lat]). */
export const ATLAS_RIVERS: readonly AtlasRiver[] = [
  // === Core Biblical Near East ===
  {
    id: "nile",
    name: "Nile",
    tier: "major",
    minZoom: 1.4,
    points: [
      [32.55, 15.60],
      [33.40, 16.95],
      [33.90, 18.00],
      [32.65, 19.15],
      [30.55, 18.55],
      [30.45, 19.55],
      [31.25, 21.85],
      [32.89, 24.09],
      [32.64, 25.69],
      [32.75, 26.15],
      [31.80, 26.55],
      [31.20, 27.18],
      [30.75, 28.10],
      [31.18, 29.05],
      [31.25, 30.05],
      [31.10, 30.45],
      [30.75, 30.92],
      [30.42, 31.42],
    ],
  },
  {
    id: "nile-damietta",
    name: "Nile (Damietta)",
    tier: "regional",
    minZoom: 3.2,
    points: [
      [31.10, 30.45],
      [31.26, 30.78],
      [31.50, 31.12],
      [31.82, 31.48],
    ],
  },
  {
    id: "jordan",
    name: "Jordan",
    tier: "regional",
    minZoom: 4.0,
    points: [
      [35.65, 33.24],
      [35.62, 33.05],
      [35.60, 32.88],
      [35.57, 32.71],
      [35.56, 32.55],
      [35.57, 32.35],
      [35.56, 32.15],
      [35.54, 31.95],
      [35.54, 31.76],
    ],
  },
  {
    id: "euphrates",
    name: "Euphrates",
    tier: "major",
    minZoom: 1.4,
    points: [
      [40.90, 39.75],
      [39.45, 39.45],
      [38.75, 38.75],
      [38.30, 37.95],
      [38.01, 36.83],
      [38.25, 36.10],
      [39.00, 35.93],
      [40.14, 35.33],
      [40.95, 34.45],
      [41.95, 34.42],
      [42.85, 33.62],
      [43.80, 33.35],
      [44.42, 32.54],
      [44.95, 32.05],
      [45.55, 31.42],
      [46.10, 30.96],
      [47.15, 30.85],
      [47.45, 31.02],
      [48.55, 29.95],
    ],
  },
  {
    id: "tigris",
    name: "Tigris",
    tier: "major",
    minZoom: 1.4,
    points: [
      [39.85, 38.25],
      [40.24, 37.91],
      [41.35, 37.72],
      [42.36, 37.30],
      [43.15, 36.36],
      [43.25, 35.46],
      [43.65, 34.62],
      [44.36, 33.32],
      [44.60, 33.09],
      [45.35, 32.55],
      [46.30, 32.15],
      [47.15, 31.82],
      [47.45, 31.02],
    ],
  },
  {
    id: "orontes",
    name: "Orontes",
    tier: "regional",
    minZoom: 3.6,
    points: [
      [36.35, 34.05],
      [36.52, 34.56],
      [36.72, 34.74],
      [36.75, 35.14],
      [36.38, 35.68],
      [36.22, 36.18],
      [35.96, 36.04],
    ],
  },
  {
    id: "halys",
    name: "Halys",
    tier: "regional",
    minZoom: 3.6,
    points: [
      [37.95, 39.85],
      [36.95, 39.68],
      [35.50, 39.00],
      [34.30, 38.90],
      [33.75, 39.75],
      [34.75, 40.95],
      [35.95, 41.72],
    ],
  },
  // === Levant Tributaries (zoom >= 5.5) ===
  {
    id: "kishon",
    name: "Kishon",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [35.34, 32.52],
      [35.22, 32.64],
      [35.10, 32.73],
      [35.03, 32.81],
    ],
  },
  {
    id: "yarmouk",
    name: "Yarmouk",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [36.15, 32.76],
      [35.85, 32.71],
      [35.68, 32.67],
      [35.56, 32.63],
    ],
  },
  {
    id: "jabbok",
    name: "Jabbok",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [35.95, 31.98],
      [35.88, 32.16],
      [35.72, 32.19],
      [35.56, 32.10],
    ],
  },
  {
    id: "arnon",
    name: "Arnon",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [36.02, 31.34],
      [35.78, 31.43],
      [35.56, 31.46],
    ],
  },
  {
    id: "litani",
    name: "Litani",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [36.12, 33.98],
      [35.92, 33.74],
      [35.70, 33.48],
      [35.55, 33.34],
      [35.24, 33.34],
    ],
  },
  {
    id: "brook-of-egypt",
    name: "Brook of Egypt",
    tier: "levant",
    minZoom: 5.5,
    points: [
      [34.35, 30.18],
      [34.25, 30.48],
      [34.04, 30.78],
      [33.82, 31.14],
    ],
  },
  // === Mediterranean & Global Context ===
  {
    id: "tiber",
    name: "Tiber",
    tier: "regional",
    minZoom: 4.2,
    points: [
      [12.08, 43.78],
      [12.35, 43.15],
      [12.40, 42.45],
      [12.48, 41.90],
      [12.24, 41.74],
    ],
  },
  {
    id: "po",
    name: "Po",
    tier: "regional",
    minZoom: 3.6,
    points: [
      [7.68, 45.07],
      [8.95, 45.05],
      [10.02, 45.12],
      [11.35, 44.88],
      [12.38, 44.96],
    ],
  },
  {
    id: "danube",
    name: "Danube",
    tier: "major",
    minZoom: 1.8,
    points: [
      [8.50, 48.05],
      [11.58, 48.85],
      [14.28, 48.30],
      [16.37, 48.20],
      [19.04, 47.50],
      [20.46, 44.82],
      [22.65, 44.62],
      [25.95, 43.88],
      [27.95, 45.25],
      [29.65, 45.20],
    ],
  },
  {
    id: "rhine",
    name: "Rhine",
    tier: "regional",
    minZoom: 2.8,
    points: [
      [9.45, 46.85],
      [7.59, 47.56],
      [7.75, 48.58],
      [8.27, 49.99],
      [6.96, 50.94],
      [6.02, 51.85],
      [4.28, 51.96],
    ],
  },
  {
    id: "seine",
    name: "Seine",
    tier: "regional",
    minZoom: 3.4,
    points: [
      [4.72, 47.49],
      [3.50, 48.38],
      [2.35, 48.86],
      [1.09, 49.44],
      [0.11, 49.49],
    ],
  },
  {
    id: "thames",
    name: "Thames",
    tier: "regional",
    minZoom: 4.0,
    points: [
      [-1.92, 51.69],
      [-1.25, 51.75],
      [-0.72, 51.52],
      [-0.12, 51.51],
      [0.75, 51.48],
    ],
  },
  {
    id: "indus",
    name: "Indus",
    tier: "major",
    minZoom: 1.6,
    points: [
      [78.55, 34.15],
      [75.15, 35.42],
      [72.65, 34.15],
      [71.15, 31.85],
      [70.45, 29.45],
      [68.85, 27.32],
      [68.35, 25.38],
      [67.50, 24.05],
    ],
  },
  {
    id: "ganges",
    name: "Ganges",
    tier: "major",
    minZoom: 1.6,
    points: [
      [78.16, 30.08],
      [79.90, 27.95],
      [81.85, 25.43],
      [83.00, 25.32],
      [85.14, 25.60],
      [87.95, 24.85],
      [89.45, 23.15],
      [90.55, 22.15],
    ],
  },
  {
    id: "yellow-river",
    name: "Yellow River",
    tier: "major",
    minZoom: 1.6,
    points: [
      [101.20, 35.25],
      [103.85, 36.06],
      [106.25, 38.48],
      [108.95, 40.65],
      [111.15, 39.25],
      [110.35, 34.62],
      [113.65, 34.82],
      [116.55, 36.22],
      [119.05, 37.75],
    ],
  },
  {
    id: "yangtze",
    name: "Yangtze",
    tier: "major",
    minZoom: 1.6,
    points: [
      [99.45, 28.45],
      [102.65, 26.85],
      [106.55, 29.56],
      [111.28, 30.69],
      [114.30, 30.58],
      [117.05, 30.52],
      [118.78, 32.06],
      [121.65, 31.38],
    ],
  },
  {
    id: "niger",
    name: "Niger",
    tier: "major",
    minZoom: 1.6,
    points: [
      [-9.50, 10.65],
      [-7.98, 12.64],
      [-5.65, 14.35],
      [-3.01, 16.77],
      [-0.05, 16.25],
      [2.11, 13.51],
      [4.55, 10.55],
      [6.65, 7.80],
      [6.05, 4.75],
    ],
  },
  {
    id: "mississippi",
    name: "Mississippi",
    tier: "major",
    minZoom: 1.6,
    points: [
      [-94.90, 47.20],
      [-93.26, 44.97],
      [-91.15, 42.15],
      [-90.20, 38.62],
      [-89.18, 37.00],
      [-90.05, 35.15],
      [-91.15, 32.35],
      [-90.07, 29.95],
      [-89.20, 29.02],
    ],
  },
];

/** Tiered serif cartographic labels rendered smoothly with zoom-based fade. */
export const ATLAS_LABELS: readonly AtlasLabel[] = [
  // === Seas & Oceans ===
  { id: "sea-med", text: "MEDITERRANEAN SEA", kind: "sea", lon: 18.8, lat: 35.2, minZoom: 1.5, maxZoom: 6.2 },
  { id: "sea-great", text: "GREAT SEA", kind: "sea", lon: 33.4, lat: 32.6, minZoom: 5.4, maxZoom: 11 },
  { id: "sea-red", text: "RED SEA", kind: "sea", lon: 38.6, lat: 20.6, minZoom: 1.8, maxZoom: 7.4, angle: 56 },
  { id: "sea-persian", text: "PERSIAN GULF", kind: "sea", lon: 51.4, lat: 27.1, minZoom: 2.2, maxZoom: 7.5, angle: 32 },
  { id: "sea-black", text: "BLACK SEA", kind: "sea", lon: 34.4, lat: 43.3, minZoom: 2.4, maxZoom: 7.2 },
  { id: "sea-aegean", text: "AEGEAN SEA", kind: "sea", lon: 25.0, lat: 38.3, minZoom: 4.0, maxZoom: 8.5, angle: 12 },
  { id: "sea-adriatic", text: "ADRIATIC SEA", kind: "sea", lon: 15.8, lat: 43.4, minZoom: 3.4, maxZoom: 8.0, angle: 44 },
  { id: "sea-caspian", text: "CASPIAN SEA", kind: "sea", lon: 50.6, lat: 41.8, minZoom: 2.2, maxZoom: 7.0, angle: 72 },
  { id: "sea-arabian", text: "ARABIAN SEA", kind: "sea", lon: 64.0, lat: 15.8, minZoom: 1.4, maxZoom: 5.2 },
  { id: "sea-atlantic", text: "ATLANTIC OCEAN", kind: "sea", lon: -32.0, lat: 29.5, minZoom: 1.4, maxZoom: 4.2 },
  { id: "sea-indian", text: "INDIAN OCEAN", kind: "sea", lon: 74.0, lat: 4.0, minZoom: 1.4, maxZoom: 4.0 },
  { id: "sea-galilee", text: "Sea of Galilee", kind: "sea", lon: 35.94, lat: 32.82, minZoom: 7.2, maxZoom: 11 },
  { id: "sea-dead", text: "Dead Sea", kind: "sea", lon: 35.90, lat: 31.42, minZoom: 6.4, maxZoom: 11 },

  // === Macro Regions ===
  { id: "reg-egypt", text: "EGYPT", kind: "region", lon: 29.7, lat: 26.9, minZoom: 2.0, maxZoom: 6.4 },
  { id: "reg-mesopotamia", text: "MESOPOTAMIA", kind: "region", lon: 43.2, lat: 34.4, minZoom: 2.8, maxZoom: 6.2 },
  { id: "reg-anatolia", text: "ANATOLIA", kind: "region", lon: 33.4, lat: 39.2, minZoom: 2.4, maxZoom: 5.5 },
  { id: "reg-persia", text: "PERSIA", kind: "region", lon: 54.0, lat: 32.5, minZoom: 2.0, maxZoom: 5.8 },
  { id: "reg-arabia", text: "ARABIA", kind: "region", lon: 45.2, lat: 23.6, minZoom: 1.8, maxZoom: 5.6 },
  { id: "reg-greece", text: "GREECE", kind: "region", lon: 22.1, lat: 39.0, minZoom: 2.8, maxZoom: 6.5 },
  { id: "reg-italia", text: "ITALIA", kind: "region", lon: 12.8, lat: 42.9, minZoom: 2.5, maxZoom: 6.0 },
  { id: "reg-europe", text: "EUROPE", kind: "region", lon: 13.0, lat: 50.8, minZoom: 1.4, maxZoom: 3.6 },
  { id: "reg-north-africa", text: "NORTH AFRICA", kind: "region", lon: 11.0, lat: 26.0, minZoom: 1.4, maxZoom: 3.6 },
  { id: "reg-west-africa", text: "WEST AFRICA", kind: "region", lon: -4.0, lat: 15.0, minZoom: 1.4, maxZoom: 3.8 },
  { id: "reg-india", text: "INDIA", kind: "region", lon: 78.5, lat: 22.0, minZoom: 1.4, maxZoom: 4.5 },
  { id: "reg-china", text: "CHINA", kind: "region", lon: 109.0, lat: 34.5, minZoom: 1.4, maxZoom: 4.5 },
  { id: "reg-mesoamerica", text: "MESOAMERICA", kind: "region", lon: -96.0, lat: 20.5, minZoom: 1.4, maxZoom: 4.0 },
  { id: "reg-north-america", text: "NORTH AMERICA", kind: "region", lon: -98.0, lat: 40.5, minZoom: 1.4, maxZoom: 3.6 },

  // === Regional Realms ===
  { id: "sub-canaan", text: "CANAAN", kind: "subregion", lon: 35.15, lat: 31.85, minZoom: 3.8, maxZoom: 6.1 },
  { id: "sub-assyria", text: "ASSYRIA", kind: "subregion", lon: 43.25, lat: 36.25, minZoom: 3.6, maxZoom: 7.4 },
  { id: "sub-babylonia", text: "BABYLONIA", kind: "subregion", lon: 45.0, lat: 32.0, minZoom: 3.6, maxZoom: 7.4 },
  { id: "sub-aram", text: "ARAM · SYRIA", kind: "subregion", lon: 37.3, lat: 34.7, minZoom: 3.8, maxZoom: 7.2 },
  { id: "sub-elam", text: "ELAM", kind: "subregion", lon: 48.8, lat: 31.8, minZoom: 3.8, maxZoom: 7.2 },
  { id: "sub-media", text: "MEDIA", kind: "subregion", lon: 48.5, lat: 35.5, minZoom: 3.8, maxZoom: 7.2 },
  { id: "sub-asia-minor", text: "ASIA MINOR", kind: "subregion", lon: 31.2, lat: 38.8, minZoom: 4.2, maxZoom: 7.2 },
  { id: "sub-macedonia", text: "MACEDONIA", kind: "subregion", lon: 22.3, lat: 41.1, minZoom: 4.0, maxZoom: 7.5 },
  { id: "sub-sinai", text: "SINAI", kind: "subregion", lon: 33.85, lat: 29.45, minZoom: 4.0, maxZoom: 7.6 },
  { id: "sub-cyprus", text: "CYPRUS", kind: "subregion", lon: 33.25, lat: 35.12, minZoom: 4.4, maxZoom: 8.2 },
  { id: "sub-crete", text: "CRETE", kind: "subregion", lon: 24.9, lat: 35.2, minZoom: 4.2, maxZoom: 8.2 },
  { id: "sub-phoenicia", text: "PHOENICIA", kind: "subregion", lon: 35.55, lat: 33.8, minZoom: 5.0, maxZoom: 8.6 },
  { id: "sub-galatia", text: "GALATIA", kind: "subregion", lon: 32.85, lat: 39.8, minZoom: 4.4, maxZoom: 7.8 },
  { id: "sub-nubia", text: "NUBIA", kind: "subregion", lon: 31.8, lat: 20.6, minZoom: 3.4, maxZoom: 6.5 },

  // === Levant Detail (zoom >= 5.8) ===
  { id: "lev-judah", text: "JUDAH", kind: "subregion", lon: 35.02, lat: 31.48, minZoom: 6.0, maxZoom: 11 },
  { id: "lev-israel", text: "ISRAEL", kind: "subregion", lon: 35.24, lat: 32.28, minZoom: 6.0, maxZoom: 11 },
  { id: "lev-galilee", text: "GALILEE", kind: "subregion", lon: 35.38, lat: 32.88, minZoom: 6.2, maxZoom: 11 },
  { id: "lev-samaria", text: "SAMARIA", kind: "subregion", lon: 35.06, lat: 32.16, minZoom: 6.8, maxZoom: 11 },
  { id: "lev-philistia", text: "PHILISTIA", kind: "subregion", lon: 34.62, lat: 31.65, minZoom: 6.2, maxZoom: 11 },
  { id: "lev-moab", text: "MOAB", kind: "subregion", lon: 35.88, lat: 31.32, minZoom: 6.0, maxZoom: 11 },
  { id: "lev-edom", text: "EDOM", kind: "subregion", lon: 35.62, lat: 30.48, minZoom: 5.8, maxZoom: 11 },
  { id: "lev-ammon", text: "AMMON", kind: "subregion", lon: 36.12, lat: 31.98, minZoom: 6.2, maxZoom: 11 },
  { id: "lev-goshen", text: "GOSHEN", kind: "subregion", lon: 31.95, lat: 30.65, minZoom: 5.6, maxZoom: 9.5 },
  { id: "lev-negev", text: "NEGEV", kind: "subregion", lon: 34.82, lat: 30.86, minZoom: 6.2, maxZoom: 11 },
  { id: "lev-decapolis", text: "DECAPOLIS", kind: "subregion", lon: 35.95, lat: 32.56, minZoom: 6.8, maxZoom: 11 },
];

/** Major ancient trade corridors and biblical highways connecting regions. */
export const ATLAS_ROADS: readonly AtlasRoad[] = [
  {
    id: "via-maris",
    name: "Via Maris",
    subtitle: "Coastal Way of the Sea linking Egypt, Canaan, and Syria",
    tier: "major",
    minZoom: 3.4,
    points: [
      [31.25, 29.85], // Memphis
      [31.85, 30.55], // Goshen
      [32.62, 31.05], // Pelusium
      [33.82, 31.14], // El-Arish
      [34.47, 31.50], // Gaza
      [34.55, 31.67], // Ashkelon
      [34.75, 32.05], // Joppa
      [34.96, 32.38], // Sharon Plain
      [35.18, 32.58], // Megiddo
      [35.57, 33.02], // Hazor
      [36.29, 33.51], // Damascus
      [36.71, 34.73], // Homs
      [37.16, 36.20], // Aleppo
      [38.01, 36.83], // Carchemish
    ],
    labelCoord: [34.45, 32.25],
    labelAngle: -62,
  },
  {
    id: "kings-highway",
    name: "King's Highway",
    subtitle: "Transjordan trade spine from the Gulf of Aqaba to Damascus",
    tier: "major",
    minZoom: 4.0,
    points: [
      [35.01, 29.53], // Aqaba / Ezion-geber
      [35.48, 30.33], // Petra area
      [35.61, 30.74], // Bozrah
      [35.70, 31.18], // Kir-hareseth (Kerak)
      [35.85, 31.80], // Heshbon
      [35.93, 31.95], // Rabbah (Amman)
      [36.02, 32.56], // Ramoth-gilead
      [36.18, 33.05], // Ashtaroth / Bashan
      [36.29, 33.51], // Damascus
    ],
    labelCoord: [36.25, 31.55],
    labelAngle: -78,
  },
  {
    id: "way-of-patriarchs",
    name: "Way of the Patriarchs",
    subtitle: "Central hill-country ridge road through Judah and Samaria",
    tier: "regional",
    minZoom: 5.8,
    points: [
      [34.79, 31.25], // Beersheba
      [35.10, 31.53], // Hebron
      [35.21, 31.71], // Bethlehem
      [35.23, 31.78], // Jerusalem
      [35.22, 31.94], // Bethel
      [35.29, 32.06], // Shiloh
      [35.28, 32.21], // Shechem
      [35.24, 32.41], // Dothan
      [35.32, 32.56], // Jezreel
    ],
    labelCoord: [34.86, 31.82],
    labelAngle: -74,
  },
  {
    id: "way-of-shur",
    name: "Way of Shur",
    subtitle: "Inland caravan road from Goshen through the wilderness to Beersheba",
    tier: "regional",
    minZoom: 5.2,
    points: [
      [32.08, 30.55], // Pithom / Goshen
      [32.95, 30.52],
      [33.75, 30.58],
      [34.42, 30.65], // Kadesh-barnea
      [34.68, 30.98],
      [34.79, 31.25], // Beersheba
    ],
    labelCoord: [33.58, 30.40],
    labelAngle: -4,
  },
  {
    id: "royal-road",
    name: "Persian Royal Road",
    subtitle: "Imperial highway from Sardis through Anatolia and Assyria to Susa",
    tier: "major",
    minZoom: 2.6,
    points: [
      [28.04, 38.49], // Sardis
      [31.99, 39.65], // Gordium
      [32.86, 39.94], // Ancyra
      [34.62, 40.02], // Hattusa
      [36.35, 39.25],
      [38.35, 38.35], // Melitene
      [40.25, 37.95], // Tigris crossing
      [43.15, 36.36], // Nineveh
      [44.01, 36.19], // Arbela
      [45.35, 34.45],
      [48.25, 32.19], // Susa
    ],
    labelCoord: [36.20, 39.72],
    labelAngle: 12,
  },
  {
    id: "euphrates-caravan",
    name: "Euphrates Caravan Route",
    subtitle: "Fertile Crescent highway linking Carchemish, Babylon, Ur, and Susa",
    tier: "major",
    minZoom: 3.0,
    points: [
      [38.01, 36.83], // Carchemish
      [39.03, 36.86], // Haran
      [39.90, 36.05],
      [40.89, 34.55], // Mari
      [42.10, 34.05],
      [43.40, 33.35],
      [44.42, 32.54], // Babylon
      [45.65, 31.32],
      [46.10, 30.96], // Ur
      [47.45, 31.22],
      [48.25, 32.19], // Susa
    ],
    labelCoord: [42.05, 33.68],
    labelAngle: 22,
  },
  {
    id: "incense-route",
    name: "Incense Route",
    subtitle: "Frankincense and spice caravan trail from South Arabia to Gaza",
    tier: "major",
    minZoom: 2.6,
    points: [
      [45.32, 15.42], // Marib
      [43.65, 17.50],
      [41.45, 19.85],
      [39.83, 21.39], // Mecca
      [39.61, 24.47], // Medina
      [37.92, 26.62], // Dedan (Al-Ula)
      [36.55, 28.42], // Tabuk
      [35.44, 30.33], // Petra
      [34.47, 31.50], // Gaza
    ],
    labelCoord: [38.95, 26.35],
    labelAngle: 48,
  },
  {
    id: "via-egnatia",
    name: "Via Egnatia",
    subtitle: "Roman highway across Macedonia connecting Byzantium and the Adriatic",
    tier: "regional",
    minZoom: 3.6,
    points: [
      [28.97, 41.01], // Byzantium
      [26.55, 40.92],
      [24.41, 40.94], // Neapolis
      [24.29, 41.01], // Philippi
      [22.94, 40.64], // Thessalonica
      [21.30, 40.85],
      [19.45, 41.32], // Dyrrachium
    ],
    labelCoord: [22.95, 41.15],
    labelAngle: -6,
  },
  {
    id: "via-appia",
    name: "Via Appia",
    subtitle: "Queen of Roman roads from Rome south to Puteoli and Brundisium",
    tier: "regional",
    minZoom: 3.8,
    points: [
      [12.50, 41.89], // Rome
      [13.42, 41.32],
      [14.12, 40.83], // Puteoli
      [14.25, 41.10], // Capua
      [15.48, 41.12],
      [17.24, 40.47], // Tarentum
      [17.94, 40.63], // Brundisium
    ],
    labelCoord: [15.10, 41.55],
    labelAngle: 14,
  },
];

/** Notable biblical and classical peaks plus mountain range motifs. */
export const ATLAS_MOUNTAINS: readonly AtlasMountain[] = [
  // === Peaks ===
  { id: "mt-hermon", name: "Mt. Hermon", elevationM: 2814, kind: "peak", lon: 35.86, lat: 33.42, minZoom: 5.4 },
  { id: "mt-carmel", name: "Mt. Carmel", elevationM: 546, kind: "peak", lon: 35.03, lat: 32.73, minZoom: 6.0 },
  { id: "mt-tabor", name: "Mt. Tabor", elevationM: 575, kind: "peak", lon: 35.39, lat: 32.69, minZoom: 6.8 },
  { id: "mt-gilboa", name: "Mt. Gilboa", elevationM: 496, kind: "peak", lon: 35.42, lat: 32.45, minZoom: 7.0 },
  { id: "mt-gerizim", name: "Mt. Gerizim", elevationM: 881, kind: "peak", lon: 35.27, lat: 32.20, minZoom: 7.4 },
  { id: "mt-olives", name: "Mt. of Olives", elevationM: 826, kind: "peak", lon: 35.25, lat: 31.78, minZoom: 8.2 },
  { id: "mt-nebo", name: "Mt. Nebo", elevationM: 817, kind: "peak", lon: 35.72, lat: 31.77, minZoom: 6.2 },
  { id: "mt-sinai", name: "Mt. Sinai", elevationM: 2285, kind: "peak", lon: 33.97, lat: 28.54, minZoom: 4.6 },
  { id: "mt-hor", name: "Mt. Hor", elevationM: 1396, kind: "peak", lon: 35.41, lat: 30.32, minZoom: 6.2 },
  { id: "mt-ararat", name: "Mt. Ararat", elevationM: 5137, kind: "peak", lon: 44.30, lat: 39.70, minZoom: 4.0 },
  { id: "mt-olympus", name: "Mt. Olympus", elevationM: 2917, kind: "peak", lon: 22.36, lat: 40.08, minZoom: 4.5 },
  { id: "mt-etna", name: "Mt. Etna", elevationM: 3357, kind: "peak", lon: 15.00, lat: 37.75, minZoom: 4.4 },
  { id: "mt-vesuvius", name: "Mt. Vesuvius", elevationM: 1281, kind: "peak", lon: 14.43, lat: 40.82, minZoom: 5.2 },
  { id: "mt-damavand", name: "Mt. Damavand", elevationM: 5610, kind: "peak", lon: 52.11, lat: 35.95, minZoom: 3.8 },

  // === Ranges ===
  { id: "rng-taurus", name: "TAURUS MTS.", kind: "range", lon: 34.4, lat: 37.35, minZoom: 3.2, angle: -12 },
  { id: "rng-zagros", name: "ZAGROS MTS.", kind: "range", lon: 47.6, lat: 33.9, minZoom: 2.8, angle: 44 },
  { id: "rng-lebanon", name: "LEBANON RANGE", kind: "range", lon: 36.02, lat: 34.18, minZoom: 5.4, angle: -66 },
  { id: "rng-judean", name: "JUDEAN HILLS", kind: "range", lon: 35.12, lat: 31.62, minZoom: 6.8, angle: -72 },
  { id: "rng-caucasus", name: "CAUCASUS MTS.", kind: "range", lon: 44.2, lat: 42.7, minZoom: 2.6, angle: 16 },
  { id: "rng-apennines", name: "APENNINES", kind: "range", lon: 13.7, lat: 42.6, minZoom: 3.4, angle: 42 },
  { id: "rng-alps", name: "ALPS", kind: "range", lon: 10.6, lat: 46.7, minZoom: 2.4, angle: -8 },
  { id: "rng-atlas", name: "ATLAS MTS.", kind: "range", lon: -4.2, lat: 32.5, minZoom: 2.4, angle: -18 },
];

/** Broad desert and wilderness regions shaded softly in Classic Atlas and labelled across styles. */
export const ATLAS_TERRAINS: readonly AtlasTerrainRegion[] = [
  {
    id: "des-syrian",
    name: "Syrian Desert",
    kind: "desert",
    minZoom: 3.0,
    maxZoom: 7.4,
    points: [
      [36.9, 34.4],
      [39.8, 35.0],
      [42.2, 33.4],
      [43.6, 31.2],
      [40.4, 29.8],
      [37.2, 31.2],
      [36.6, 32.9],
    ],
    labelCoord: [39.6, 32.6],
    labelAngle: 12,
  },
  {
    id: "des-arabian",
    name: "Arabian Desert",
    kind: "desert",
    minZoom: 1.8,
    maxZoom: 6.6,
    points: [
      [38.5, 29.2],
      [44.5, 29.8],
      [49.0, 26.8],
      [53.5, 22.8],
      [52.8, 18.2],
      [46.0, 17.6],
      [42.2, 20.8],
      [39.6, 25.0],
    ],
    labelCoord: [46.2, 21.8],
    labelAngle: -10,
  },
  {
    id: "des-sinai",
    name: "Sinai Wilderness",
    kind: "desert",
    minZoom: 4.8,
    maxZoom: 9.2,
    points: [
      [32.8, 30.8],
      [34.5, 30.9],
      [34.7, 29.6],
      [33.8, 28.0],
      [32.7, 29.2],
    ],
    labelCoord: [33.65, 29.85],
    labelAngle: 8,
  },
  {
    id: "des-negev",
    name: "Negev Wilderness",
    kind: "desert",
    minZoom: 6.0,
    maxZoom: 10.5,
    points: [
      [34.35, 31.25],
      [35.25, 31.22],
      [35.15, 30.05],
      [34.72, 29.95],
      [34.42, 30.72],
    ],
    labelCoord: [34.82, 30.52],
    labelAngle: -12,
  },
  {
    id: "des-judean",
    name: "Judean Wilderness",
    kind: "desert",
    minZoom: 7.4,
    maxZoom: 11.0,
    points: [
      [35.26, 31.88],
      [35.48, 31.85],
      [35.42, 31.18],
      [35.20, 31.24],
    ],
    labelCoord: [35.34, 31.52],
    labelAngle: -78,
  },
  {
    id: "des-sahara",
    name: "Sahara Desert",
    kind: "desert",
    minZoom: 1.4,
    maxZoom: 4.6,
    points: [
      [-13.0, 27.0],
      [4.0, 30.5],
      [25.0, 29.0],
      [32.0, 22.0],
      [22.0, 17.5],
      [-5.0, 18.0],
      [-15.0, 20.5],
    ],
    labelCoord: [10.0, 23.0],
    labelAngle: 0,
  },
];

