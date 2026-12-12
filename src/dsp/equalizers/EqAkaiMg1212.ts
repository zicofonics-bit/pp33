import type { EqualizerHardwareConfig } from '../../machines/MachineHardwareConfig';
import { BiquadFilter } from '../filters/BiquadFilter';
import type { ChannelEqualizer, EqExtraBandParams } from './ChannelEqualizer';

/**
 * Akai MG1212 3-Band Console Equalizer (1985):
 * - Low Shelf: 100 Hz (±15 dB)
 * - Sweepable Parametric Mid: 300 Hz – 6000 Hz (Q ≈ 0.85, ±15 dB)
 * - High Shelf: 10 kHz (±15 dB)
 */
export class EqAkaiMg1212 implements ChannelEqualizer {
  public readonly topology = 'three-band-sweep-mid' as const;

  private readonly lowShelf: BiquadFilter;
  private readonly sweepMid: BiquadFilter;
  private readonly highShelf: BiquadFilter;

  private readonly lowShelfHz: number;
  private readonly highShelfHz: number;
  private readonly midMinHz: number;
  private readonly midMaxHz: number;
  private readonly gainRangeDb: number;
  private readonly midQ: number;

  private lastLowGainDb = Number.NaN;
  private lastMidFreqHz = Number.NaN;
  private lastMidGainDb = Number.NaN;
  private lastHighGainDb = Number.NaN;

  constructor(sampleRate: number, eqConfig?: EqualizerHardwareConfig) {
    this.lowShelf = new BiquadFilter(sampleRate);
    this.sweepMid = new BiquadFilter(sampleRate);
    this.highShelf = new BiquadFilter(sampleRate);

    this.lowShelfHz = eqConfig?.lowShelfCornerHz?.value ?? 100;
    this.highShelfHz = eqConfig?.highShelfCornerHz?.value ?? 10000;
    this.midMinHz = eqConfig?.lowMidMinHz.value ?? 300;
    this.midMaxHz = eqConfig?.midHighMaxHz.value ?? 6000;
    this.gainRangeDb = eqConfig?.gainRangeDb.value ?? 15;
    this.midQ = eqConfig?.defaultQ.value ?? 0.85;

    this.update(100, 0, 1200, 0, true, { highShelfGainDb: 0 });
  }

  public update(
    _lowFreqHz: number,
    lowGainDb: number,
    midFreqHz: number,
    midGainDb: number,
    immediate = false,
    extraBands?: EqExtraBandParams
  ): void {
    const clampedLow = Math.max(-this.gainRangeDb, Math.min(this.gainRangeDb, lowGainDb));
    const clampedMidHz = Math.max(this.midMinHz, Math.min(this.midMaxHz, midFreqHz));
    const clampedMid = Math.max(-this.gainRangeDb, Math.min(this.gainRangeDb, midGainDb));
    const rawHigh = extraBands?.highShelfGainDb ?? 0;
    const clampedHigh = Math.max(-this.gainRangeDb, Math.min(this.gainRangeDb, rawHigh));

    if (immediate || Math.abs(clampedLow - this.lastLowGainDb) > 0.01) {
      this.lastLowGainDb = clampedLow;
      this.lowShelf.setParameters('lowshelf', this.lowShelfHz, 0.707, clampedLow, immediate);
    }

    if (
      immediate ||
      Math.abs(clampedMidHz - this.lastMidFreqHz) > 0.5 ||
      Math.abs(clampedMid - this.lastMidGainDb) > 0.01
    ) {
      this.lastMidFreqHz = clampedMidHz;
      this.lastMidGainDb = clampedMid;
      this.sweepMid.setParameters('peaking', clampedMidHz, this.midQ, clampedMid, immediate);
    }

    if (immediate || Math.abs(clampedHigh - this.lastHighGainDb) > 0.01) {
      this.lastHighGainDb = clampedHigh;
      this.highShelf.setParameters('highshelf', this.highShelfHz, 0.707, clampedHigh, immediate);
    }
  }

  public reset(): void {
    this.lowShelf.resetState();
    this.sweepMid.resetState();
    this.highShelf.resetState();
  }

  public processSample(x: number): number {
    return this.highShelf.processSample(
      this.sweepMid.processSample(this.lowShelf.processSample(x))
    );
  }
}
