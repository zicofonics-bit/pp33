import {
  AKAI_MK20_CARTRIDGE_FORMAT,
  AKAI_MK20_TRANSVERSE_LAYOUT,
  MachineHeadGeometrySpec,
} from '../../cassette/CassetteFormat';
import {
  CalibratedParam,
  Machine,
  MachineBusDescriptor,
  MachineCapabilityProfile,
  MachineInsertionPointDescriptor,
  param,
  RecordingMode,
} from '../Machine';
import type { PortastudioHardwareConfig } from '../MachineHardwareConfig';
import { resolveAkaiMg1212RecordingRouting } from './AkaiMg1212Routing';

export const AKAI_MG1212_MACHINE_BUSES: readonly MachineBusDescriptor[] = [
  {
    id: 'machine-bus-l',
    label: 'BUS L (Master Mix / Direct)',
    channelFormat: 'mono',
    recordAssignableTracks: [1, 3, 5, 7, 9, 11],
    physicalHardwareBus: true,
  },
  {
    id: 'machine-bus-r',
    label: 'BUS R (Master Mix / Direct)',
    channelFormat: 'mono',
    recordAssignableTracks: [2, 4, 6, 8, 10, 12],
    physicalHardwareBus: true,
  },
  {
    id: 'machine-aux-bus',
    label: 'AUX 1 SEND/RETURN (Mono/Estéreo)',
    channelFormat: 'stereo',
    recordAssignableTracks: [],
    physicalHardwareBus: true,
  },
  {
    id: 'machine-aux-bus-2',
    label: 'AUX 2 SEND/RETURN (Studio)',
    channelFormat: 'stereo',
    recordAssignableTracks: [],
    physicalHardwareBus: true,
  },
  {
    id: 'machine-cue-bus',
    label: 'MONITOR / CUE MATRIX (12 Pistas)',
    channelFormat: 'stereo',
    recordAssignableTracks: [],
    physicalHardwareBus: true,
  },
];

export function buildAkaiMg1212InsertionPoints(): readonly MachineInsertionPointDescriptor[] {
  const points: MachineInsertionPointDescriptor[] = [];

  for (let ch = 1; ch <= 12; ch++) {
    points.push(
      {
        id: `ch-${ch}:pre-preamp`,
        location: 'pre-preamp',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Pre-Preamplificador`,
        signalPositionDescription: 'Antes del preamp MIC/LINE MG1212 (virtual)',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
      },
      {
        id: `ch-${ch}:post-preamp`,
        location: 'post-preamp',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · INSERT SEND/RETURN`,
        signalPositionDescription: 'Jack físico TRS de inserción post-preamp del canal MG1212',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: false,
      },
      {
        id: `ch-${ch}:pre-eq`,
        location: 'pre-eq',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Pre-EQ 3 Bandas`,
        signalPositionDescription: 'Entrada al EQ de 3 bandas (Low 100Hz / Sweep Mid / High 10kHz)',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
      },
      {
        id: `ch-${ch}:post-eq`,
        location: 'post-eq',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Post-EQ`,
        signalPositionDescription: 'Salida del EQ antes del fader lineal de 100mm',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
      },
      {
        id: `ch-${ch}:pre-fader`,
        location: 'pre-fader',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Pre-Fader`,
        signalPositionDescription: 'Inmediatamente antes del fader de canal',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
      },
      {
        id: `ch-${ch}:post-fader`,
        location: 'post-fader',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Post-Fader`,
        signalPositionDescription: 'Salida post-fader antes de matriz PAN/TRACK',
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: false,
        virtualExternal: true,
      },
      {
        id: `ch-${ch}:pre-record-bus`,
        location: 'pre-record-bus',
        scope: 'channel',
        scopeIndex: ch,
        label: `CH ${ch} · Direct Track Send`,
        signalPositionDescription: `Envío directo de canal ${ch} hacia Pista ${ch} del cartucho MK20 (vía dbx Type I)`,
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: false,
      },
      {
        id: `tape-${ch}:tape-playback`,
        location: 'tape-playback',
        scope: 'tape-track',
        scopeIndex: ch,
        label: `PISTA ${ch} · LINE OUT (MK20)`,
        signalPositionDescription: `Salida de reproducción post-dbx Type I de la pista ${ch} del cartucho MK20`,
        channelFormat: 'mono',
        availableInSignalPath: true,
        physicalHardwareJack: true,
        virtualExternal: false,
      }
    );
  }

  points.push(
    {
      id: 'machine-bus-l:pre-record-bus',
      location: 'pre-record-bus',
      scope: 'machine-bus',
      scopeIndex: 1,
      label: 'BUS L · Suma Analógica',
      signalPositionDescription: 'Suma izquierda de consola MG1212',
      channelFormat: 'mono',
      availableInSignalPath: true,
      physicalHardwareJack: false,
      virtualExternal: true,
    },
    {
      id: 'machine-bus-r:pre-record-bus',
      location: 'pre-record-bus',
      scope: 'machine-bus',
      scopeIndex: 2,
      label: 'BUS R · Suma Analógica',
      signalPositionDescription: 'Suma derecha de consola MG1212',
      channelFormat: 'mono',
      availableInSignalPath: true,
      physicalHardwareJack: false,
      virtualExternal: true,
    },
    {
      id: 'machine-aux-bus:aux-bus',
      location: 'aux-bus',
      scope: 'auxiliary-bus',
      label: 'AUX 1/2 · Send/Return Consola',
      signalPositionDescription: 'Retorno de envíos auxiliares 1/2 hacia suma Master',
      channelFormat: 'stereo',
      availableInSignalPath: true,
      physicalHardwareJack: true,
      virtualExternal: false,
    },
    {
      id: 'master:master-bus',
      location: 'master-bus',
      scope: 'master',
      label: 'MASTER · STEREO OUT L/R',
      signalPositionDescription: 'Inserción sobre bus Master estéreo del MG1212',
      channelFormat: 'stereo',
      availableInSignalPath: true,
      physicalHardwareJack: true,
      virtualExternal: true,
    }
  );

  return points;
}

