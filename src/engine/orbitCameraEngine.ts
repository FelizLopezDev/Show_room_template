import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface AerialZoneTarget {
  id: string;
  label: string;
  /** World-space [x, y, z] position inside the uncentered model */
  position: [number, number, number];
}

export interface OrbitCameraEngineOptions {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  container: HTMLElement;
  /** Root group of the 3D property; centered automatically at X=0, Z=0 */
  houseGroup: THREE.Object3D;
  /** Optional roof group toggled between full (facade) and cutaway (interior) */
  roofGroup?: THREE.Object3D;
  /** Ceiling height in meters used to keep aerial transitions cleanly above walls */
  ceilingHeightM?: number;
  /** Callback invoked whenever a frame needs rendering */
  onRequestRender: () => void;
}

export interface OrbitCameraEngineHandle {
  /** Geometric center offset applied to houseGroup */
  centerOffset: THREE.Vector3;
  /** Call inside your animation frame loop; returns true while camera is still transitioning */
  update: (nowMs: number) => boolean;
  /** Zoomed-out front facade framing (adaptive for mobile portrait) */
  showFrontFacade: () => void;
  /** Full aerial cutaway overview centered on (0, 0.55, 0) */
  showOverview: () => void;
  /** Smooth aerial focus & closer zoom over a zone without entering inside walls */
  focusZoneAerial: (zoneWorldPos: [number, number, number]) => void;
  /** Cancel active transition (call on OrbitControls 'start') */
  cancelTransition: () => void;
  dispose: () => void;
}

/**
 * Generic 3D camera & centered orbital axis engine for real-estate showrooms:
 * - Centers any 3D property model at X=0, Z=0 via Box3 so 360° rotation stays centered.
 * - Mobile-first front-facade zoom-out initial framing.
 * - Aerial zone focus preserving user azimuth without clipping through walls.
 */
