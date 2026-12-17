import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DSP_CONFIG,
  DSP_PRESETS,
  appendDspQueryParams,
  applyDspPreset,
  buildFfmpegAudioFilterChain,
  countActiveDspChannels,
  dspFromQuery,
  isDspActive,
  matchingPresetId,
  sanitizeDspConfig,
} from './dsp';

test('DEFAULT_DSP_CONFIG matches Test Loa Sự Kiện preset', () => {
  assert.equal(DEFAULT_DSP_CONFIG.enabled, true);
  assert.equal(DEFAULT_DSP_CONFIG.presetId, 'event-test');
  assert.equal(DEFAULT_DSP_CONFIG.clarity, 100);
  assert.equal(DEFAULT_DSP_CONFIG.ambience, 0);
  assert.equal(DEFAULT_DSP_CONFIG.surround, 10);
  assert.equal(DEFAULT_DSP_CONFIG.motion, 100);
  assert.equal(DEFAULT_DSP_CONFIG.dynamic, 100);
  assert.equal(DEFAULT_DSP_CONFIG.bass, 0);
  assert.equal(countActiveDspChannels(DEFAULT_DSP_CONFIG), 4);
});

test('sanitizeDspConfig clamps out-of-range values and handles malformed input', () => {
  const sanitized = sanitizeDspConfig({
    enabled: true,
    clarity: 150,
    ambience: -20,
    surround: '35.7',
    motion: Number.NaN,
    dynamic: 80,
    bass: 999,
  });
  assert.equal(sanitized.clarity, 100);
  assert.equal(sanitized.ambience, 0);
  assert.equal(sanitized.surround, 36);
  assert.equal(sanitized.motion, DEFAULT_DSP_CONFIG.motion);
  assert.equal(sanitized.dynamic, 80);
  assert.equal(sanitized.bass, 100);
  assert.equal(sanitized.presetId, 'custom');
  assert.deepEqual(sanitizeDspConfig(null), DEFAULT_DSP_CONFIG);
});

test('isDspActive returns false when disabled or all channels are 0', () => {
  assert.equal(isDspActive(DEFAULT_DSP_CONFIG), true);
  assert.equal(isDspActive({ ...DEFAULT_DSP_CONFIG, enabled: false }), false);
  assert.equal(isDspActive(applyDspPreset('flat', true)), false);
});

test('buildFfmpegAudioFilterChain generates valid 6-channel FFmpeg filters', () => {
  assert.equal(buildFfmpegAudioFilterChain(applyDspPreset('flat', true)), null);
  assert.equal(buildFfmpegAudioFilterChain({ ...DEFAULT_DSP_CONFIG, enabled: false }), null);

  const allOnChain = buildFfmpegAudioFilterChain({
    enabled: true,
    presetId: 'custom',
    clarity: 100,
    ambience: 50,
    surround: 60,
    motion: 80,
    dynamic: 90,
    bass: 75,
  });
  assert.ok(allOnChain);
  assert.match(allOnChain, /^aformat=channel_layouts=stereo,/);
  assert.match(allOnChain, /equalizer=f=80:/);
  assert.match(allOnChain, /equalizer=f=6000:/);
  assert.match(allOnChain, /extrastereo=m=/);
  assert.match(allOnChain, /apulsator=mode=sine:/);
  assert.match(allOnChain, /aecho=0\.85:0\.88:55:/);
  assert.match(allOnChain, /acompressor=threshold=-18dB:/);
  assert.match(allOnChain, /alimiter=limit=0\.96/);
});

test('appendDspQueryParams and dspFromQuery roundtrip cleanly', () => {
  const preset = applyDspPreset('3d-stage', true);
  const params = new URLSearchParams();
  appendDspQueryParams(params, preset);

  const parsed = dspFromQuery(Object.fromEntries(params.entries()));
  assert.deepEqual(parsed, preset);

  const disabled = dspFromQuery({ dsp: '0', clarity: '100' });
  assert.equal(disabled.enabled, false);
  assert.equal(isDspActive(disabled), false);
});

test('matchingPresetId detects all 5 presets and custom fallback', () => {
  for (const preset of DSP_PRESETS) {
    assert.equal(matchingPresetId(preset.values), preset.id);
  }
  assert.equal(
    matchingPresetId({
      ...DSP_PRESETS[0].values,
      bass: 42,
    }),
    'custom'
  );
});
