import type { StyleSpecification } from "maplibre-gl";

export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Key-less style: plain token background + optional OSM raster. Corridor layers are added on top. */
export function baseStyle(background: string, night: boolean, tiles: boolean): StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: "raster",
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
        tileSize: 256,
        maxzoom: 19,
        attribution: OSM_ATTRIBUTION,
      },
    },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": background } },
      {
        id: "osm",
        type: "raster",
        source: "osm",
        layout: { visibility: tiles ? "visible" : "none" },
        paint: night
          ? { "raster-saturation": -0.8, "raster-brightness-max": 0.42, "raster-contrast": 0.1 }
          : { "raster-saturation": -0.55, "raster-opacity": 0.9 },
      },
    ],
  };
}
