import { DEFAULT_PERFORMANCE_PROFILE, PerformanceProfileId } from './PerformanceProfile';

export interface DspPerformanceStats {
  enabled: boolean;
  activeProfile: PerformanceProfileId;
  sampleRate: number;
  lastBlockSize: number;
  blockCount: number;
  totalProcessedSamples: number;
  budgetMs: number;
  lastBlockMs: number;
  avgBlockMs: number;
  maxBlockMs: number;
  cpuLoadPercent: number;
  peakCpuLoadPercent: number;
  overrunCount: number;
  vectorizedLinearChains: number;
  idleGatedChains: number;
  activeRoutingChains: number;
}

export function createInitialPerformanceStats(
  sampleRate = 48000,
  activeProfile: PerformanceProfileId = DEFAULT_PERFORMANCE_PROFILE,
  enabled = false
): DspPerformanceStats {
  return {
    enabled,
    activeProfile,
    sampleRate,
    lastBlockSize: 0,
    blockCount: 0,
    totalProcessedSamples: 0,
    budgetMs: 0,
    lastBlockMs: 0,
    avgBlockMs: 0,
    maxBlockMs: 0,
    cpuLoadPercent: 0,
    peakCpuLoadPercent: 0,
    overrunCount: 0,
    vectorizedLinearChains: 0,
    idleGatedChains: 0,
    activeRoutingChains: 0,
  };
}

export function copyPerformanceStats(
  target: DspPerformanceStats,
  source: Readonly<DspPerformanceStats>
): DspPerformanceStats {
  target.enabled = source.enabled;
  target.activeProfile = source.activeProfile;
  target.sampleRate = source.sampleRate;
  target.lastBlockSize = source.lastBlockSize;
  target.blockCount = source.blockCount;
  target.totalProcessedSamples = source.totalProcessedSamples;
  target.budgetMs = source.budgetMs;
  target.lastBlockMs = source.lastBlockMs;
  target.avgBlockMs = source.avgBlockMs;
  target.maxBlockMs = source.maxBlockMs;
  target.cpuLoadPercent = source.cpuLoadPercent;
  target.peakCpuLoadPercent = source.peakCpuLoadPercent;
  target.overrunCount = source.overrunCount;
  target.vectorizedLinearChains = source.vectorizedLinearChains;
  target.idleGatedChains = source.idleGatedChains;
  target.activeRoutingChains = source.activeRoutingChains;
  return target;
}

/**
 * Zero-allocation permanent optional performance telemetry tracker for AudioWorklet and fallback DSP hosts.
 * When `enabled === false` (default), `now()` / timing calls are never invoked by the audio loop.
 */
export class PerformanceInstrumentationTracker {
  private readonly getTimeMs: () => number;
  private enabled: boolean;
  private activeProfile: PerformanceProfileId;
  private sampleRate: number;

  private lastBlockSize = 0;
  private blockCount = 0;
  private totalProcessedSamples = 0;
  private totalBlockMs = 0;
  private budgetMs = 0;
  private lastBlockMs = 0;
  private avgBlockMs = 0;
  private emaBlockMs = 0;
  private maxBlockMs = 0;
  private cpuLoadPercent = 0;
  private peakCpuLoadPercent = 0;
  private overrunCount = 0;
  private vectorizedLinearChains = 0;
  private idleGatedChains = 0;
  private activeRoutingChains = 0;

  constructor(
    sampleRate = 48000,
    activeProfile: PerformanceProfileId = DEFAULT_PERFORMANCE_PROFILE,
    enabled = false
  ) {
    this.sampleRate = Math.max(8000, sampleRate);
    this.activeProfile = activeProfile;
    this.enabled = enabled;
    const perf = typeof globalThis !== 'undefined' ? globalThis.performance : undefined;
    this.getTimeMs = perf && typeof perf.now === 'function' ? () => perf.now() : () => Date.now();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    const next = Boolean(enabled);
    if (next !== this.enabled) {
      this.enabled = next;
      if (next) {
        this.resetCounters();
      }
    }
  }

