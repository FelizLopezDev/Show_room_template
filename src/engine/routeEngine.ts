import * as THREE from 'three';

export type Vec3Tuple = [number, number, number];

export interface SpaceWaypoint {
  id: string;
  position: Vec3Tuple;
}

export type ObstacleEnvelope2D =
  | { id?: string; kind: 'circle'; x: number; z: number; radius: number }
  | { id?: string; kind: 'aabb'; minX: number; maxX: number; minZ: number; maxZ: number };

export interface RouteDestination {
  id: string;
  label: string;
  targetPosition: Vec3Tuple;
  approachOffset?: Vec3Tuple;
}

export type ManeuverKind = 'straight' | 'left' | 'right' | 'arrive';

export interface RouteCorner {
  t: number;
  maneuver: 'left' | 'right';
}

export interface ComputedSpaceRoute {
  floorPoints: THREE.Vector3[];
  floorCurve: THREE.CatmullRomCurve3;
  destinationWorldPos: Vec3Tuple;
  totalDistanceMeters: number;
  totalSteps: number;
  corners: RouteCorner[];
}

export interface LiveGpsGuidance {
  maneuver: ManeuverKind;
  instruction: string;
  remainingSteps: number;
  remainingText: string;
  arrived: boolean;
}

export const STEP_LENGTH_METERS = 0.68;

function distPointToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = THREE.MathUtils.clamp(((px - ax) * vx + (pz - az) * vz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}

function segmentIntersectsAabb2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return true;
  }
  return false;
}

function isSegmentClear(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  obstacles: ObstacleEnvelope2D[],
  maxEdgeDistance?: number
): boolean {
  if (maxEdgeDistance && Math.hypot(bx - ax, bz - az) > maxEdgeDistance) return false;
  for (const obs of obstacles) {
    if (obs.kind === 'circle') {
      if (distPointToSegment2D(obs.x, obs.z, ax, az, bx, bz) < obs.radius) return false;
    } else if (segmentIntersectsAabb2D(ax, az, bx, bz, obs.minX, obs.maxX, obs.minZ, obs.maxZ)) {
      return false;
    }
  }
  return true;
}

function computeSignedTurnAngle2D(
  prev: THREE.Vector3,
  curr: THREE.Vector3,
  next: THREE.Vector3
): number {
  const v1x = curr.x - prev.x;
  const v1z = curr.z - prev.z;
  const v2x = next.x - curr.x;
  const v2z = next.z - curr.z;
  const len1 = Math.hypot(v1x, v1z);
  const len2 = Math.hypot(v2x, v2z);
  if (len1 < 1e-4 || len2 < 1e-4) return 0;

  const d1x = v1x / len1;
  const d1z = v1z / len1;
  const d2x = v2x / len2;
  const d2z = v2z / len2;

  const dot = THREE.MathUtils.clamp(d1x * d2x + d1z * d2z, -1, 1);
  const crossY = d1z * d2x - d1x * d2z;
  return Math.atan2(crossY, dot);
}

function findClosestCurveT(curve: THREE.CatmullRomCurve3, target: THREE.Vector3, samples = 140) {
  let bestT = 0;
  let bestDistSq = Infinity;
  const tmp = new THREE.Vector3();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    curve.getPointAt(t, tmp);
    const dSq = (tmp.x - target.x) ** 2 + (tmp.z - target.z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestT = t;
    }
  }
  return bestT;
}

