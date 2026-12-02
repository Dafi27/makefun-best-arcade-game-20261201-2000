// Tiny WebAudio synth: every sound is an oscillator, no audio files. The context is created
// on the first user gesture, so it never blocks loading; in screenshot mode it stays silent.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        context = new AudioContext();
      } catch {
        return null;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(frequency, duration, type, gain, delay) {
    const ctx = ensure();
    if (ctx === null) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  return {
    /** The first gesture unlocks sound; call from any confirm/pointer handler. */
    unlock() {
      ensure();
    },
    catch(multiplier) {
      const base = 620 + multiplier * 60;
      tone(base, 0.12, 'sine', 0.16);
      tone(base * 1.5, 0.16, 'sine', 0.12, 0.05);
    },
    hit() {
      tone(140, 0.28, 'sawtooth', 0.2);
      tone(70, 0.34, 'square', 0.14, 0.02);
    },
    firefly() {
      tone(880, 0.1, 'sine', 0.14);
      tone(1174, 0.1, 'sine', 0.14, 0.07);
      tone(1568, 0.18, 'sine', 0.12, 0.14);
    },
    wave() {
      tone(523, 0.12, 'triangle', 0.14);
      tone(659, 0.12, 'triangle', 0.14, 0.09);
      tone(784, 0.2, 'triangle', 0.14, 0.18);
    },
    over() {
      tone(392, 0.25, 'triangle', 0.16);
      tone(311, 0.25, 'triangle', 0.16, 0.2);
      tone(233, 0.45, 'triangle', 0.16, 0.4);
    },
  };
}
