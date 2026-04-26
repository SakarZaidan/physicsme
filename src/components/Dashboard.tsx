import type { ModuleId } from '../types';

interface ModuleCard {
  id: ModuleId;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  accent: string;
  border: string;
}

const MODULES: ModuleCard[] = [
  {
    id: 'projectile',
    title: 'Projectile Motion',
    subtitle: 'Module 01',
    description: 'Launch virtual projectiles with your arm. Discover how angle shapes parabolic trajectories.',
    icon: '🎯',
    accent: 'from-pink-500/15 to-orange-500/10',
    border: 'hover:border-pink-500/50',
  },
  {
    id: 'pendulum',
    title: 'Simple Harmonic Motion',
    subtitle: 'Module 02',
    description: 'Swing your arm to drive a pendulum. Feel the relationship between period and amplitude.',
    icon: '⏱',
    accent: 'from-yellow-400/15 to-amber-500/10',
    border: 'hover:border-yellow-400/50',
  },
  {
    id: 'wave',
    title: 'Waves & Interference',
    subtitle: 'Module 03',
    description: 'Generate waves with your hand. Visualize frequency, amplitude, and superposition.',
    icon: '〰️',
    accent: 'from-cyan-400/15 to-blue-500/10',
    border: 'hover:border-cyan-400/50',
  },
];

export function Dashboard({ onSelect }: { onSelect: (id: ModuleId) => void }) {
  return (
    <div className="absolute inset-0 bg-[#0a0a0f] flex flex-col items-center justify-center p-8 overflow-auto">
      <div className="max-w-5xl w-full">
        <header className="mb-14">
          <p className="text-xs uppercase tracking-[0.35em] opacity-40 mb-4 font-mono text-gray-400">
            PhysicsMe // v1.0 — Body-Based Learning
          </p>
          <h1
            className="text-5xl md:text-7xl font-bold leading-[0.9] mb-5"
            style={{ fontFamily: '"Space Grotesk", sans-serif', letterSpacing: '-0.02em' }}
          >
            Your body{' '}
            <em className="not-italic text-pink-400">is</em>
            <br />
            the experiment.
          </h1>
          <p className="text-lg opacity-50 max-w-xl leading-relaxed">
            Three physics modules. One webcam. Zero abstractions between you and the equations.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {MODULES.map((m) => (
            <button
              key={m.id}
              onClick={() => onSelect(m.id)}
              className={`group relative text-left p-6 rounded-2xl border border-white/8 bg-gradient-to-br ${m.accent} ${m.border} transition-all duration-300 overflow-hidden`}
            >
              <div className="text-3xl mb-4">{m.icon}</div>
              <p className="text-xs font-mono opacity-40 mb-2">{m.subtitle}</p>
              <h2
                className="text-xl font-semibold mb-3"
                style={{ fontFamily: '"Space Grotesk", sans-serif' }}
              >
                {m.title}
              </h2>
              <p className="text-sm opacity-60 leading-relaxed">{m.description}</p>
              <div className="mt-5 text-xs font-mono opacity-40 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                <span>Begin</span>
                <span className="group-hover:translate-x-1 transition-transform inline-block">→</span>
              </div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-6 opacity-30 text-xs font-mono">
          <span>📷 Webcam required</span>
          <span>•</span>
          <span>🖥 Desktop Chrome recommended</span>
          <span>•</span>
          <span>🤸 Stand ~1.5m from camera</span>
        </div>
      </div>
    </div>
  );
}
