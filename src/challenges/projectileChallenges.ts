import type { Challenge } from '../types';

export const PROJECTILE_CHALLENGES: Challenge[] = [
  {
    id: 'proj-001',
    module: 'projectile',
    title: 'First Shot',
    description: 'Hit the target at 8 meters.',
    difficulty: 'beginner',
    successCriteria: 'Land within 0.5m of target',
    hints: [
      'Try angles between 30° and 60°.',
      'A higher angle goes further… up to a point.',
      'Around 41° should get you to 8 meters.',
    ],
    conceptTaught: 'Range depends on launch angle.',
  },
  {
    id: 'proj-002',
    module: 'projectile',
    title: 'Maximum Range',
    description: 'Find the angle that lands farthest from you.',
    difficulty: 'beginner',
    successCriteria: 'Achieve range > 14m',
    hints: [
      'Think about symmetry — halfway between flat and straight up.',
      'The magic angle is exactly between 0° and 90°.',
      '45° is the answer. Now feel it with your body!',
    ],
    conceptTaught: 'Maximum range occurs at 45° on flat ground.',
  },
  {
    id: 'proj-003',
    module: 'projectile',
    title: 'Two Paths, Same End',
    description: 'Hit the 10m target using two different angles.',
    difficulty: 'intermediate',
    successCriteria: 'Two shots land within 0.5m of 10m, angles differ by ≥ 15°',
    hints: [
      'Complementary angles share the same range.',
      'If 30° reaches 10m, what other angle also reaches 10m?',
      'Try 30° and 60°. They are mirrors of each other: sin(2×30°) = sin(2×60°).',
    ],
    conceptTaught: 'sin(2θ) = sin(2(90°−θ)) — complementary angles produce equal range.',
  },
  {
    id: 'proj-004',
    module: 'projectile',
    title: 'Sniper Shot',
    description: 'Hit the small target at exactly 12 meters.',
    difficulty: 'advanced',
    successCriteria: 'Land within 0.25m of 12m',
    hints: [
      'Fine control: small angle adjustments matter a lot near maximum range.',
      'Use the live range display to dial in your angle precisely.',
    ],
    conceptTaught: 'Precise angle control near 45° has diminishing returns on range.',
  },
];
