import type { PreampHardwareConfig } from '../../machines/MachineHardwareConfig';
import { BiquadFilter } from '../filters/BiquadFilter';
import { ChannelPreamp, NOMINAL_0VU_INTERNAL } from './ChannelPreamp';

/**
 * Akai MG1212 console input amplifier stage (1985):
 * 12 discrete BJT/op-amp console channels with clean studio headroom (+18 dBV max),
 * 50 dB MIC/LINE trim range, and wide bandwidth for 1/2" MK20 production work.
 */
export class PreampAkaiMg1212 implements ChannelPreamp {
  public readonly topology = 'akai-mg1212-discrete' as const;

  private trimDb = 0;
  private smoothedTrimDb = 0;
  private cachedTrimScale = 1;
  private readonly trimRangeDb: number;
  private readonly overloadThresholdInternal: number;
  private readonly softClipKneeInternal: number;
  private readonly softClipSpanInternal: number;
  private readonly harmonicColor: number;
  private readonly electronicNoiseInternal: number;
  private readonly inputReferredNoiseInternal: number;
  private readonly hasOverloadLed: boolean;

  private readonly dcBlocker: BiquadFilter;
  private readonly hfRollOff: BiquadFilter;
  private prngState = 19851212;
  private overloadHoldSamples = 0;
  private readonly overloadHoldDurationSamples: number;

  constructor(sampleRate: number, preampConfig: PreampHardwareConfig) {
    this.trimRangeDb = preampConfig.trimRangeDb.value;
    this.hasOverloadLed = preampConfig.hasOverloadLed !== false;
    this.overloadThresholdInternal =
      NOMINAL_0VU_INTERNAL * Math.pow(10, preampConfig.overloadLedAboveNominalDb.value / 20);

    const railRatio = preampConfig.maxInputVolts.value / preampConfig.lineNominalVolts.value;
    const hardRail = NOMINAL_0VU_INTERNAL * Math.max(4.5, railRatio * 0.42);
    this.softClipKneeInternal = hardRail * 0.72;
    this.softClipSpanInternal = Math.max(0.06, hardRail - this.softClipKneeInternal);
    this.harmonicColor = preampConfig.harmonicColor.value;
    this.electronicNoiseInternal = preampConfig.electronicNoiseInternal.value;
    this.inputReferredNoiseInternal = preampConfig.inputReferredNoiseInternal.value;
    this.overloadHoldDurationSamples = Math.round(sampleRate * 0.14);

    this.dcBlocker = new BiquadFilter(sampleRate);
    this.dcBlocker.setParameters('highpass', 18, 0.707, 0, true);
    this.hfRollOff = new BiquadFilter(sampleRate);
    this.hfRollOff.setParameters('lowpass', Math.min(sampleRate * 0.46, 21500), 0.707, 0, true);
  }

  public setTrimDb(trimDb: number, immediate = false): void {
    const clamped = Math.max(0, Math.min(this.trimRangeDb, trimDb));
    this.trimDb = clamped;
    if (immediate) {
      this.smoothedTrimDb = clamped;
      this.cachedTrimScale = Math.pow(10, clamped / 20);
    }
  }

  public getTrimDb(): number {
    return this.trimDb;
  }

  public hasHardwareOverloadLed(): boolean {
    return this.hasOverloadLed;
  }

  public isOverloadLedLit(): boolean {
    return this.hasOverloadLed && this.overloadHoldSamples > 0;
  }

  public reset(): void {
    this.dcBlocker.resetState();
    this.hfRollOff.resetState();
    this.overloadHoldSamples = 0;
  }

  private nextNoise(): number {
    this.prngState = (this.prngState * 1664525 + 1013904223) >>> 0;
    return (this.prngState / 0xffffffff) * 2 - 1;
  }

  public processSample(inputSample: number, applyTrim = true): number {
    if (applyTrim && this.smoothedTrimDb !== this.trimDb) {
      const diff = this.trimDb - this.smoothedTrimDb;
      if (Math.abs(diff) < 1e-6) {
        this.smoothedTrimDb = this.trimDb;
      } else {
        this.smoothedTrimDb += diff * 0.015;
      }
      this.cachedTrimScale = Math.pow(10, this.smoothedTrimDb / 20);
    }

    const n1 = this.nextNoise();
    const trimLin = applyTrim ? this.cachedTrimScale : 1;
    const preSignal = (inputSample + n1 * this.inputReferredNoiseInternal) * trimLin;
    const colored = preSignal + this.harmonicColor * preSignal * preSignal * 0.35;
    const filtered = this.hfRollOff.processSample(this.dcBlocker.processSample(colored));
    const noisyOut = filtered + this.nextNoise() * this.electronicNoiseInternal;

    const absOut = Math.abs(noisyOut);
    if (absOut >= this.overloadThresholdInternal) {
      this.overloadHoldSamples = this.overloadHoldDurationSamples;
    } else if (this.overloadHoldSamples > 0) {
      this.overloadHoldSamples--;
    }

    if (absOut <= this.softClipKneeInternal) {
      return noisyOut;
    }
    const sign = noisyOut < 0 ? -1 : 1;
    return (
      sign *
      (this.softClipKneeInternal +
        this.softClipSpanInternal *
          Math.tanh((absOut - this.softClipKneeInternal) / this.softClipSpanInternal))
    );
  }
}