const AKAI_MG1212_HEAD_GEOMETRY: MachineHeadGeometrySpec = {
  mediumFamily: 'akai-mk20-cartridge',
  tapeWidthMm: 12.7,
  arrangementLabel: 'Akai Permalloy 12 Audio + 2 Control (½″ MK20)',
  readingDirection: 'unidirectional-forward',
  supportedSpeedsIps: [7.5, 3.75],
  nominalEqMicroseconds: 70,
  supportedNrSystems: ['dbx-type-i', 'none'],
  nominalAzimuthDeg: 0,
  azimuthToleranceDeg: 0.05,
  pickupTracks: AKAI_MK20_TRANSVERSE_LAYOUT.filter((t) => t.role === 'audio').map((t) => ({
    trackIndex: t.logicalTrackIndex,
    centerMm: t.centerMm,
    pickupWidthMm: t.widthMm,
    direction: 'forward',
    role: 'audio',
  })),
};

export const AKAI_MG1212_CAPABILITIES: MachineCapabilityProfile = {
  machineId: 'akai-mg1212',
  displayName: 'AKAI MG1212 (12-Track MK20)',
  releaseYear: 1985,
  channelCount: 12,
  trackCount: 12,
  signalArchitecture: {
    mixerChannels: 12,
    recorderTracks: 12,
    playbackChannels: 12,
    masterOutputs: 2,
    auxSends: 2,
    auxReturns: 2,
    architectureSummary:
      '12 canales completos de consola con EQ de 3 bandas (medios paramétricos) + 12 pistas de audio (+2 pistas de control) en cartucho propietario MK20 de ½″ con dbx Type I a 7½ / 3¾ ips.',
  },
  supportedCassetteFormats: ['akai-mk20-cartridge'],
  maxSimultaneousRecordings: {
    sync: 12,
    'four-channel': 12,
  },
  machineBuses: AKAI_MG1212_MACHINE_BUSES,
  insertionPoints: buildAkaiMg1212InsertionPoints(),
};

