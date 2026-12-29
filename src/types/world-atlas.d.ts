declare module "world-atlas/land-50m.json" {
  export interface WorldAtlasTopology {
    type: "Topology";
    arcs: number[][][];
    transform?: {
      scale: [number, number];
      translate: [number, number];
    };
    objects: {
      land: {
        type: "GeometryCollection";
        geometries: Array<Record<string, unknown>>;
      };
    };
  }

  const topology: WorldAtlasTopology;
  export default topology;
}

declare module "world-atlas/countries-50m.json" {
  export interface WorldAtlasCountriesTopology {
    type: "Topology";
    arcs: number[][][];
    transform?: {
      scale: [number, number];
      translate: [number, number];
    };
    objects: {
      land: {
        type: "GeometryCollection";
        geometries: Array<Record<string, unknown>>;
      };
      countries: {
        type: "GeometryCollection";
        geometries: Array<Record<string, unknown>>;
      };
    };
  }

  const topology: WorldAtlasCountriesTopology;
  export default topology;
}

