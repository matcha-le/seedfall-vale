// The vale's voice: short WebAudio bleeps made on the spot, no sound files and nothing copied. One
// oscillator and one envelope per sound, quiet enough to leave on.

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
    frost() {
      tone(420, 0.9, { type: 'sine', gain: 0.1, slide: -300 });
      tone(210, 1.1, { type: 'triangle', gain: 0.07, slide: -120, delay: 0.08 });
    },
  };
}
