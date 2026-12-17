import type { DspConfig } from './dsp';
import { isDspActive } from './dsp';

export interface WebAudioDspController {
  applyConfig: (config: DspConfig) => void;
  destroy: () => void;
}

/**
 * Browser-side Web Audio API 6-channel DSP fallback used when playing local
 * `browser-file` videos directly in the browser or when FFmpeg is unavailable.
 */
export function createWebAudioDsp(video: HTMLVideoElement): WebAudioDspController | null {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  let source: MediaElementAudioSourceNode | null = null;
  let bassFilter: BiquadFilterNode | null = null;
  let clarityFilter: BiquadFilterNode | null = null;
  let compressor: DynamicsCompressorNode | null = null;
  let dryGain: GainNode | null = null;
  let echoDelay: DelayNode | null = null;
  let echoFeedback: GainNode | null = null;
  let echoWetGain: GainNode | null = null;
  let panner: StereoPannerNode | null = null;
  let lfo: OscillatorNode | null = null;
  let lfoDepth: GainNode | null = null;
  let splitter: ChannelSplitterNode | null = null;
  let merger: ChannelMergerNode | null = null;
  let gainLL: GainNode | null = null;
  let gainLR: GainNode | null = null;
  let gainRL: GainNode | null = null;
  let gainRR: GainNode | null = null;
  let initialized = false;

  const ensureGraph = () => {
    if (initialized) return true;
    try {
      ctx = new AudioCtx();
      source = ctx.createMediaElementSource(video);

      bassFilter = ctx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 80;

      clarityFilter = ctx.createBiquadFilter();
      clarityFilter.type = 'peaking';
      clarityFilter.frequency.value = 6000;
      clarityFilter.Q.value = 1.2;

      // Extrastereo Mid/Side width matrix
      splitter = ctx.createChannelSplitter(2);
      merger = ctx.createChannelMerger(2);
      gainLL = ctx.createGain();
      gainLR = ctx.createGain();
      gainRL = ctx.createGain();
      gainRR = ctx.createGain();

      splitter.connect(gainLL, 0);
      splitter.connect(gainLR, 1);
      splitter.connect(gainRL, 0);
      splitter.connect(gainRR, 1);
      gainLL.connect(merger, 0, 0);
      gainLR.connect(merger, 0, 0);
      gainRL.connect(merger, 0, 1);
      gainRR.connect(merger, 0, 1);

      // Stereo Motion (Pulsator LFO -> StereoPanner)
      panner = ctx.createStereoPanner();
      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.22;
      lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0;
      lfo.connect(lfoDepth);
      lfoDepth.connect(panner.pan);
      lfo.start();

      // Ambience Echo
      dryGain = ctx.createGain();
      dryGain.gain.value = 1;
      echoDelay = ctx.createDelay(0.5);
      echoDelay.delayTime.value = 0.055;
      echoFeedback = ctx.createGain();
      echoFeedback.gain.value = 0.25;
      echoWetGain = ctx.createGain();
      echoWetGain.gain.value = 0;

      echoDelay.connect(echoFeedback);
      echoFeedback.connect(echoDelay);
      echoDelay.connect(echoWetGain);

      // Dynamic Boost (Compressor)
      compressor = ctx.createDynamicsCompressor();

      // Route graph
      source.connect(bassFilter);
      bassFilter.connect(clarityFilter);
      clarityFilter.connect(splitter);
      merger.connect(panner);

      panner.connect(dryGain);
      panner.connect(echoDelay);
      dryGain.connect(compressor);
      echoWetGain.connect(compressor);
      compressor.connect(ctx.destination);

      initialized = true;
      return true;
    } catch {
      return false;
    }
  };

  const applyConfig = (config: DspConfig) => {
    const active = isDspActive(config);
    if (!active && !initialized) return;
    if (!ensureGraph() || !ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    if (!active) {
      bassFilter?.gain.setTargetAtTime(0, now, 0.03);
      clarityFilter?.gain.setTargetAtTime(0, now, 0.03);
      gainLL?.gain.setTargetAtTime(1, now, 0.03);
      gainLR?.gain.setTargetAtTime(0, now, 0.03);
      gainRL?.gain.setTargetAtTime(0, now, 0.03);
      gainRR?.gain.setTargetAtTime(1, now, 0.03);
      lfoDepth?.gain.setTargetAtTime(0, now, 0.03);
      echoWetGain?.gain.setTargetAtTime(0, now, 0.03);
      if (compressor) {
        compressor.threshold.setTargetAtTime(0, now, 0.03);
        compressor.ratio.setTargetAtTime(1, now, 0.03);
      }
      return;
    }

    bassFilter?.gain.setTargetAtTime((config.bass / 100) * 10, now, 0.03);
    clarityFilter?.gain.setTargetAtTime((config.clarity / 100) * 8, now, 0.03);

    // Extrastereo matrix: L' = (1+a)*L - a*R, R' = (1+a)*R - a*L
    const widthBoost = (config.surround / 100) * 0.55;
    gainLL?.gain.setTargetAtTime(1 + widthBoost, now, 0.03);
    gainLR?.gain.setTargetAtTime(-widthBoost, now, 0.03);
    gainRL?.gain.setTargetAtTime(-widthBoost, now, 0.03);
    gainRR?.gain.setTargetAtTime(1 + widthBoost, now, 0.03);

    lfoDepth?.gain.setTargetAtTime((config.motion / 100) * 0.72, now, 0.03);
    echoWetGain?.gain.setTargetAtTime((config.ambience / 100) * 0.32, now, 0.03);

    if (compressor) {
      if (config.dynamic > 0) {
        compressor.threshold.setTargetAtTime(-8 - (config.dynamic / 100) * 16, now, 0.03);
        compressor.ratio.setTargetAtTime(1.5 + (config.dynamic / 100) * 4.5, now, 0.03);
      } else {
        compressor.threshold.setTargetAtTime(0, now, 0.03);
        compressor.ratio.setTargetAtTime(1, now, 0.03);
      }
    }
  };

  const destroy = () => {
    try {
      lfo?.stop();
    } catch {
      // Ignore stop error
    }
    try {
      ctx?.close();
    } catch {
      // Ignore close error
    }
    ctx = null;
    initialized = false;
  };

  return { applyConfig, destroy };
}