export const AKAI_MG1212_HARDWARE_CONFIG: PortastudioHardwareConfig = {
  identity: {
    machineId: 'akai-mg1212',
    displayName: AKAI_MG1212_CAPABILITIES.displayName,
    shortName: 'AKAI MG1212',
    manufacturer: 'Akai Electric Co.',
    releaseYear: 1985,
    implementationStatus: 'full-dsp',
  },
  tapeSpeed: {
    nominalSpeedIps: 7.5,
    nominalSpeedCmPerSec: 19.05,
    nominalSpeedMetersPerSec: 0.1905,
  },
  cassette: {
    supportedFormats: ['akai-mk20-cartridge'],
    defaultFormatSpec: AKAI_MK20_CARTRIDGE_FORMAT,
    supportedLengths: ['MK20-10', 'MK20-20'],
    defaultLengthCode: 'MK20-20',
    recommendedFormulations: ['akai-mk20-oxide'],
  },
  transport: {
    nominalSpeedIps: param(7.5, 'VERIFIED', 'Manual Akai MG1212: Velocidad alta 7½ ips (19,05 cm/s)'),
    nominalSpeedCmPerSec: param(19.05, 'VERIFIED', 'Manual Akai MG1212: 19,05 cm/s (7½ ips)'),
    pitchRangeFraction: param(0.08, 'VERIFIED', 'Manual Akai MG1212: Vari-speed ±8 %'),
    motorCount: param(3, 'VERIFIED', 'Transporte servo DC de 3 motores para cartucho MK20 de ½″'),
    wowFlutterPeakDinPercent: param(0.04, 'VERIFIED', 'Manual Akai MG1212: ≤ 0,04 % WRMS a 7½ ips'),
    wowFlutterRmsJisPercent: param(0.04, 'VERIFIED', 'Manual Akai MG1212: 0,04 % WRMS JIS'),
    standardSpeed1875Ips: param(3.75, 'VERIFIED', 'Manual Akai MG1212: Segunda velocidad seleccionable 3¾ ips (9,525 cm/s)'),
    capstanRampSeconds: param(0.15, 'APPROXIMATION', 'Arranque de capstan servo DC ½″'),
    shuttleMaxSpeedMultiplier: param(12, 'APPROXIMATION', 'Velocidad rápida FF/REW en cartucho MK20'),
    shuttleAccelMetersPerSec2: param(2.2, 'APPROXIMATION', 'Aceleración de carretes MK20'),
    headActuationSeconds: param(0.12, 'APPROXIMATION', 'Actuación mecánica de puente de cabezales 14 pistas'),
  },
  heads: {
    recPlayMaterial: param('Hard Permalloy 14-track (12 Audio + 2 Control)', 'VERIFIED', 'Manual Akai MG1212: Cabezal ½″ 14 pistas totales'),
    eraseMaterial: param('Ferrite 12-track selective', 'VERIFIED', 'Cabezal de borrado selectivo por pista'),
    tapeEqMicroseconds: param(70, 'APPROXIMATION', 'Curva estándar de cinta de óxido de alta coercitividad ½″'),
    effectiveGapMeters: param(0.0000021, 'APPROXIMATION', 'Gap efectivo 2,1 µm -> respuesta plana > 20 kHz a 7½ ips'),
    eraseToRecGapMeters: param(0.015, 'APPROXIMATION', 'Separación física estimada entre cabezal de borrado y R/P en bloque MK20'),
    crosstalkFloorDb: param(68, 'APPROXIMATION', 'Separación entre pistas vecinas en cartucho ½″ 12+2'),
    headBumpFreqHz: param(58, 'APPROXIMATION', 'Contorno LF característico del bloque Permalloy de ½″'),
    headBumpGainDb: param(0.65, 'APPROXIMATION', 'Suave realce head-bump a 58 Hz'),
    nominalAzimuthLossDb: param(0, 'APPROXIMATION', 'Alineación calibrada de cartucho rígido MK20'),
    azimuthSensitivityScale: param(0.5, 'APPROXIMATION', 'Estabilidad mecánica superior del cartucho MK20'),
    headGeometry: AKAI_MG1212_HEAD_GEOMETRY,
  },
  tapeStage: {
    hfSplitterHz: param(4800, 'APPROXIMATION', 'Punto de cruce MOL/SOL amplio a 7½ ips en ½″'),
    playbackEqCornerHz: param(2274, 'APPROXIMATION', 'Constante de reproducción calibrada para ½″ MK20'),
    playbackEqShelfDb: param(-0.3, 'APPROXIMATION', 'Respuesta HF extendida hasta 20 kHz @ 7½ ips'),
    solDriveScale: param(1.08, 'APPROXIMATION', 'Mayor reserva de saturación HF a 7½ ips'),
    noiseScale: param(0.75, 'APPROXIMATION', 'Menor ruido base por mayor ancho de pista y doble velocidad'),
    hysteresisMemory: param(0.04, 'APPROXIMATION', 'Histéresis cálida de cinta ½″'),
    imModulationDepth: param(0, 'APPROXIMATION', 'Intermodulación nominal baja'),
  },
  bias: {
    oscillatorFrequencyHz: param(105000, 'APPROXIMATION', 'Oscilador de alta frecuencia para 12 pistas'),
    recommendedTapeType: param('Akai MK20 ½″ High-Coercivity Cartridge', 'VERIFIED', 'Cartucho propietario MK20'),
  },
  preamp: {
    topology: 'akai-mg1212-discrete',
    circuitModel: 'akai-mg1212',
    hasOverloadLed: true,
    micNominalVolts: param(0.001, 'VERIFIED', 'Manual MG1212: MIC nominal -60 dBV'),
    lineNominalVolts: param(0.316, 'VERIFIED', 'Manual MG1212: LINE nominal -10 dBV'),
    maxInputVolts: param(7.9, 'VERIFIED', 'Manual MG1212: Máx. +18 dBV (7,9 V RMS)'),
    trimRangeDb: param(50, 'VERIFIED', 'Rango de ganancia de entrada 50 dB por canal'),
    overloadLedAboveNominalDb: param(20, 'APPROXIMATION', 'LED PEAK por canal a +20 dB ref. 0 VU'),
    harmonicColor: param(0.006, 'APPROXIMATION', 'Coloración discreta sutil de estudio'),
    electronicNoiseInternal: param(0.0000082, 'APPROXIMATION', 'Piso electrónico de consola de 12 canales'),
    inputReferredNoiseInternal: param(0.00000009, 'APPROXIMATION', 'Ruido referido a entrada discreta MG1212'),
  },
  equalizer: {
    topology: 'three-band-sweep-mid',
    circuitModel: 'akai-mg1212',
    lowMidMinHz: param(300, 'VERIFIED', 'Manual MG1212: Medio paramétrico barrido mínimo 300 Hz'),
    lowMidMaxHz: param(1500, 'APPROXIMATION', 'Referencia base para selector'),
    midHighMinHz: param(300, 'VERIFIED', 'Manual MG1212: Rango barrido medios 300 Hz – 6 kHz'),
    midHighMaxHz: param(6000, 'VERIFIED', 'Manual MG1212: Medio paramétrico máximo 6 kHz'),
    lowShelfCornerHz: param(100, 'VERIFIED', 'Manual MG1212: Low Shelf fijo 100 Hz'),
    highShelfCornerHz: param(10000, 'VERIFIED', 'Manual MG1212: High Shelf fijo 10 kHz'),
    gainRangeDb: param(15, 'VERIFIED', 'Manual MG1212: ±15 dB en las 3 bandas'),
    defaultQ: param(0.85, 'APPROXIMATION', 'Q de banda media barrida'),
  },
  noiseReduction: {
    system: 'dbx-type-i',
    type: param('dbx Type I (12 canales)', 'VERIFIED', 'Manual Akai MG1212: Sistema dbx Type I integrado'),
    enabledByDefault: true,
    switchable: true,
    encoderCount: param(12, 'VERIFIED', '12 encoders dbx Type I'),
    decoderCount: param(12, 'VERIFIED', '12 decoders dbx Type I'),
    measuredCurveCalibration: param(null, 'PENDING', 'Curva medida de placa dbx Type I del MG1212'),
  },
  busesAndInserts: {
    auxFormat: 'stereo',
    machineBuses: AKAI_MG1212_MACHINE_BUSES,
    insertionPoints: AKAI_MG1212_CAPABILITIES.insertionPoints,
  },
  recording: {
    supportedModes: ['sync', 'four-channel'],
    defaultMode: 'sync',
    maxSimultaneousRecordings: AKAI_MG1212_CAPABILITIES.maxSimultaneousRecordings,
    maxBouncesPerSession: 6,
    requireFourChannelPreErase: false,
    resolveRouting: resolveAkaiMg1212RecordingRouting,
  },
  controls: {
    hasPitchControl: true,
    hasDualTapeSpeed: true,
    hasZeroReturn: true,
    hasMemorySearch: true,
    hasDirectAccessJacks: true,
    hasDedicatedTapeCueMixer: true,
    hasDbxSwitch: true,
    hasFourChannelRecMode: false,
    auxSendCount: 2,
    meterType: 'led-bar-12seg',
    channelCount: 12,
    trackCount: 12,
  },
  signalArchitecture: AKAI_MG1212_CAPABILITIES.signalArchitecture,
  capabilities: AKAI_MG1212_CAPABILITIES,
  validationTargets: {
    publishedFreqMinHz: param(30, 'VERIFIED', 'Manual MG1212: 30 Hz – 20 kHz ±3 dB @ 7½ ips'),
    publishedFreqMaxHz: param(20000, 'VERIFIED', 'Manual MG1212: hasta 20 kHz'),
    publishedFreqToleranceDb: param(3, 'VERIFIED', '±3 dB'),
    publishedThdPercentAt315Hz0Vu: param(1.0, 'VERIFIED', 'Manual MG1212: ≤ 1,0 % THD a 0 VU'),
    publishedSnrDb: param(74, 'VERIFIED', 'Manual MG1212: > 74 dB sin NR'),
    publishedSnrDbxIhfADb: param(96, 'VERIFIED', 'Manual MG1212: > 96 dB con dbx Type I'),
  },
};

export interface AkaiMg1212MachineConfig {
  readonly validationTargets: {
    readonly publishedSnrDbxIhfADb: CalibratedParam<number>;
  };
}

export class AkaiMg1212Machine implements Machine {
  public readonly capabilities = AKAI_MG1212_CAPABILITIES;
  public readonly hardwareConfig = AKAI_MG1212_HARDWARE_CONFIG;

  public getMaxSimultaneousRecordings(mode: RecordingMode, availablePhysicalInputs: number): number {
    const machineCap = this.capabilities.maxSimultaneousRecordings[mode] ?? 12;
    return Math.max(0, Math.min(machineCap, Math.floor(availablePhysicalInputs)));
  }
}
