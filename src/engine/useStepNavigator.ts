import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { BandpassStepDetector, StepKinematicsController } from './stepSignalProcessor';

export const DEFAULT_STEP_METERS = 0.68;

export type SensorNavStatus =
  | 'ready'
  | 'calibrating'
  | 'live'
  | 'paused'
  | 'denied'
  | 'insecure_context'
  | 'unsupported';

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>;
}

export interface UseStepNavigatorOptions {
  active: boolean;
  totalDistanceMeters: number;
  stepMeters?: number;
  onStepDetected?: (nextTargetProgress: number) => void;
}

export interface StepNavigatorHandle {
  progress: number;
  progressRef: MutableRefObject<number>;
  sensorStatus: SensorNavStatus;
  startWalk: () => Promise<SensorNavStatus>;
  pauseWalk: () => void;
  resumeWalk: () => Promise<SensorNavStatus>;
  advanceOneStep: () => void;
  setManualProgress: (nextValue: number) => void;
  resetProgress: () => void;
}

export function isMotionPermissionRequired(): boolean {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return false;
  const ctor = window.DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
  return typeof ctor.requestPermission === 'function';
}

export function useStepNavigator({
  active,
  totalDistanceMeters,
  stepMeters = DEFAULT_STEP_METERS,
  onStepDetected,
}: UseStepNavigatorOptions): StepNavigatorHandle {
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);

  const [sensorStatus, setSensorStatus] = useState<SensorNavStatus>('ready');
  const [walkStarted, setWalkStarted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(
    () => typeof window !== 'undefined' && window.isSecureContext && !isMotionPermissionRequired()
  );

  const detectorRef = useRef<BandpassStepDetector>(new BandpassStepDetector());
  const kinematicsRef = useRef<StepKinematicsController>(new StepKinematicsController());

  const totalDistRef = useRef(Math.max(totalDistanceMeters, 1.3));
  const stepMetersRef = useRef(stepMeters);
  const onStepDetectedRef = useRef(onStepDetected);

  totalDistRef.current = Math.max(totalDistanceMeters, 1.3);
  stepMetersRef.current = stepMeters;
  onStepDetectedRef.current = onStepDetected;

  const advanceOneStep = useCallback(() => {
    const nowSec = performance.now() / 1000;
    kinematicsRef.current.registerStep(nowSec, stepMetersRef.current, totalDistRef.current);
    const approxNext = Math.min(
      1,
      progressRef.current + stepMetersRef.current / totalDistRef.current
    );
    onStepDetectedRef.current?.(approxNext);
  }, []);

  const setManualProgress = useCallback((nextValue: number) => {
    const clamped = Math.min(Math.max(nextValue, 0), 1);
    kinematicsRef.current.setManualProgress(clamped);
    progressRef.current = clamped;
    setProgress(clamped);
  }, []);

  const resetProgress = useCallback(() => {
    setWalkStarted(false);
    setIsPaused(false);
    detectorRef.current.reset();
    kinematicsRef.current.reset(0);
    progressRef.current = 0;
    setProgress(0);
    setSensorStatus('ready');
  }, []);

  const startWalk = useCallback(async (): Promise<SensorNavStatus> => {
    if (typeof window === 'undefined') {
      setSensorStatus('unsupported');
      return 'unsupported';
    }
    if (!window.isSecureContext) {
      setWalkStarted(false);
      setIsPaused(false);
      setSensorStatus('insecure_context');
      return 'insecure_context';
    }
    if (!('DeviceMotionEvent' in window)) {
      setWalkStarted(false);
      setIsPaused(false);
      setSensorStatus('unsupported');
      return 'unsupported';
    }

    const ctor = window.DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
    if (typeof ctor.requestPermission === 'function' && !permissionGranted) {
      try {
        const res = await ctor.requestPermission();
        if (res !== 'granted') {
          setPermissionGranted(false);
          setWalkStarted(false);
          setIsPaused(false);
          setSensorStatus('denied');
          return 'denied';
        }
      } catch {
        setPermissionGranted(false);
        setWalkStarted(false);
        setIsPaused(false);
        setSensorStatus('denied');
        return 'denied';
      }
    }

    detectorRef.current.reset();
    setPermissionGranted(true);
    setWalkStarted(true);
    setIsPaused(false);
    setSensorStatus('calibrating');
    return 'calibrating';
  }, [permissionGranted]);

  const pauseWalk = useCallback(() => {
    setIsPaused(true);
    const frozen = progressRef.current;
    kinematicsRef.current.setManualProgress(frozen);
    setProgress(frozen);
    setSensorStatus('paused');
  }, []);

  const resumeWalk = useCallback(async (): Promise<SensorNavStatus> => {
    return startWalk();
  }, [startWalk]);

  useEffect(() => {
    if (!active) {
      setWalkStarted(false);
      setIsPaused(false);
      detectorRef.current.reset();
      kinematicsRef.current.setManualProgress(progressRef.current);
      setSensorStatus('ready');
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;

    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastUiSyncMs = lastFrameMs;
    let lastSyncedValue = progressRef.current;

    const tick = (nowMs: number) => {
      const dtSec = Math.min(Math.max((nowMs - lastFrameMs) / 1000, 0), 0.1);
      lastFrameMs = nowMs;

      const nextU = kinematicsRef.current.update(
        dtSec,
        nowMs / 1000,
        stepMetersRef.current,
        totalDistRef.current
      );
      progressRef.current = nextU;

      const movedEnough = Math.abs(nextU - lastSyncedValue) >= 0.0025;
      const stoppedWithDiff =
        kinematicsRef.current.getCurrentSpeed() === 0 && Math.abs(nextU - lastSyncedValue) > 1e-5;

      if (
        (movedEnough && nowMs - lastUiSyncMs >= 42) ||
        stoppedWithDiff ||
        (nextU >= 1 && lastSyncedValue < 1)
      ) {
        lastSyncedValue = nextU;
        lastUiSyncMs = nowMs;
        setProgress(nextU);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  useEffect(() => {
    if (!active || !walkStarted || isPaused || !permissionGranted) return;
    if (typeof window === 'undefined') return;

    if (!window.isSecureContext) {
      setSensorStatus('insecure_context');
      return;
    }
    if (!('DeviceMotionEvent' in window)) {
      setSensorStatus('unsupported');
      return;
    }

    const detector = detectorRef.current;
    detector.reset();
    let hasHardwareSamples = false;
    let reportedLive = false;

    const onDeviceMotion = (event: DeviceMotionEvent) => {
      const accG = event.accelerationIncludingGravity;
      const accLin = event.acceleration;

      let mag = 0;
      if (accG && accG.x !== null && accG.y !== null && accG.z !== null) {
        mag = Math.sqrt(accG.x * accG.x + accG.y * accG.y + accG.z * accG.z);
      } else if (accLin && accLin.x !== null && accLin.y !== null && accLin.z !== null) {
        mag = 9.81 + Math.sqrt(accLin.x * accLin.x + accLin.y * accLin.y + accLin.z * accLin.z);
      } else {
        return;
      }

      if (!hasHardwareSamples) {
        hasHardwareSamples = true;
        setSensorStatus('calibrating');
      }

      const tsMs =
        typeof event.timeStamp === 'number' && event.timeStamp > 0
          ? event.timeStamp
          : performance.now();

      const result = detector.processSample(mag, tsMs);

      if (!result.calibrating && !reportedLive) {
        reportedLive = true;
        setSensorStatus('live');
      }

      if (result.stepDetected) {
        const nowSec = performance.now() / 1000;
        kinematicsRef.current.registerStep(nowSec, stepMetersRef.current, totalDistRef.current);
        const approxNext = Math.min(
          1,
          progressRef.current + stepMetersRef.current / totalDistRef.current
        );
        onStepDetectedRef.current?.(approxNext);
      }
    };

    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });

    const hardwareCheckTimer = window.setTimeout(() => {
      if (!hasHardwareSamples) {
        setWalkStarted(false);
        setSensorStatus('unsupported');
      }
    }, 1400);

    return () => {
      window.clearTimeout(hardwareCheckTimer);
      window.removeEventListener('devicemotion', onDeviceMotion);
    };
  }, [active, walkStarted, isPaused, permissionGranted]);

  return {
    progress,
    progressRef,
    sensorStatus,
    startWalk,
    pauseWalk,
    resumeWalk,
    advanceOneStep,
    setManualProgress,
    resetProgress,
  };
}
