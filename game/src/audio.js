// Tiny, original notes made from oscillators. The garden never fetches audio.
const NOTES = {
  plant: [330, 440], water: [740, 510, 830], harvest: [523, 659, 784],
  pest: [370, 220, 160], coin: [880, 1175, 1568],
  season: [392, 494, 587, 784, 988], dawn: [392, 523, 659],
};

export function createAudio() {
  let context = null;
  let muted = false;
  return {
    get muted() { return muted; },
    unlock() {
      try {
        if (!context) context = new (window.AudioContext || window.webkitAudioContext)();
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch { /* The complete game also works when the browser has no audio output. */ }
    },
    toggle() { muted = !muted; return muted; },
    play(name) {
      if (muted || !context || context.state !== 'running') return;
      const notes = NOTES[name] || NOTES.plant;
      const start = context.currentTime;
      notes.forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const at = start + index * (name === 'water' ? 0.045 : 0.075);
        oscillator.type = name === 'water' ? 'sine' : name === 'pest' ? 'triangle' : 'sine';
        oscillator.frequency.setValueAtTime(frequency, at);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * (name === 'water' ? 0.62 : 1.015), at + 0.17);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(name === 'water' ? 0.035 : 0.055, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(at);
        oscillator.stop(at + 0.27);
      });
    },
  };
}