export function computeSpaceRoute(options: {
  entrancePosition: Vec3Tuple;
  waypoints: SpaceWaypoint[];
  destination: RouteDestination;
  floorY?: number;
  obstacles?: ObstacleEnvelope2D[];
  maxWaypointJumpMeters?: number;
}): ComputedSpaceRoute {
  const {
    entrancePosition,
    waypoints,
    destination,
    floorY = 0,
    obstacles = [],
    maxWaypointJumpMeters,
  } = options;

  const target = destination.targetPosition;
  const approachX = destination.approachOffset
    ? target[0] + destination.approachOffset[0]
    : target[0];
  const approachZ = destination.approachOffset
    ? target[2] + destination.approachOffset[2]
    : target[2];

  const nodes = [
    { x: entrancePosition[0], z: entrancePosition[2] },
    ...waypoints.map((w) => ({ x: w.position[0], z: w.position[2] })),
    { x: approachX, z: approachZ },
  ];

  const startIdx = 0;
  const endIdx = nodes.length - 1;
  const nCount = nodes.length;
  const dist = new Array<number>(nCount).fill(Infinity);
  const prev = new Array<number>(nCount).fill(-1);
  const visited = new Array<boolean>(nCount).fill(false);
  dist[startIdx] = 0;

  for (let step = 0; step < nCount; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < nCount; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endIdx) break;
    visited[u] = true;

    for (let v = 0; v < nCount; v++) {
      if (visited[v] || u === v) continue;
      if (
        !isSegmentClear(
          nodes[u].x,
          nodes[u].z,
          nodes[v].x,
          nodes[v].z,
          obstacles,
          maxWaypointJumpMeters
        )
      ) {
        continue;
      }
      const w = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].z - nodes[u].z);
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  const pathIndices: number[] = [];
  if (dist[endIdx] < Infinity) {
    let curr = endIdx;
    while (curr !== -1) {
      pathIndices.unshift(curr);
      curr = prev[curr];
    }
  } else {
    pathIndices.push(startIdx, endIdx);
  }

  const y = floorY + 0.06;
  const rawPts = pathIndices.map((idx) => new THREE.Vector3(nodes[idx].x, y, nodes[idx].z));
  rawPts.push(new THREE.Vector3(target[0], y, target[2]));

  const floorPoints: THREE.Vector3[] = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    if (rawPts[i].distanceTo(floorPoints[floorPoints.length - 1]) > 0.15) {
      floorPoints.push(rawPts[i]);
    }
  }
  if (floorPoints.length < 2) {
    floorPoints.push(new THREE.Vector3(target[0], y, target[2]));
  }

  const floorCurve = new THREE.CatmullRomCurve3(floorPoints, false, 'catmullrom', 0.24);
  const totalDistanceMeters = Math.max(floorCurve.getLength(), 1.4);
  const totalSteps = Math.max(1, Math.ceil(totalDistanceMeters / STEP_LENGTH_METERS));

  const corners: RouteCorner[] = [];
  let prevCornerPt = floorPoints[0];
  for (let i = 1; i < floorPoints.length - 1; i++) {
    const angle = computeSignedTurnAngle2D(prevCornerPt, floorPoints[i], floorPoints[i + 1]);
    if (Math.abs(angle) >= 0.36) {
      corners.push({
        t: findClosestCurveT(floorCurve, floorPoints[i]),
        maneuver: angle > 0 ? 'left' : 'right',
      });
      prevCornerPt = floorPoints[i];
    }
  }

  return {
    floorPoints,
    floorCurve,
    destinationWorldPos: target,
    totalDistanceMeters,
    totalSteps,
    corners,
  };
}

export function getGpsGuidanceAtProgress(
  route: ComputedSpaceRoute,
  rawProgress: number,
  destinationLabel: string
): LiveGpsGuidance {
  const t = THREE.MathUtils.clamp(rawProgress, 0, 1);
  if (t >= 0.975) {
    return {
      maneuver: 'arrive',
      instruction: `Llegaste a ${destinationLabel}`,
      remainingSteps: 0,
      remainingText: 'En tu destino',
      arrived: true,
    };
  }

  const remainingMeters = (1 - t) * route.totalDistanceMeters;
  const remainingSteps = Math.max(1, Math.ceil(remainingMeters / STEP_LENGTH_METERS));
  const remainingText = remainingSteps === 1 ? '1 paso' : `${remainingSteps} pasos`;

  const upcomingCorner = route.corners.find((c) => t <= c.t + 0.055);
  if (upcomingCorner) {
    const metersToCorner = Math.max(0, (upcomingCorner.t - t) * route.totalDistanceMeters);
    const stepsToCorner = Math.round(metersToCorner / STEP_LENGTH_METERS);
    const dirWord = upcomingCorner.maneuver === 'left' ? 'la izquierda' : 'la derecha';

    if (stepsToCorner <= 1) {
      return {
        maneuver: upcomingCorner.maneuver,
        instruction: `Gira a ${dirWord}`,
        remainingSteps,
        remainingText,
        arrived: false,
      };
    }
    if (stepsToCorner <= 6) {
      return {
        maneuver: upcomingCorner.maneuver,
        instruction: `En ${stepsToCorner} pasos gira a ${dirWord}`,
        remainingSteps,
        remainingText,
        arrived: false,
      };
    }
  }

  return {
    maneuver: remainingSteps <= 2 ? 'arrive' : 'straight',
    instruction:
      remainingSteps <= 2
        ? `${destinationLabel} está frente a ti`
        : `Sigue recto hacia ${destinationLabel}`,
    remainingSteps,
    remainingText,
    arrived: false,
  };
}
