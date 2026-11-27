import { ref } from 'vue';

export const cardSoundOn = ref(true);
let context: AudioContext | undefined;
type Cue = 'deal' | 'lift' | 'clip' | 'return' | 'trade';

export function playCardSound(cue: Cue) {
  if (!cardSoundOn.value || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    const audio = context, now = audio.currentTime;
    function tone(wave: OscillatorType, notes: number[], duration: number, volume: number, delay = 0) {
      const oscillator = audio.createOscillator(), gain = audio.createGain(), start = now + delay;
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(notes[0]!, start);
      notes.slice(1).forEach((hz, i) => oscillator.frequency.exponentialRampToValueAtTime(hz, start + duration * (i + 1) / (notes.length - 1)));
      gain.gain.setValueAtTime(.001, start);
      gain.gain.linearRampToValueAtTime(volume, start + .012);
      gain.gain.exponentialRampToValueAtTime(.001, start + duration);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    }
    switch (cue) {
      case 'deal': tone('sine', [190, 130, 460], .22, .11); break;
      case 'lift': tone('sine', [360, 520], .08, .045); break;
      case 'clip':
        tone('triangle', [680, 240], .06, .09);
        tone('sine', [295, 248], .28, .06, .015);
        break;
      case 'return': tone('sine', [320, 195, 255], .25, .06); break;
      case 'trade': [523.25, 659.25, 783.99].forEach((hz, i) => tone('triangle', [hz], .28, .085, i * .065)); break;
    }
  } catch { /* Audio device availability does not affect the card operation. */ }
}
