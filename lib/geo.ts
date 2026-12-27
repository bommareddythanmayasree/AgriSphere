import { GeoPoint } from "@/types";

const EARTH_RADIUS_M = 6378137;

/**
 * Computes approximate polygon area in acres using the spherical shoelace formula.
 * Suitable for farm/field scale polygons.
 */
export function calculatePolygonAreaAcres(points: GeoPoint[]): number {
  if (points.length < 3) return 0;

  let areaSqM = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const lon1 = (p1.lng * Math.PI) / 180;
    const lon2 = (p2.lng * Math.PI) / 180;
    const lat1 = (p1.lat * Math.PI) / 180;
    const lat2 = (p2.lat * Math.PI) / 180;
    areaSqM += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }

  areaSqM = Math.abs((areaSqM * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
  return Number((areaSqM / 4046.8564224).toFixed(2));
}

export function getPolygonCentroid(points: GeoPoint[]): GeoPoint {
  if (points.length === 0) return { lng: 73.7898, lat: 19.9975 };
  const sum = points.reduce(
    (acc, p) => ({ lng: acc.lng + p.lng, lat: acc.lat + p.lat }),
    { lng: 0, lat: 0 }
  );
  return {
    lng: Number((sum.lng / points.length).toFixed(6)),
    lat: Number((sum.lat / points.length).toFixed(6)),
  };
}

export function toClosedGeoJsonRing(points: GeoPoint[]): [number, number][] {
  if (points.length === 0) return [];
  const ring = points.map((p) => [p.lng, p.lat] as [number, number]);
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0], first[1]]);
  }
  return ring;
}

export function createRectangularBoundary(
  center: GeoPoint,
  areaAcres: number,
  aspectRatio = 1.4
): GeoPoint[] {
  const areaSqM = Math.max(areaAcres, 0.5) * 4046.8564224;
  const widthM = Math.sqrt(areaSqM * aspectRatio);
  const heightM = areaSqM / widthM;

  const degLat = heightM / 2 / 111320;
  const degLng = widthM / 2 / (111320 * Math.cos((center.lat * Math.PI) / 180));

  return [
    { lng: Number((center.lng - degLng).toFixed(6)), lat: Number((center.lat + degLat).toFixed(6)) },
    { lng: Number((center.lng + degLng).toFixed(6)), lat: Number((center.lat + degLat).toFixed(6)) },
    { lng: Number((center.lng + degLng).toFixed(6)), lat: Number((center.lat - degLat).toFixed(6)) },
    { lng: Number((center.lng - degLng).toFixed(6)), lat: Number((center.lat - degLat).toFixed(6)) },
  ];
}