export function createOrbitCameraEngine({
  camera,
  controls,
  container,
  houseGroup,
  roofGroup,
  ceilingHeightM = 2.7,
  onRequestRender,
}: OrbitCameraEngineOptions): OrbitCameraEngineHandle {
  const bounds = new THREE.Box3().setFromObject(houseGroup);
  const centerOffset = new THREE.Vector3();
  const size = new THREE.Vector3();
  bounds.getCenter(centerOffset);
  bounds.getSize(size);

  // Center property root at exact X=0, Z=0 so OrbitControls rotates on its true axis
  houseGroup.position.set(-centerOffset.x, 0, -centerOffset.z);

  const footprintRadius = Math.max(size.x, size.z, 6) * 0.5;
  const DEFAULT_FOV = 38;
  const FRONT_TARGET = new THREE.Vector3(0, Math.min(size.y * 0.35, 1.0), 0);
  const OVERVIEW_TARGET = new THREE.Vector3(0, 0.55, 0);

  const getFrontFacadePos = (aspect: number, out = new THREE.Vector3()) => {
    const baseDist = footprintRadius * 2.55;
    const scale = aspect < 0.72 ? 1.48 : aspect < 1.0 ? 1.22 : 1.0;
    return out.set(baseDist * 0.12 * scale, baseDist * 0.42 * scale, baseDist * scale);
  };

  const getOverviewPos = (aspect: number, out = new THREE.Vector3()) => {
    const baseDist = footprintRadius * 2.35;
    const scale = aspect < 0.72 ? 1.38 : aspect < 1.0 ? 1.18 : 1.0;
    return out.set(baseDist * 0.72 * scale, baseDist * 0.68 * scale, baseDist * 0.74 * scale);
  };

  // Initialize controls centered on the property
  controls.enableZoom = true;
  controls.enableRotate = true;
  controls.enablePan = true;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 1.5;
  controls.maxDistance = Math.max(36, footprintRadius * 6);

  const initAspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
  camera.fov = DEFAULT_FOV;
  camera.aspect = initAspect;
  camera.updateProjectionMatrix();
  getFrontFacadePos(initAspect, camera.position);
  controls.target.copy(FRONT_TARGET);
  controls.update();

  // Transition state (cubic Bézier aerial glide)
  const startCam = new THREE.Vector3();
  const ctrl1 = new THREE.Vector3();
  const ctrl2 = new THREE.Vector3();
  const targetCam = new THREE.Vector3();
  const startLook = new THREE.Vector3();
  const targetLook = new THREE.Vector3();
  let startFov = DEFAULT_FOV;
  let targetFov = DEFAULT_FOV;
  let transitionActive = false;
  let transitionStartMs = 0;
  let transitionDurationSec = 0.75;

  const beginArc = (
    nextCam: THREE.Vector3,
    nextLook: THREE.Vector3,
    nextFov: number,
    durationSec: number,
    arcBoost = 0.65
  ) => {
    startCam.copy(camera.position);
    startLook.copy(controls.target);
    startFov = camera.fov;

    targetCam.copy(nextCam);
    targetLook.copy(nextLook);
    targetFov = nextFov;

    const midY = Math.max(startCam.y, targetCam.y, ceilingHeightM + 2.6) + arcBoost;
    ctrl1.set(
      THREE.MathUtils.lerp(startCam.x, targetCam.x, 0.3),
      midY,
      THREE.MathUtils.lerp(startCam.z, targetCam.z, 0.3)
    );
    ctrl2.set(
      THREE.MathUtils.lerp(startCam.x, targetCam.x, 0.7),
      midY,
      THREE.MathUtils.lerp(startCam.z, targetCam.z, 0.7)
    );

    transitionStartMs = performance.now();
    transitionDurationSec = durationSec;
    transitionActive = true;
    onRequestRender();
  };

  const showFrontFacade = () => {
    if (roofGroup) roofGroup.visible = true;
    const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
    const dest = getFrontFacadePos(aspect, new THREE.Vector3());
    beginArc(dest, FRONT_TARGET, DEFAULT_FOV, 0.8, 0.8);
  };

  const showOverview = () => {
    if (roofGroup) roofGroup.visible = false;
    const aspect = Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1);
    const dest = getOverviewPos(aspect, new THREE.Vector3());
    beginArc(dest, OVERVIEW_TARGET, DEFAULT_FOV, 0.78, 0.6);
  };

  const focusZoneAerial = (zoneWorldPos: [number, number, number]) => {
    if (roofGroup) roofGroup.visible = false;

    const focusX = zoneWorldPos[0] - centerOffset.x;
    const focusZ = zoneWorldPos[2] - centerOffset.z;

    const offX = camera.position.x - controls.target.x;
    const offY = camera.position.y - controls.target.y;
    const offZ = camera.position.z - controls.target.z;
    const horiz = Math.hypot(offX, offZ);
    const dirX = horiz > 0.05 ? offX / horiz : 0.7;
    const dirZ = horiz > 0.05 ? offZ / horiz : 0.714;

    const targetHoriz = Math.min(Math.max(horiz, 3.6), 5.0);
    const targetY = THREE.MathUtils.clamp(
      horiz > 5.2 ? 5.3 : Math.max(4.4, 0.55 + offY),
      4.4,
      6.2
    );

    const nextLook = new THREE.Vector3(focusX, 0.55, focusZ);
    const nextCam = new THREE.Vector3(
      focusX + dirX * targetHoriz,
      targetY,
      focusZ + dirZ * targetHoriz
    );

    beginArc(nextCam, nextLook, DEFAULT_FOV, 0.75, 0.65);
  };

  const update = (nowMs: number): boolean => {
    if (!transitionActive) return false;

    const rawT = Math.min(
      1,
      Math.max(0, (nowMs - transitionStartMs) / (transitionDurationSec * 1000))
    );
    const e = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
    const inv = 1 - e;
    const b0 = inv * inv * inv;
    const b1 = 3 * inv * inv * e;
    const b2 = 3 * inv * e * e;
    const b3 = e * e * e;

    camera.position.set(
      b0 * startCam.x + b1 * ctrl1.x + b2 * ctrl2.x + b3 * targetCam.x,
      b0 * startCam.y + b1 * ctrl1.y + b2 * ctrl2.y + b3 * targetCam.y,
      b0 * startCam.z + b1 * ctrl1.z + b2 * ctrl2.z + b3 * targetCam.z
    );
    controls.target.lerpVectors(startLook, targetLook, e);
    camera.fov = THREE.MathUtils.lerp(startFov, targetFov, e);
    camera.updateProjectionMatrix();

    if (rawT >= 1) {
      camera.position.copy(targetCam);
      controls.target.copy(targetLook);
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
      transitionActive = false;
      return false;
    }

    return true;
  };

  const cancelTransition = () => {
    transitionActive = false;
  };

  const onControlStart = () => {
    transitionActive = false;
  };
  controls.addEventListener('start', onControlStart);

  return {
    centerOffset,
    update,
    showFrontFacade,
    showOverview,
    focusZoneAerial,
    cancelTransition,
    dispose: () => {
      controls.removeEventListener('start', onControlStart);
    },
  };
}
