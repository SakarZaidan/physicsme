import type { Challenge } from '../types';

export const WAVE_CHALLENGES: Challenge[] = [
  {
    id: 'wave-001',
    module: 'wave',
    title: 'Make a Wave',
    description: 'Generate a visible wave with your hand.',
    difficulty: 'beginner',
    successCriteria: 'Amplitude > 30px for 2+ seconds',
    hints: [
      'Move your hand up and down steadily.',
      'Bigger vertical movement = bigger amplitude.',
    ],
    conceptTaught: 'Wave amplitude is the maximum displacement from equilibrium.',
  },
  {
    id: 'wave-002',
    module: 'wave',
    title: 'High Frequency',
    description: 'Generate a wave with frequency greater than 2 Hz.',
    difficulty: 'intermediate',
    successCriteria: 'Frequency > 2 Hz for 2+ seconds',
    hints: [
      'Move your hand faster — more up-down cycles per second.',
      'Two complete up-down motions every second = 2 Hz.',
    ],
    conceptTaught: 'Frequency = number of wave cycles per second.',
  },
  {
    id: 'wave-003',
    module: 'wave',
    title: 'Speed vs Frequency',
    description: 'Observe how wavelength changes as you vary frequency.',
    difficulty: 'advanced',
    successCriteria: 'Generate waves at f < 1 Hz and f > 2 Hz — note wavelength difference',
    hints: [
      'Wave speed v = fλ. If speed is constant and you increase f, what happens to λ?',
      'Faster hand → higher frequency → shorter wavelength.',
    ],
    conceptTaught: 'v = fλ: at constant wave speed, frequency and wavelength are inversely proportional.',
  },
];
