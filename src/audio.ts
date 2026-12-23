// Procedural North Shore Oahu Soundscape (Velzyland Surf, Trade Winds & Cascade Trickle)
// Completely uninitialized & muted by default until the user explicitly toggles Sound on.

export interface SoundscapeSystem {
  isEnabled: () => boolean;
  setEnabled: (enabled: boolean) => void;
  toggle: () => boolean;
  update: (camX: number, camY: number, camZ: number) => void;
}

function createPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    // Deterministic seeded PRNG per channel so L & R are decorrelated stereo
    let seed = ch === 0 ? 133701 : 982451;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 4294967296) * 2 - 1;
    };
    for (let i = 0; i < length; i++) {
      const white = rand();
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    // Crossfade loop seam (last 0.4 s into first 0.4 s) for seamless looping
    const fade = Math.min(Math.floor(sampleRate * 0.4), Math.floor(length / 4));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      out[length - fade + i] = out[length - fade + i] * (1 - t) + out[i] * t;
    }
  }
  return buffer;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function createSoundscape(): SoundscapeSystem {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let surfGain: GainNode | null = null;
  let windGain: GainNode | null = null;
  let cascadeGain: GainNode | null = null;
  let enabled = false;
  let initialized = false;

  function initGraph() {
    if (initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    const now = ctx.currentTime;

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0, now);
    masterGain.connect(ctx.destination);

    const pinkBuf = createPinkNoiseBuffer(ctx, 14);

    // 1. Velzyland Ocean Surf — stereo low-pass pink noise with slow 7.8s / 10.6s wave-swell LFOs
    const surfSrc = ctx.createBufferSource();
    surfSrc.buffer = pinkBuf;
    surfSrc.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.setValueAtTime(340, now);
    surfFilter.Q.setValueAtTime(0.75, now);

    const surfWaveGain = ctx.createGain();
    surfWaveGain.gain.setValueAtTime(0.58, now);

    // Slow primary surf swell (9.2 s period) modulating filter cutoff & wave volume
    const surfLfo1 = ctx.createOscillator();
    surfLfo1.type = 'sine';
    surfLfo1.frequency.setValueAtTime(1 / 9.2, now);
    const surfLfo1Freq = ctx.createGain();
    surfLfo1Freq.gain.setValueAtTime(190, now);
    surfLfo1.connect(surfLfo1Freq).connect(surfFilter.frequency);

    const surfLfo1Amp = ctx.createGain();
    surfLfo1Amp.gain.setValueAtTime(0.24, now);
    surfLfo1.connect(surfLfo1Amp).connect(surfWaveGain.gain);

    // Secondary organic swell (7.3 s period) so waves never sound mechanical
    const surfLfo2 = ctx.createOscillator();
    surfLfo2.type = 'sine';
    surfLfo2.frequency.setValueAtTime(1 / 7.3, now);
    const surfLfo2Freq = ctx.createGain();
    surfLfo2Freq.gain.setValueAtTime(85, now);
    surfLfo2.connect(surfLfo2Freq).connect(surfFilter.frequency);

    surfGain = ctx.createGain();
    surfGain.gain.setValueAtTime(0.62, now);

    surfSrc.connect(surfFilter).connect(surfWaveGain).connect(surfGain).connect(masterGain);

    // 2. Hawaiian Trade Winds — gentle bandpass breeze rustling through palm canopies
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    windSrc.playbackRate.setValueAtTime(1.18, now);

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(520, now);
    windFilter.Q.setValueAtTime(1.35, now);

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.setValueAtTime(1 / 13.5, now);
    const windLfoFreq = ctx.createGain();
    windLfoFreq.gain.setValueAtTime(155, now);
    windLfo.connect(windLfoFreq).connect(windFilter.frequency);

    windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.16, now);

    windSrc.connect(windFilter).connect(windGain).connect(masterGain);

    // 3. Cascade & Pool Weir Trickle — spatial high-bandpass water shimmer
    const cascadeSrc = ctx.createBufferSource();
    cascadeSrc.buffer = pinkBuf;
    cascadeSrc.loop = true;
    cascadeSrc.playbackRate.setValueAtTime(1.65, now);

    const cascadeHP = ctx.createBiquadFilter();
    cascadeHP.type = 'highpass';
    cascadeHP.frequency.setValueAtTime(1150, now);

    const cascadeBP = ctx.createBiquadFilter();
    cascadeBP.type = 'bandpass';
    cascadeBP.frequency.setValueAtTime(2450, now);
    cascadeBP.Q.setValueAtTime(0.85, now);

    const cascadeLfo = ctx.createOscillator();
    cascadeLfo.type = 'sine';
    cascadeLfo.frequency.setValueAtTime(0.42, now);
    const cascadeLfoGain = ctx.createGain();
    cascadeLfoGain.gain.setValueAtTime(340, now);
    cascadeLfo.connect(cascadeLfoGain).connect(cascadeBP.frequency);

    cascadeGain = ctx.createGain();
    cascadeGain.gain.setValueAtTime(0.03, now);

    cascadeSrc.connect(cascadeHP).connect(cascadeBP).connect(cascadeGain).connect(masterGain);

    surfSrc.start(now);
    windSrc.start(now, 3.7);
    cascadeSrc.start(now, 7.1);
    surfLfo1.start(now);
    surfLfo2.start(now);
    windLfo.start(now);
    cascadeLfo.start(now);

    initialized = true;
  }

  function setEnabled(next: boolean) {
    enabled = next;
    if (next) {
      initGraph();
      if (!ctx || !masterGain) return;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.42, now, 0.22);
    } else if (ctx && masterGain) {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0, now, 0.14);
    }
  }

  function toggle(): boolean {
    setEnabled(!enabled);
    return enabled;
  }

  function update(camX: number, camY: number, camZ: number) {
    if (!enabled || !ctx || !surfGain || !windGain || !cascadeGain) return;
    const now = ctx.currentTime;

    // Ocean surf: louder on the oceanfront lanai / lower terrace / beach stair (z < -6), softer inside
    const oceanProx = clamp01((-camZ - 2.0) / 14.0);
    const targetSurf = 0.26 + oceanProx * 0.56;
    surfGain.gain.setTargetAtTime(targetSurf, now, 0.25);

    // Trade winds: subtly brighter outdoors or on upper level
    const outdoorBoost = camZ < -6 || camZ > 9 || camY > 6.5 ? 1.0 : 0.62;
    windGain.gain.setTargetAtTime(0.14 * outdoorBoost, now, 0.3);

    // Cascade & Pool Weir Trickle: swells near arrival basalt cascade (x=-2..2, z=11..16) or NW waterfall basin (x=-8..-3, z=-18..-12)
    const distArrival = Math.hypot(camX - 0.0, camZ - 13.5);
    const distWaterfall = Math.hypot(camX - (-5.5), camZ - (-15.0));
    const arrivalProx = clamp01(1.0 - distArrival / 10.5);
    const waterfallProx = clamp01(1.0 - distWaterfall / 10.5);
    const waterProx = Math.max(arrivalProx, waterfallProx);
    const targetCascade = 0.015 + waterProx * waterProx * 0.26;
    cascadeGain.gain.setTargetAtTime(targetCascade, now, 0.18);
  }

  return {
    isEnabled: () => enabled,
    setEnabled,
    toggle,
    update,
  };
}
