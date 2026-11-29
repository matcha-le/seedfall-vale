// The vale's voice: short WebAudio bleeps made on the spot, no sound files and nothing copied. One
// oscillator and one envelope per sound, quiet enough to leave on. The chime is the reward: it rings
// only when a seed has finished growing into something worth keeping.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context === null) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return null;
      context = new Ctx();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  /** One tone with a quick attack and a smooth fall, optionally sliding in pitch. */
  function tone(frequency, duration, { type = 'square', gain = 0.09, slide = 0, delay = 0 } = {}) {
    const ctx = ensure();
    if (ctx === null) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, frequency + slide), start + duration);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(envelope);
    envelope.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  return {
    resume: ensure,
    mine() {
      tone(240, 0.09, { type: 'square', gain: 0.07, slide: -90 });
    },
    place() {
      tone(330, 0.08, { type: 'triangle', gain: 0.08, slide: 40 });
    },
    plant() {
      tone(520, 0.1, { type: 'sine', gain: 0.1, slide: 180 });
      tone(780, 0.12, { type: 'sine', gain: 0.06, delay: 0.06 });
    },
    /** A seed has finished growing: a tree or bush is a low triad, a bloom a bright one. */
    chime(kind = 'tree') {
      if (kind === 'tree' || kind === 'bush') {
        [523, 659, 784].forEach((note, index) => tone(note, 0.34, { type: 'sine', gain: 0.1, delay: index * 0.07 }));
        tone(1046, 0.3, { type: 'triangle', gain: 0.05, delay: 0.16 });
      } else {
        [784, 1046, 1318].forEach((note, index) => tone(note, 0.28, { type: 'sine', gain: 0.085, delay: index * 0.06 }));
      }
    },
    grow() {
      tone(660, 0.1, { type: 'sine', gain: 0.08 });
      tone(990, 0.16, { type: 'sine', gain: 0.07, delay: 0.08 });
    },
    deny() {
      tone(150, 0.12, { type: 'sawtooth', gain: 0.05, slide: -40 });
    },
    pick() {
      tone(880, 0.06, { type: 'triangle', gain: 0.05 });
    },
    start() {
      [392, 494, 587].forEach((note, index) => tone(note, 0.16, { type: 'sine', gain: 0.09, delay: index * 0.09 }));
    },
    /** The frost: a long fall, an icy shimmer, and a low bed under it. */
    frost() {
      tone(520, 1.4, { type: 'sine', gain: 0.09, slide: -420 });
      tone(1180, 0.5, { type: 'sine', gain: 0.04, delay: 0.12, slide: -380 });
      tone(150, 1.6, { type: 'triangle', gain: 0.07, slide: -70 });
    },
  };
}
