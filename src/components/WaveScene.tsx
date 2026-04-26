import { useCallback, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './Camera';
import { CanvasOverlay } from './CanvasOverlay';
import type { CanvasOverlayHandle } from './CanvasOverlay';
import { ChallengeCard } from './ChallengeCard';
import { LandmarkProcessor } from '../engine/LandmarkProcessor';
import { Renderer } from '../engine/Renderer';
import { WaveModule } from '../modules/WaveModule';
import { TutorService } from '../services/TutorService';
import { WAVE_CHALLENGES } from '../challenges/waveChallenges';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';
import type { ChallengeAttempt } from '../types';

const TUTOR = new TutorService(import.meta.env.VITE_GEMINI_API_KEY ?? '');
const WAVE_SPEED = 200;

export function WaveScene() {
  const canvasRef    = useRef<CanvasOverlayHandle>(null);
  const processorRef = useRef(new LandmarkProcessor('right'));
  const posHistRef   = useRef<{ y: number; t: number }[]>([]);
  const startTimeRef = useRef<number | null>(null);

  const [challengeIdx, setChallengeIdx] = useState(0);
  const [attempts, setAttempts]         = useState(0);
  const [hintIdx, setHintIdx]           = useState(-1);
  const [isSuccess, setIsSuccess]       = useState(false);
  const [aiHint, setAiHint]             = useState('');
  const [aiLoading, setAiLoading]       = useState(false);
  const [stats, setStats]               = useState({ freq: 0, amplitude: 0, wavelength: 0 });
  const successTimerRef                 = useRef<number | null>(null);
  const holdStartRef                    = useRef<number | null>(null);
  const attemptsHistory                 = useRef<ChallengeAttempt[]>([]);

  const challenge = WAVE_CHALLENGES[challengeIdx];

  const checkSuccess = (freq: number, amplitude: number): boolean => {
    switch (challenge.id) {
      case 'wave-001': return amplitude > 30;
      case 'wave-002': return freq > 2;
      case 'wave-003': return freq < 1 || freq > 2;
      default: return false;
    }
  };

  const handleAIHint = async () => {
    setAiLoading(true);
    try {
      const hint = await TUTOR.getFeedback(challenge, attemptsHistory.current);
      setAiHint(hint);
    } finally {
      setAiLoading(false);
    }
  };

  const handlePose = useCallback((result: PoseLandmarkerResult, timestamp: number) => {
    const ctx = canvasRef.current?.getContext();
    if (!ctx) return;
    const renderer = new Renderer(ctx);
    renderer.clear();

    if (!startTimeRef.current) startTimeRef.current = timestamp;
    const t = (timestamp - startTimeRef.current) / 1000;

    if (result.landmarks.length === 0) return;

    const pose = processorRef.current.process(
      result.landmarks[0],
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
      timestamp
    );

    if (!pose.isVisible || !pose.wrist) return;

    // Accumulate position history (1 second window)
    posHistRef.current.push({ y: pose.wrist.y, t: timestamp });
    const cutoff = timestamp - 1000;
    posHistRef.current = posHistRef.current.filter((p) => p.t > cutoff);

    const amplitude = WaveModule.velocityToAmplitude(pose.wristVelocity, 90);
    const frequency = WaveModule.estimateFrequency(posHistRef.current);
    const wavelength = frequency > 0.1 ? WAVE_SPEED / frequency : 300;

    // Arm skeleton
    if (pose.shoulder && pose.elbow) {
      renderer.drawLine(pose.shoulder, pose.elbow, 'rgba(255,209,102,0.6)', 3);
      renderer.drawLine(pose.elbow, pose.wrist, 'rgba(255,209,102,0.6)', 3);
      renderer.drawCircle(pose.shoulder, 6, '#ffd166');
    }
    renderer.drawCircle(pose.wrist, 10, '#06d6a0', true);

    // Wave propagating to the right
    const wavePath = WaveModule.computeWavePath(
      pose.wrist,
      t,
      frequency > 0 ? frequency : 0.5,
      Math.max(amplitude, 10),
      wavelength,
      CANVAS_WIDTH - pose.wrist.x,
      'right'
    );
    renderer.drawPath(wavePath, '#06d6a0', 2.5);

    // Wave propagating left (echo / reflection effect)
    const leftPath = WaveModule.computeWavePath(
      pose.wrist,
      t,
      frequency > 0 ? frequency : 0.5,
      Math.max(amplitude, 10) * 0.5,
      wavelength,
      pose.wrist.x,
      'left'
    );
    renderer.drawPath(leftPath, 'rgba(6,214,160,0.3)', 1.5);

    // Wavelength indicator
    if (frequency > 0.2) {
      const wx1 = pose.wrist.x;
      const wx2 = pose.wrist.x + wavelength;
      if (wx2 < CANVAS_WIDTH) {
        renderer.drawLine(
          { x: wx1, y: pose.wrist.y + 40 },
          { x: wx2, y: pose.wrist.y + 40 },
          'rgba(6,214,160,0.4)',
          1
        );
        renderer.drawText('λ', { x: (wx1 + wx2) / 2, y: pose.wrist.y + 58 }, { color: 'rgba(6,214,160,0.7)', size: 14, align: 'center' });
      }
    }

    setStats({ freq: frequency, amplitude, wavelength });

    // Success check
    const ok = checkSuccess(frequency, amplitude);
    if (ok) {
      if (!holdStartRef.current) holdStartRef.current = timestamp;
      const held = (timestamp - holdStartRef.current) / 1000;
      if (held >= 2 && !isSuccess) {
        setIsSuccess(true);
        attemptsHistory.current.push({
          challengeId: challenge.id,
          parameters: { freq: frequency, amplitude },
          result: { freq: frequency, amplitude, wavelength },
          success: true,
          timestamp: Date.now(),
        });
        if (successTimerRef.current) clearTimeout(successTimerRef.current);
        successTimerRef.current = window.setTimeout(() => {
          setIsSuccess(false);
          setAttempts(0);
          setHintIdx(-1);
          setAiHint('');
          setChallengeIdx((i) => Math.min(i + 1, WAVE_CHALLENGES.length - 1));
          holdStartRef.current = null;
        }, 2500);
      }
    } else {
      holdStartRef.current = null;
    }
  }, [challenge.id, isSuccess]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Camera onPoseDetected={handlePose} />
      <CanvasOverlay ref={canvasRef} />

      {/* HUD */}
      <div className="absolute top-6 right-6 bg-black/70 backdrop-blur-sm border border-white/10 rounded-xl p-4 font-mono text-sm min-w-[200px]">
        <div className="text-[10px] uppercase tracking-widest opacity-40 mb-3">Live Stats</div>
        <div className="space-y-1.5">
          <div>f = <span className="text-cyan-400 font-semibold">{stats.freq.toFixed(2)} Hz</span></div>
          <div>A = <span className="text-yellow-400">{stats.amplitude.toFixed(0)} px</span></div>
          <div>λ = <span className="text-pink-400">{stats.wavelength.toFixed(0)} px</span></div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/10 text-[11px] opacity-40 leading-relaxed">
          v = f·λ<br />
          y = A·sin(2π(x/λ − ft))
        </div>
      </div>

      {/* Challenge progress */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex gap-2">
        {WAVE_CHALLENGES.map((c, i) => (
          <div
            key={c.id}
            className={`h-1.5 rounded-full transition-all ${
              i < challengeIdx ? 'w-6 bg-cyan-400' :
              i === challengeIdx ? 'w-8 bg-cyan-400' :
              'w-6 bg-white/20'
            }`}
          />
        ))}
      </div>

      <ChallengeCard
        challenge={challenge}
        attempts={attempts}
        hintIndex={hintIdx}
        onShowHint={() => setHintIdx((h) => Math.min(h + 1, challenge.hints.length - 1))}
        onRequestAIHint={handleAIHint}
        aiHint={aiHint}
        aiLoading={aiLoading}
        isSuccess={isSuccess}
      />
    </>
  );
}
