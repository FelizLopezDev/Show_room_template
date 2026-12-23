/**
 * Venue-agnostic DSP + continuous velocity kinematics for pedestrian indoor step navigation.
 * - ~920ms auto-calibration computing device-specific noise floor (baselineMean & baselineStdDev).
 * - Real-timestamp 1.0 Hz - 3.0 Hz band-pass filter (never assuming fixed 60 Hz).
 * - Signed rising/falling hysteresis + adaptive 260ms-320ms debounce.
 * - Continuous cadence-driven targetSpeed (~0.9s stop decay) with delta-time exponential damping.
 */

export interface StepCalibrationStats {
  baselineMean: number;
  baselineStdDev: number;
  dynamicThreshold: number;
  rearmThreshold: number;
  sampleCount: number;
  isCalibrated: boolean;
}

export interface StepSampleResult {
  stepDetected: boolean;
  calibrating: boolean;
  filteredSignal: number;
  threshold: number;
  adaptiveDebounceMs: number;
  cadenceHz: number;
}

export interface BandpassDetectorConfig {
  calibrationDurationMs?: number;
  warmupDurationMs?: number;
  lowCutHz?: number;
  highCutHz?: number;
  minThreshold?: number;
  maxThreshold?: number;
  stdDevMultiplier?: number;
  minDebounceMs?: number;
  maxDebounceMs?: number;
}

const TWO_PI = Math.PI * 2;

export function computeCalibrationStats(
  samples: readonly number[],
  minThreshold = 0.85,
  maxThreshold = 1.48,
  stdDevMultiplier = 3.2
): StepCalibrationStats {
  const n = samples.length;
  if (n < 4) {
    return {
      baselineMean: 0,
      baselineStdDev: 0,
      dynamicThreshold: minThreshold,
      rearmThreshold: -minThreshold * 0.22,
      sampleCount: n,
      isCalibrated: true,
    };
  }

  let sum = 0;
  for (let i = 0; i < n; i++) sum += samples[i];
  const mean = sum / n;

  let varSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = samples[i] - mean;
    varSum += diff * diff;
  }
  const stdDev = Math.sqrt(varSum / n);

  const rawDynamic = Math.max(minThreshold, stdDev * stdDevMultiplier);
  const dynamicThreshold = Math.min(maxThreshold, rawDynamic);

  return {
    baselineMean: mean,
    baselineStdDev: stdDev,
    dynamicThreshold,
    rearmThreshold: -dynamicThreshold * 0.22,
    sampleCount: n,
    isCalibrated: true,
  };
}

export class BandpassStepDetector {
  private readonly calibrationDurationMs: number;
  private readonly warmupDurationMs: number;
  private readonly rcHighPass: number;
  private readonly rcLowPass: number;
  private readonly passbandGain: number;
  private readonly minThreshold: number;
  private readonly maxThreshold: number;
  private readonly stdDevMultiplier: number;
  private readonly minDebounceMs: number;
  private readonly maxDebounceMs: number;

  private initialized = false;
  private startTsMs = 0;
  private prevTsMs = 0;
  private prevRawMag = 9.81;
  private hpOut = 0;
  private lpOut = 0;

  private calibrationSamples: number[] = [];
  private calibration: StepCalibrationStats;

  private armed = true;
  private lastStepTsMs = -Infinity;
  private avgIntervalMs = 555;
  private adaptiveDebounceMs = 290;

  constructor(config: BandpassDetectorConfig = {}) {
    const lowCutHz = config.lowCutHz ?? 1.0;
    const highCutHz = config.highCutHz ?? 3.0;

    this.calibrationDurationMs = config.calibrationDurationMs ?? 920;
    this.warmupDurationMs = config.warmupDurationMs ?? 120;
    this.rcHighPass = 1 / (TWO_PI * lowCutHz);
    this.rcLowPass = 1 / (TWO_PI * highCutHz);

    const f0 = Math.sqrt(lowCutHz * highCutHz);
    const hpGainAtF0 = f0 / Math.hypot(f0, lowCutHz);
    const lpGainAtF0 = 1 / Math.hypot(1, f0 / highCutHz);
    this.passbandGain = 1 / Math.max(hpGainAtF0 * lpGainAtF0, 0.25);

    this.minThreshold = config.minThreshold ?? 0.85;
    this.maxThreshold = config.maxThreshold ?? 1.48;
    this.stdDevMultiplier = config.stdDevMultiplier ?? 3.2;
    this.minDebounceMs = config.minDebounceMs ?? 260;
    this.maxDebounceMs = config.maxDebounceMs ?? 320;

    this.calibration = {
      baselineMean: 0,
      baselineStdDev: 0,
      dynamicThreshold: this.minThreshold,
      rearmThreshold: -this.minThreshold * 0.22,
      sampleCount: 0,
      isCalibrated: this.calibrationDurationMs <= 0,
    };
  }

