/**
 * Celestia Particles — Procedural Fairy-Tale Stardust Audio Engine
 * Pure Web Audio API (zero audio files, zero dependencies).
 * Produces a meditative celestial pad + velocity-reactive crystalline stardust chimes.
 * Apache-2.0 License
 */

// Dreamy D-Lydian / fairy-tale sparkle scale (Hz)
const CHIME_NOTES = [
  587.33,  // D5
  659.25,  // E5
  739.99,  // F#5
  880.00,  // A5
  987.77,  // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
  1760.00, // A6
  1975.53, // B6
  2349.32, // D7
];

// Warm luminous pad chord (D3, A3, E4, F#4)
const PAD_FREQS = [146.83, 220.0, 329.63, 369.99];

export function createStardustSynth() {
  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let wetInput = null;
  let padGain = null;
  let padNodes = [];
  let ambientTimer = null;
  let enabled = false;
  let volume = 0.55;
  let lastChimeTs = 0;

  function buildGraph() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    masterGain.connect(ctx.destination);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.72;
    dryBus.connect(masterGain);

    // Lush algorithmic shimmer reverb using 4 prime-length cross-fed delay lines
    wetInput = ctx.createGain();
    wetInput.gain.value = 0.58;

    const delayTimes = [0.19, 0.29, 0.43, 0.61];
    delayTimes.forEach((time, idx) => {
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = time;

      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 3400 - idx * 350;

      const fb = ctx.createGain();
      fb.gain.value = 0.52;

      const pan = ctx.createStereoPanner();
      pan.pan.value = idx % 2 === 0 ? -0.55 : 0.55;

      wetInput.connect(delay);
      delay.connect(damp);
      damp.connect(fb);
      fb.connect(delay);
      damp.connect(pan);
      pan.connect(masterGain);
    });

    // Meditative celestial pad
    padGain = ctx.createGain();
    padGain.gain.value = 0.11;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    padFilter.Q.value = 1.2;

    // Gentle breathing LFO on pad filter
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.09;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    padFilter.connect(padGain);
    padGain.connect(dryBus);
    padGain.connect(wetInput);

    padNodes = PAD_FREQS.map((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i - 1.5) * 4.5;
      g.gain.value = i < 2 ? 0.28 : 0.14;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
      return osc;
    });
  }

  function triggerChime(normX = 0, normY = 0, intensity = 0.5) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Map vertical position + slight randomness to crystalline scale notes
    const yIdx = Math.floor(((normY + 1) * 0.5) * (CHIME_NOTES.length - 3));
    const jitter = Math.floor(Math.random() * 4);
    const idx = Math.max(0, Math.min(CHIME_NOTES.length - 1, yIdx + jitter));
    const freq = CHIME_NOTES[idx];

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, normX * 0.8));

    // Fundamental crystal bell tone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Fairy-dust shimmering harmonic (octave + subtle detune)
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.0, now);
    osc2.detune.setValueAtTime((Math.random() - 0.5) * 14, now);

    // Subtle glass-harp overtone (2.756x bell partial)
    const osc3 = ctx.createOscillator();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(freq * 2.756, now);

    const env = ctx.createGain();
    const peak = Math.min(0.22, 0.045 + intensity * 0.14);
    const decay = 1.4 + Math.random() * 1.4;

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    const g2 = ctx.createGain();
    g2.gain.value = 0.28;
    const g3 = ctx.createGain();
    g3.gain.value = 0.06;

    osc1.connect(env);
    osc2.connect(g2);
    g2.connect(env);
    osc3.connect(g3);
    g3.connect(env);

    env.connect(pan);
    pan.connect(dryBus);
    pan.connect(wetInput);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + decay + 0.05);
    osc2.stop(now + decay + 0.05);
    osc3.stop(now + decay + 0.05);
  }

  function triggerLiquidSparkle(normX = 0, intensity = 0.4) {
    if (!enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dur = 0.18 + Math.random() * 0.16;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800 + Math.random() * 3400, now);
    bp.Q.value = 7.5;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.min(0.06, 0.015 + intensity * 0.045), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.85, Math.min(0.85, normX * 0.75));

    src.connect(bp);
    bp.connect(g);
    g.connect(pan);
    pan.connect(wetInput);
    src.start(now);
  }

  function startAmbientTwinkles() {
    stopAmbientTwinkles();
    const scheduleNext = () => {
      if (!enabled) return;
      const delayMs = 1400 + Math.random() * 2600;
      ambientTimer = setTimeout(() => {
        if (!enabled) return;
        triggerChime((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.2, 0.22);
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();
  }

  function stopAmbientTwinkles() {
    if (ambientTimer) {
      clearTimeout(ambientTimer);
      ambientTimer = null;
    }
  }

  return {
    async setEnabled(next) {
      enabled = Boolean(next);
      if (enabled) {
        if (!ctx) buildGraph();
        if (ctx.state === 'suspended') await ctx.resume();
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(Math.max(0.001, volume), now, 0.22);
        // Welcome fairy-tale arpeggio
        triggerChime(-0.4, -0.2, 0.45);
        setTimeout(() => triggerChime(0.0, 0.2, 0.4), 130);
        setTimeout(() => triggerChime(0.45, 0.5, 0.38), 270);
        startAmbientTwinkles();
      } else {
        stopAmbientTwinkles();
        if (ctx && masterGain) {
          const now = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setTargetAtTime(0.0001, now, 0.18);
        }
      }
      return enabled;
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v)));
      if (enabled && ctx && masterGain) {
        masterGain.gain.setTargetAtTime(Math.max(0.0001, volume), ctx.currentTime, 0.08);
      }
    },
    isEnabled() {
      return enabled;
    },
    // Called on pointer movement with normalized coords [-1, 1] and speed
    onFluidStir(normX, normY, speed) {
      if (!enabled || !ctx || ctx.state !== 'running') return;
      if (speed < 0.012) return;
      const now = performance.now();
      const cooldown = Math.max(58, 175 - speed * 320);
      if (now - lastChimeTs < cooldown) return;
      lastChimeTs = now;

      const intensity = Math.min(1.0, speed * 3.8);
      triggerChime(normX, normY, intensity);
      if (Math.random() < 0.55) {
        triggerLiquidSparkle(normX, intensity);
      }
    },
    destroy() {
      stopAmbientTwinkles();
      if (ctx) {
        padNodes.forEach((n) => { try { n.stop(); } catch {} });
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}
