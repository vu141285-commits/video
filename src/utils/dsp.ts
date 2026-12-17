export type DspPresetId =
  | 'event-test'
  | 'bass-boost'
  | 'bolero-vocal'
  | '3d-stage'
  | 'flat'
  | 'custom';

export interface DspBandValues {
  clarity: number;
  ambience: number;
  surround: number;
  motion: number;
  dynamic: number;
  bass: number;
}

export interface DspConfig extends DspBandValues {
  enabled: boolean;
  presetId: DspPresetId;
}

export interface DspPreset {
  id: Exclude<DspPresetId, 'custom'>;
  label: string;
  values: DspBandValues;
}

export interface DspChannelDescriptor {
  key: keyof DspBandValues;
  label: string;
  shortLabel: string;
}

export const DSP_CHANNELS: DspChannelDescriptor[] = [
  {
    key: 'clarity',
    label: 'Clarity — Độ trong / Treble (6kHz):',
    shortLabel: 'Clarity 6kHz',
  },
  {
    key: 'ambience',
    label: 'Ambience — Độ vang không gian (Echo):',
    shortLabel: 'Ambience Echo',
  },
  {
    key: 'surround',
    label: 'Surround Sound — Âm thanh vòm 3D (Extrastereo):',
    shortLabel: 'Surround 3D',
  },
  {
    key: 'motion',
    label: 'Stereo Motion — Chạy trái-phải 3D (Pulsator):',
    shortLabel: 'Stereo Motion',
  },
  {
    key: 'dynamic',
    label: 'Dynamic Boost — Nén / Tăng độ động (Compressor):',
    shortLabel: 'Dynamic Boost',
  },
  {
    key: 'bass',
    label: 'Bass Boost — Tăng dải trầm Sub-Bass (80Hz):',
    shortLabel: 'Bass 80Hz',
  },
];

export const DSP_PRESETS: DspPreset[] = [
  {
    id: 'event-test',
    label: 'Test Loa Sự Kiện (Mặc định)',
    values: {
      clarity: 100,
      ambience: 0,
      surround: 10,
      motion: 100,
      dynamic: 100,
      bass: 0,
    },
  },
  {
    id: 'bass-boost',
    label: 'Siêu Trầm Bass Boost',
    values: {
      clarity: 40,
      ambience: 10,
      surround: 25,
      motion: 0,
      dynamic: 80,
      bass: 100,
    },
  },
  {
    id: 'bolero-vocal',
    label: 'Bolero / Vocal Trong Trẻo',
    values: {
      clarity: 85,
      ambience: 25,
      surround: 20,
      motion: 0,
      dynamic: 55,
      bass: 20,
    },
  },
  {
    id: '3d-stage',
    label: 'Sân Khấu Vòm 3D Rộng',
    values: {
      clarity: 65,
      ambience: 45,
      surround: 90,
      motion: 65,
      dynamic: 70,
      bass: 40,
    },
  },
  {
    id: 'flat',
    label: 'Mặc định phẳng (Flat 0%)',
    values: {
      clarity: 0,
      ambience: 0,
      surround: 0,
      motion: 0,
      dynamic: 0,
      bass: 0,
    },
  },
];

export const DEFAULT_DSP_CONFIG: DspConfig = {
  enabled: true,
  presetId: 'event-test',
  ...DSP_PRESETS[0].values,
};

export function clampPct(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function matchingPresetId(values: DspBandValues): DspPresetId {
  for (const preset of DSP_PRESETS) {
    const v = preset.values;
    if (
      v.clarity === values.clarity &&
      v.ambience === values.ambience &&
      v.surround === values.surround &&
      v.motion === values.motion &&
      v.dynamic === values.dynamic &&
      v.bass === values.bass
    ) {
      return preset.id;
    }
  }
  return 'custom';
}

export function sanitizeDspConfig(raw: unknown): DspConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DSP_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  const values: DspBandValues = {
    clarity: clampPct(obj.clarity, DEFAULT_DSP_CONFIG.clarity),
    ambience: clampPct(obj.ambience, DEFAULT_DSP_CONFIG.ambience),
    surround: clampPct(obj.surround, DEFAULT_DSP_CONFIG.surround),
    motion: clampPct(obj.motion, DEFAULT_DSP_CONFIG.motion),
    dynamic: clampPct(obj.dynamic, DEFAULT_DSP_CONFIG.dynamic),
    bass: clampPct(obj.bass, DEFAULT_DSP_CONFIG.bass),
  };
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : true;
  return {
    enabled,
    presetId: matchingPresetId(values),
    ...values,
  };
}