  reset(): void {
    this.initialized = false;
    this.startTsMs = 0;
    this.prevTsMs = 0;
    this.prevRawMag = 9.81;
    this.hpOut = 0;
    this.lpOut = 0;
    this.calibrationSamples = [];
    this.calibration = {
      baselineMean: 0,
      baselineStdDev: 0,
      dynamicThreshold: this.minThreshold,
      rearmThreshold: -this.minThreshold * 0.22,
      sampleCount: 0,
      isCalibrated: this.calibrationDurationMs <= 0,
    };
    this.armed = true;
    this.lastStepTsMs = -Infinity;
    this.avgIntervalMs = 555;
    this.adaptiveDebounceMs = 290;
  }

  getCalibrationStats(): StepCalibrationStats {
    return this.calibration;
  }

  processSample(rawMagnitude: number, timeStampMs: number): StepSampleResult {
    if (!this.initialized) {
      this.initialized = true;
      this.startTsMs = timeStampMs;
      this.prevTsMs = timeStampMs;
      this.prevRawMag = rawMagnitude;
      this.hpOut = 0;
      this.lpOut = 0;

      return {
        stepDetected: false,
        calibrating: !this.calibration.isCalibrated,
        filteredSignal: 0,
        threshold: this.calibration.dynamicThreshold,
        adaptiveDebounceMs: this.adaptiveDebounceMs,
        cadenceHz: 1000 / this.avgIntervalMs,
      };
    }

    const rawDtSec = (timeStampMs - this.prevTsMs) / 1000;
    this.prevTsMs = timeStampMs;
    const dt = rawDtSec > 0 ? Math.min(Math.max(rawDtSec, 0.002), 0.16) : 1 / 60;

    const alphaHp = this.rcHighPass / (this.rcHighPass + dt);
    this.hpOut = alphaHp * (this.hpOut + rawMagnitude - this.prevRawMag);
    this.prevRawMag = rawMagnitude;

    const alphaLp = dt / (this.rcLowPass + dt);
    this.lpOut = this.lpOut + alphaLp * (this.hpOut - this.lpOut);

    const bp = this.lpOut * this.passbandGain;

    const elapsedMs = timeStampMs - this.startTsMs;
    if (!this.calibration.isCalibrated) {
      if (elapsedMs >= this.warmupDurationMs) {
        this.calibrationSamples.push(bp);
      }
      if (elapsedMs >= this.calibrationDurationMs) {
        this.calibration = computeCalibrationStats(
          this.calibrationSamples,
          this.minThreshold,
          this.maxThreshold,
          this.stdDevMultiplier
        );
      } else {
        return {
          stepDetected: false,
          calibrating: true,
          filteredSignal: bp,
          threshold: this.calibration.dynamicThreshold,
          adaptiveDebounceMs: this.adaptiveDebounceMs,
          cadenceHz: 1000 / this.avgIntervalMs,
        };
      }
    }

    const centeredBp = bp - this.calibration.baselineMean;
    const upperThreshold = this.calibration.dynamicThreshold;
    const lowerThreshold = this.calibration.rearmThreshold;

    let stepDetected = false;
    const sinceLastStepMs = timeStampMs - this.lastStepTsMs;

    if (this.armed && centeredBp >= upperThreshold && sinceLastStepMs >= this.adaptiveDebounceMs) {
      stepDetected = true;
      this.armed = false;

      if (sinceLastStepMs >= 260 && sinceLastStepMs <= 1250) {
        this.avgIntervalMs = 0.62 * this.avgIntervalMs + 0.38 * sinceLastStepMs;
      }
      this.adaptiveDebounceMs = Math.min(
        this.maxDebounceMs,
        Math.max(this.minDebounceMs, this.avgIntervalMs * 0.52)
      );
      this.lastStepTsMs = timeStampMs;
    } else if (!this.armed && centeredBp <= lowerThreshold) {
      this.armed = true;
    }

    return {
      stepDetected,
      calibrating: false,
      filteredSignal: centeredBp,
      threshold: upperThreshold,
      adaptiveDebounceMs: this.adaptiveDebounceMs,
      cadenceHz: 1000 / this.avgIntervalMs,
    };
  }
}

