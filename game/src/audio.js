// Tiny synthesized sound effects (Web Audio, no files, no network): a blip for a caught
// shard, a thud for a kill, a low boom for a hit, a chime for a wave. Created lazily on the
// first user gesture, so the title screen stays silent until play starts.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slide) {
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() {
      ensure();
    },
    catch(combo) {
      tone(520 + Math.min(combo, 12) * 36, 0.12, 'sine', 0.12);
    },
    kill() {
      tone(220, 0.14, 'square', 0.08, 90);
    },
    hit() {
      tone(160, 0.35, 'sawtooth', 0.16, 45);
    },
    power() {
      tone(660, 0.1, 'sine', 0.12);
      setTimeout(() => tone(990, 0.16, 'sine', 0.12), 90);
    },
    wave() {
      tone(392, 0.12, 'triangle', 0.12);
      setTimeout(() => tone(523, 0.18, 'triangle', 0.12), 110);
    },
    over() {
      tone(330, 0.25, 'triangle', 0.12, 110);
      setTimeout(() => tone(220, 0.4, 'triangle', 0.12, 82), 220);
    },
  };
}