  public setProfile(profile: PerformanceProfileId): void {
    this.activeProfile = profile;
  }

  public getProfile(): PerformanceProfileId {
    return this.activeProfile;
  }

  public setSampleRate(sampleRate: number): void {
    this.sampleRate = Math.max(8000, sampleRate);
  }

  public now(): number {
    return this.getTimeMs();
  }

  public resetCounters(): void {
    this.lastBlockSize = 0;
    this.blockCount = 0;
    this.totalProcessedSamples = 0;
    this.totalBlockMs = 0;
    this.budgetMs = 0;
    this.lastBlockMs = 0;
    this.avgBlockMs = 0;
    this.emaBlockMs = 0;
    this.maxBlockMs = 0;
    this.cpuLoadPercent = 0;
    this.peakCpuLoadPercent = 0;
    this.overrunCount = 0;
    this.vectorizedLinearChains = 0;
    this.idleGatedChains = 0;
    this.activeRoutingChains = 0;
  }

  public recordBlock(
    elapsedMs: number,
    blockSize: number,
    vectorizedLinearChains = 0,
    idleGatedChains = 0,
    activeRoutingChains = 0
  ): void {
    const safeElapsed = Number.isFinite(elapsedMs) && elapsedMs >= 0 ? elapsedMs : 0;
    const safeSamples = blockSize > 0 ? blockSize : 0;
    const budget = safeSamples > 0 ? (safeSamples / this.sampleRate) * 1000 : 0;

    this.blockCount += 1;
    this.lastBlockSize = safeSamples;
    this.totalProcessedSamples += safeSamples;
    this.budgetMs = budget;
    this.lastBlockMs = safeElapsed;
    this.totalBlockMs += safeElapsed;

    if (this.blockCount === 1) {
      this.emaBlockMs = safeElapsed;
      this.maxBlockMs = safeElapsed;
    } else {
      this.emaBlockMs += 0.12 * (safeElapsed - this.emaBlockMs);
      if (safeElapsed > this.maxBlockMs) {
        this.maxBlockMs = safeElapsed;
      }
    }
    this.avgBlockMs = this.totalBlockMs / this.blockCount;

    if (budget > 0) {
      this.cpuLoadPercent = (this.emaBlockMs / budget) * 100;
      const peakLoad = (this.maxBlockMs / budget) * 100;
      if (peakLoad > this.peakCpuLoadPercent) {
        this.peakCpuLoadPercent = peakLoad;
      }
      if (safeElapsed > budget) {
        this.overrunCount += 1;
      }
    }

    this.vectorizedLinearChains = vectorizedLinearChains;
    this.idleGatedChains = idleGatedChains;
    this.activeRoutingChains = activeRoutingChains;
  }

  public updateChainCounters(
    vectorizedLinearChains: number,
    idleGatedChains: number,
    activeRoutingChains: number
  ): void {
    this.vectorizedLinearChains = vectorizedLinearChains;
    this.idleGatedChains = idleGatedChains;
    this.activeRoutingChains = activeRoutingChains;
  }

  public fillSnapshot(out: DspPerformanceStats): DspPerformanceStats {
    out.enabled = this.enabled;
    out.activeProfile = this.activeProfile;
    out.sampleRate = this.sampleRate;
    out.lastBlockSize = this.lastBlockSize;
    out.blockCount = this.blockCount;
    out.totalProcessedSamples = this.totalProcessedSamples;
    out.budgetMs = this.budgetMs;
    out.lastBlockMs = this.lastBlockMs;
    out.avgBlockMs = this.avgBlockMs;
    out.maxBlockMs = this.maxBlockMs;
    out.cpuLoadPercent = this.cpuLoadPercent;
    out.peakCpuLoadPercent = this.peakCpuLoadPercent;
    out.overrunCount = this.overrunCount;
    out.vectorizedLinearChains = this.vectorizedLinearChains;
    out.idleGatedChains = this.idleGatedChains;
    out.activeRoutingChains = this.activeRoutingChains;
    return out;
  }
}
