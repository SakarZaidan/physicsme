import type { Challenge } from '../types';

export const PENDULUM_CHALLENGES: Challenge[] = [
  {
    id: 'pend-001',
    module: 'pendulum',
    title: 'Find Your Beat',
    description: 'Swing at exactly 1 Hz (one full cycle per second).',
    difficulty: 'beginner',
    successCriteria: 'Frequency within 0.1 Hz of 1 Hz for 3+ seconds',
    hints: [
      'Count your swings: one full left-right-left = 1 Hz.',
      'A metronome at 60 BPM = 1 Hz. Try counting "one-one-one".',
    ],
    conceptTaught: 'Frequency measures how many cycles occur per second.',
  },
  {
    id: 'pend-002',
    module: 'pendulum',
    title: 'Amplitude Independence',
    description: 'Swing wide, then swing small. Watch what happens to the period.',
    difficulty: 'beginner',
    successCriteria: 'Measure frequency at amplitude > 0.3 rad AND < 0.1 rad',
    hints: [
      'Does the frequency change when you swing wider?',
      'For small angles, the period is independent of amplitude — this is the SHM principle.',
    ],
    conceptTaught: 'Period T = 2π√(L/g) — independent of amplitude for small angles.',
  },
  {
    id: 'pend-003',
    module: 'pendulum',
    title: 'Match the Target',
    description: 'Match the target frequency of 0.8 Hz shown on screen.',
    difficulty: 'intermediate',
    successCriteria: 'Hold frequency within 0.05 Hz of 0.8 Hz for 4+ seconds',
    hints: [
      'Slow down your swing compared to 1 Hz.',
      'Think: slightly less than one cycle per second.',
    ],
    conceptTaught: 'Frequency control through conscious muscle memory.',
  },
];
