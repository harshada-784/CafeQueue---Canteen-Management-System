import { BoundaryPoint, College, collegeApi } from '../services/api';

export type UserLocation = {
  latitude: number;
  longitude: number;
};

const EARTH_RADIUS_METERS = 6371000;
const DEFAULT_NEARBY_METERS = 500;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function distanceMeters(
  startLatitude: number,
  startLongitude: number,
  endLatitude: number,
  endLongitude: number,
): number {
  const deltaLatitude = toRadians(endLatitude - startLatitude);
  const deltaLongitude = toRadians(endLongitude - startLongitude);
  const latitudeA = toRadians(startLatitude);
  const latitudeB = toRadians(endLatitude);
  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(latitudeA) * Math.cos(latitudeB) * Math.sin(deltaLongitude / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function pointInPolygon(point: UserLocation, polygon: BoundaryPoint[]): boolean {
  let inside = false;
  let previousIndex = polygon.length - 1;

  for (let index = 0; index < polygon.length; index += 1) {
    const current = polygon[index];
    const previous = polygon[previousIndex];

    const intersects =
      current.longitude > point.longitude !== previous.longitude > point.longitude &&
      point.latitude <
        ((previous.latitude - current.latitude) * (point.longitude - current.longitude)) /
          ((previous.longitude - current.longitude) || Number.EPSILON) +
          current.latitude;

    if (intersects) {
      inside = !inside;
    }

    previousIndex = index;
  }

  return inside;
}

function distanceToSegmentMeters(
  point: UserLocation,
  start: BoundaryPoint,
  end: BoundaryPoint,
): number {
  const referenceLatitude = toRadians((point.latitude + start.latitude + end.latitude) / 3);
  const metersPerDegreeLatitude = 111320;
  const metersPerDegreeLongitude = 111320 * Math.cos(referenceLatitude);

  const pointX = point.longitude * metersPerDegreeLongitude;
  const pointY = point.latitude * metersPerDegreeLatitude;
  const startX = start.longitude * metersPerDegreeLongitude;
  const startY = start.latitude * metersPerDegreeLatitude;
  const endX = end.longitude * metersPerDegreeLongitude;
  const endY = end.latitude * metersPerDegreeLatitude;

  const deltaX = endX - startX;
  const deltaY = endY - startY;

  if (deltaX === 0 && deltaY === 0) {
    return Math.hypot(pointX - startX, pointY - startY);
  }

  const projection = Math.max(
    0,
    Math.min(1, ((pointX - startX) * deltaX + (pointY - startY) * deltaY) / (deltaX ** 2 + deltaY ** 2)),
  );

  const nearestX = startX + projection * deltaX;
  const nearestY = startY + projection * deltaY;
  return Math.hypot(pointX - nearestX, pointY - nearestY);
}

export function normalizeBoundaryPoints(points?: BoundaryPoint[] | null): BoundaryPoint[] {
  return (points || []).filter(
    point =>
      Number.isFinite(point?.latitude) &&
      Number.isFinite(point?.longitude),
  );
}

export function calculateBoundaryCenter(points: BoundaryPoint[]): UserLocation | null {
  const normalizedPoints = normalizeBoundaryPoints(points);
  if (normalizedPoints.length === 0) {
    return null;
  }

  const latitude =
    normalizedPoints.reduce((sum, point) => sum + point.latitude, 0) / normalizedPoints.length;
  const longitude =
    normalizedPoints.reduce((sum, point) => sum + point.longitude, 0) / normalizedPoints.length;

  return { latitude, longitude };
}

export function isInsideOrNearbyBoundary(
  location: UserLocation,
  college?: Pick<College, 'boundary_points' | 'allowed_radius_meters' | 'latitude' | 'longitude'> | null,
): boolean {
  if (!college) {
    return true;
  }

  const polygon = normalizeBoundaryPoints(college.boundary_points);
  const nearbyMeters = college.allowed_radius_meters ?? DEFAULT_NEARBY_METERS;

  if (polygon.length >= 3) {
    if (pointInPolygon(location, polygon)) {
      return true;
    }

    return polygon.some((start, index) => {
      const end = polygon[(index + 1) % polygon.length];
      return distanceToSegmentMeters(location, start, end) <= nearbyMeters;
    });
  }

  if (typeof college.latitude === 'number' && typeof college.longitude === 'number') {
    return distanceMeters(location.latitude, location.longitude, college.latitude, college.longitude) <= nearbyMeters;
  }

  return true;
}

export async function fetchBoundary(): Promise<College> {
  const response = await collegeApi.getMyCollege();
  if (!response.data) {
    throw new Error(response.error || 'Unable to fetch college boundary.');
  }
  return response.data;
}