export function isDspActive(config: DspConfig): boolean {
  if (!config.enabled) return false;
  return (
    config.clarity > 0 ||
    config.ambience > 0 ||
    config.surround > 0 ||
    config.motion > 0 ||
    config.dynamic > 0 ||
    config.bass > 0
  );
}

export function applyDspPreset(
  presetId: Exclude<DspPresetId, 'custom'>,
  enabled = true
): DspConfig {
  const found = DSP_PRESETS.find((p) => p.id === presetId) || DSP_PRESETS[0];
  return {
    enabled,
    presetId: found.id,
    ...found.values,
  };
}

export function buildFfmpegAudioFilterChain(config: DspConfig): string | null {
  if (!isDspActive(config)) return null;

  const filters: string[] = ['aformat=channel_layouts=stereo'];

  if (config.bass > 0) {
    const bassGainDb = ((config.bass / 100) * 10).toFixed(2);
    filters.push(`equalizer=f=80:width_type=q:width=1.0:g=${bassGainDb}`);
  }

  if (config.clarity > 0) {
    const trebleGainDb = ((config.clarity / 100) * 8).toFixed(2);
    filters.push(`equalizer=f=6000:width_type=q:width=1.2:g=${trebleGainDb}`);
  }

  if (config.surround > 0) {
    const stereoMult = (1 + (config.surround / 100) * 1.5).toFixed(2);
    filters.push(`extrastereo=m=${stereoMult}:c=1`);
  }

  if (config.motion > 0) {
    const amount = ((config.motion / 100) * 0.85).toFixed(2);
    filters.push(`apulsator=mode=sine:hz=0.22:amount=${amount}`);
  }

  if (config.ambience > 0) {
    const decay = (0.08 + (config.ambience / 100) * 0.34).toFixed(2);
    filters.push(`aecho=0.85:0.88:55:${decay}`);
  }

  if (config.dynamic > 0) {
    const ratio = (1.5 + (config.dynamic / 100) * 3.5).toFixed(2);
    const makeup = (1 + (config.dynamic / 100) * 2.2).toFixed(2);
    filters.push(
      `acompressor=threshold=-18dB:ratio=${ratio}:attack=15:release=220:makeup=${makeup}`
    );
  }

  filters.push('alimiter=limit=0.96:attack=5:release=50');
  return filters.join(',');
}

export function appendDspQueryParams(params: URLSearchParams, config: DspConfig): void {
  if (!isDspActive(config)) return;
  params.set('dsp', '1');
  params.set('clarity', String(clampPct(config.clarity)));
  params.set('ambience', String(clampPct(config.ambience)));
  params.set('surround', String(clampPct(config.surround)));
  params.set('motion', String(clampPct(config.motion)));
  params.set('dynamic', String(clampPct(config.dynamic)));
  params.set('bass', String(clampPct(config.bass)));
}

export function dspFromQuery(query: Record<string, unknown>): DspConfig {
  const dspFlag = query.dsp;
  const enabled = dspFlag === '1' || dspFlag === 'true' || dspFlag === true;
  if (!enabled) {
    return {
      ...applyDspPreset('flat', false),
    };
  }
  const values: DspBandValues = {
    clarity: clampPct(query.clarity, 0),
    ambience: clampPct(query.ambience, 0),
    surround: clampPct(query.surround, 0),
    motion: clampPct(query.motion, 0),
    dynamic: clampPct(query.dynamic, 0),
    bass: clampPct(query.bass, 0),
  };
  return {
    enabled: true,
    presetId: matchingPresetId(values),
    ...values,
  };
}

export function countActiveDspChannels(config: DspConfig): number {
  if (!config.enabled) return 0;
  return DSP_CHANNELS.reduce((acc, ch) => acc + (config[ch.key] > 0 ? 1 : 0), 0);
}
