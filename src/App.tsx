import { useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { ProjectileScene } from './components/ProjectileScene';
import { PendulumScene } from './components/PendulumScene';
import { WaveScene } from './components/WaveScene';
import type { ModuleId } from './types';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId | null>(null);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      {!activeModule && <Dashboard onSelect={setActiveModule} />}

      {activeModule === 'projectile' && <ProjectileScene />}
      {activeModule === 'pendulum'   && <PendulumScene />}
      {activeModule === 'wave'       && <WaveScene />}

      {activeModule && (
        <button
          onClick={() => setActiveModule(null)}
          className="absolute top-6 left-6 z-50 flex items-center gap-1.5 text-xs font-mono opacity-40 hover:opacity-100 transition-opacity pointer-events-auto bg-black/40 backdrop-blur-sm px-3 py-2 rounded-lg border border-white/10"
        >
          ← back
        </button>
      )}
    </div>
  );
}