export class StepKinematicsController {
  private progress = 0;
  private currentSpeedU = 0;
  private targetSpeedU = 0;
  private stepCreditU = 0;
  private cadenceHz = 1.65;
  private lastStepSec: number | null = null;
  private readonly stopTimeoutSec = 0.9;

  getProgress(): number {
    return this.progress;
  }

  getCurrentSpeed(): number {
    return this.currentSpeedU;
  }

  reset(initialProgress = 0): void {
    this.progress = Math.min(Math.max(initialProgress, 0), 1);
    this.currentSpeedU = 0;
    this.targetSpeedU = 0;
    this.stepCreditU = 0;
    this.cadenceHz = 1.65;
    this.lastStepSec = null;
  }

  setManualProgress(nextProgress: number): void {
    this.progress = Math.min(Math.max(nextProgress, 0), 1);
    this.currentSpeedU = 0;
    this.targetSpeedU = 0;
    this.stepCreditU = 0;
    this.lastStepSec = null;
  }

  registerStep(nowSec: number, stepMeters: number, totalDistanceMeters: number): void {
    const safeTotal = Math.max(totalDistanceMeters, 1.3);
    const strideU = stepMeters / safeTotal;

    if (this.lastStepSec !== null) {
      const interval = nowSec - this.lastStepSec;
      if (interval >= 0.25 && interval <= 1.25) {
        const instHz = Math.min(2.6, Math.max(1.0, 1 / interval));
        this.cadenceHz = 0.6 * this.cadenceHz + 0.4 * instHz;
      } else {
        this.cadenceHz = 1.6;
      }
    } else {
      this.cadenceHz = 1.6;
    }

    this.lastStepSec = nowSec;
    this.stepCreditU = Math.min(strideU * 1.8, this.stepCreditU + strideU);
  }

  update(dtSec: number, nowSec: number, stepMeters: number, totalDistanceMeters: number): number {
    const dt = Math.min(Math.max(dtSec, 0), 0.1);
    if (dt <= 0) return this.progress;

    const safeTotal = Math.max(totalDistanceMeters, 1.3);
    const strideU = stepMeters / safeTotal;
    const sinceStep = this.lastStepSec === null ? Infinity : Math.max(0, nowSec - this.lastStepSec);

    if (sinceStep >= this.stopTimeoutSec || this.progress >= 1) {
      this.targetSpeedU = 0;
      this.stepCreditU = 0;
    } else {
      const baseSpeedU = this.cadenceHz * strideU;
      const holdSec = Math.min(0.62, (1 / this.cadenceHz) * 1.05);
      const decay =
        sinceStep <= holdSec
          ? 1
          : Math.max(0, 1 - (sinceStep - holdSec) / Math.max(0.05, this.stopTimeoutSec - holdSec));

      const creditRatio = this.stepCreditU / Math.max(strideU, 1e-5);
      const creditGain =
        creditRatio > 0.06 ? Math.min(1.32, Math.max(0.7, 0.72 + creditRatio * 0.34)) : 0.16;

      this.targetSpeedU = baseSpeedU * decay * creditGain;
    }

    const lambda = this.targetSpeedU > this.currentSpeedU ? 15 : 9.5;
    const alpha = 1 - Math.exp(-lambda * dt);
    this.currentSpeedU += (this.targetSpeedU - this.currentSpeedU) * alpha;

    if (this.currentSpeedU < 1e-5 && this.targetSpeedU === 0) {
      this.currentSpeedU = 0;
    }

    if (this.currentSpeedU > 0) {
      const dU = this.currentSpeedU * dt;
      this.progress = Math.min(1, this.progress + dU);
      this.stepCreditU = Math.max(0, this.stepCreditU - dU);
    }

    return this.progress;
  }
}
