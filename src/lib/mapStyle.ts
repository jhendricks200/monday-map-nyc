import type { StyleSpecification } from "maplibre-gl";

/**
 * NYC Transit / Vignelli-inspired editorial map style:
 * warm archival paper land, muted coastal slate-blue water, soft sage parks,
 * crisp warm-gray street grid, and minimal uppercase neighborhood labels.
 */
export const NYC_EDITORIAL_MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "Monday Map NYC Transit Editorial",
  sources: {
    openmaptiles: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
    },
  },
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#F6F3EC",
      },
    },
    {
      id: "park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "park",
      paint: {
        "fill-color": "#D6E5D4",
        "fill-opacity": 0.95,
      },
    },
    {
      id: "landuse-park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      filter: ["in", ["get", "class"], ["literal", ["park", "cemetery", "grass"]]],
      paint: {
        "fill-color": "#DAE8D8",
        "fill-opacity": 0.8,
      },
    },
    {
      id: "water",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "water",
      paint: {
        "fill-color": "#C5D7E2",
      },
    },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      paint: {
        "line-color": "#C5D7E2",
        "line-width": 1.5,
      },
    },
    {
      id: "buildings",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 12,
      paint: {
        "fill-color": "#EAE4D8",
        "fill-opacity": 0.7,
      },
    },
    {
      id: "road-minor",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["minor", "service", "tertiary", "track"]],
      ],
      paint: {
        "line-color": "#E2DDD1",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.55, 14, 1.5],
      },
    },
    {
      id: "road-major",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["primary", "secondary", "trunk"]],
      ],
      paint: {
        "line-color": "#CCC5B4",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.1, 14, 2.6],
      },
    },
    {
      id: "road-highway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: ["==", ["get", "class"], "motorway"],
      paint: {
        "line-color": "#B8B09C",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.5, 14, 3.2],
      },
    },
    {
      id: "bridge-major",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      filter: [
        "all",
        ["==", ["get", "brunnel"], "bridge"],
        ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary"]]],
      ],
      paint: {
        "line-color": "#8D8576",
        "line-width": ["interpolate", ["linear"], ["zoom"], 11, 1.6, 14, 3.2],
      },
    },
    {
      id: "neighborhood-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "place",
      filter: [
        "in",
        ["get", "class"],
        ["literal", ["neighbourhood", "suburb", "quarter"]],
      ],
      layout: {
        "text-field": ["upcase", ["get", "name:latin"]],
        "text-font": ["Noto Sans Bold"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 11, 10, 14, 13],
        "text-letter-spacing": 0.16,
        "text-max-width": 8,
        "text-padding": 14,
      },
      paint: {
        "text-color": "#6B655B",
        "text-halo-color": "#F6F3EC",
        "text-halo-width": 1.8,
      },
    },
    {
      id: "water-labels",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "water_name",
      layout: {
        "text-field": ["upcase", ["get", "name:latin"]],
        "text-font": ["Noto Sans Bold"],
        "text-size": 10.5,
        "text-letter-spacing": 0.24,
      },
      paint: {
        "text-color": "#5D7D91",
      },
    },
  ],
};
