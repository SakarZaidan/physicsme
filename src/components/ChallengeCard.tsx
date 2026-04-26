import type { Challenge } from '../types';

interface Props {
  challenge: Challenge;
  attempts: number;
  hintIndex: number;
  onShowHint: () => void;
  onRequestAIHint?: () => void;
  aiHint?: string;
  aiLoading?: boolean;
  isSuccess?: boolean;
}

const DIFFICULTY_COLORS: Record<string, string> = {
  beginner: 'text-green-400 border-green-500/30 bg-green-500/10',
  intermediate: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
  advanced: 'text-red-400 border-red-500/30 bg-red-500/10',
};

export function ChallengeCard({
  challenge,
  attempts,
  hintIndex,
  onShowHint,
  onRequestAIHint,
  aiHint,
  aiLoading,
  isSuccess,
}: Props) {
  const diffClass = DIFFICULTY_COLORS[challenge.difficulty] ?? '';

  return (
    <div
      className={`absolute bottom-24 left-6 max-w-sm bg-black/75 backdrop-blur-md border rounded-2xl p-5 pointer-events-auto transition-all ${
        isSuccess ? 'border-cyan-500/50 success-flash' : 'border-white/10'
      }`}
    >
      <div className="flex items-start justify-between mb-3 gap-3">
        <h3
          className="font-semibold text-base leading-tight"
          style={{ fontFamily: '"Space Grotesk", sans-serif' }}
        >
          {challenge.title}
        </h3>
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${diffClass}`}>
          {challenge.difficulty}
        </span>
      </div>

      <p className="text-sm opacity-75 mb-3 leading-relaxed">{challenge.description}</p>

      <div className="text-xs font-mono opacity-40 mb-3">
        Attempts: {attempts} — {challenge.successCriteria}
      </div>

      {/* Static hint */}
      {hintIndex >= 0 && challenge.hints[hintIndex] && !aiHint && (
        <div className="text-xs bg-yellow-500/10 border border-yellow-500/25 rounded-lg p-3 mb-3 leading-relaxed">
          💡 {challenge.hints[hintIndex]}
        </div>
      )}

      {/* AI hint */}
      {aiHint && (
        <div className="text-xs bg-pink-500/10 border border-pink-500/25 rounded-lg p-3 mb-3 leading-relaxed">
          🤖 {aiHint}
        </div>
      )}

      {isSuccess && (
        <div className="text-xs bg-cyan-500/15 border border-cyan-500/30 rounded-lg p-3 mb-3 text-cyan-400 font-semibold">
          ✅ Challenge complete! Physics unlocked.
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        {hintIndex < challenge.hints.length - 1 && !aiHint && (
          <button
            onClick={onShowHint}
            className="text-xs font-mono opacity-50 hover:opacity-100 transition-opacity"
          >
            {hintIndex < 0 ? 'Need a hint?' : 'Next hint →'}
          </button>
        )}
        {onRequestAIHint && (
          <button
            onClick={onRequestAIHint}
            disabled={aiLoading}
            className="text-xs font-mono text-pink-400 opacity-70 hover:opacity-100 transition-opacity disabled:opacity-30"
          >
            {aiLoading ? 'Thinking...' : '✨ AI tutor'}
          </button>
        )}
      </div>
    </div>
  );
}
