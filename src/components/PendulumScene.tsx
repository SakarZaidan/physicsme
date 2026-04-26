import { useCallback, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './Camera';
import { CanvasOverlay } from './CanvasOverlay';
import type { CanvasOverlayHandle } from './CanvasOverlay';
import { ChallengeCard } from './ChallengeCard';
import { LandmarkProcessor } from '../engine/LandmarkProcessor';
import { Renderer } from '../engine/Renderer';
import { PendulumModule } from '../modules/PendulumModule';
import type { PendulumSample } from '../modules/PendulumModule';
import { TutorService } from '../services/TutorService';
import { PENDULUM_CHALLENGES } from '../challenges/pendulumChallenges';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PENDULUM_WINDOW_SIZE } from '../utils/constants';
import { radToDeg } from '../utils/math';
import type { ChallengeAttempt } from '../types';

const TUTOR = new TutorService(import.meta.env.VITE_GEMINI_API_KEY ?? '');
const PENDULUM_LENGTH = 220;

export function PendulumScene() {
  const canvasRef    = useRef<CanvasOverlayHandle>(null);
  const processorRef = useRef(new LandmarkProcessor('right'));
  const samplesRef   = useRef<PendulumSample[]>([]);
  const graphRef     = useRef<{ t: number; angle: number }[]>([]);
  const timeRef      = useRef(0);

  const [challengeIdx, setChallengeIdx] = useState(0);
  const [attempts, setAttempts]         = useState(0);
  const [hintIdx, setHintIdx]           = useState(-1);
  const [isSuccess, setIsSuccess]       = useState(false);
  const [aiHint, setAiHint]             = useState('');
  const [aiLoading, setAiLoading]       = useState(false);
  const [stats, setStats]               = useState({ freq: 0, period: 0, amplitude: 0 });
  const successTimerRef                 = useRef<number | null>(null);
  const attemptsHistory                 = useRef<ChallengeAttempt[]>([]);
  const holdStartRef                    = useRef<number | null>(null);

  const challenge = PENDULUM_CHALLENGES[challengeIdx];

  const checkSuccess = (freq: number, amplitude: number): boolean => {
    switch (challenge.id) {
      case 'pend-001': return Math.abs(freq - 1) <= 0.1;
      case 'pend-002': return amplitude > 0.3 || amplitude < 0.1;
      case 'pend-003': return Math.abs(freq - 0.8) <= 0.05;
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

    timeRef.current = timestamp / 1000;

    if (result.landmarks.length === 0) return;

    const pose = processorRef.current.process(
      result.landmarks[0],
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
      timestamp
    );

    if (!pose.isVisible || !pose.shoulder || !pose.wrist) return;

    // Arm
    renderer.drawLine(pose.shoulder, pose.elbow!, '#ffd166', 3, true);
    renderer.drawLine(pose.elbow!, pose.wrist, '#ffd166', 3, true);
    renderer.drawCircle(pose.shoulder, 7, '#ffd166', true);
    renderer.drawCircle(pose.wrist, 10, '#ffd166', true);

    // Accumulate angle samples
    const sample: PendulumSample = { angle: pose.armAngle, timestamp };
    samplesRef.current.push(sample);
    if (samplesRef.current.length > PENDULUM_WINDOW_SIZE) {
      samplesRef.current.shift();
    }

    // Accumulate graph data (2 seconds)
    graphRef.current.push({ t: timestamp, angle: pose.armAngle });
    const cutoff = timestamp - 2000;
    graphRef.current = graphRef.current.filter((p) => p.t > cutoff);

    const freq      = PendulumModule.estimateFrequency(samplesRef.current);
    const amplitude = PendulumModule.estimateAmplitude(samplesRef.current);

    // Virtual pendulum hanging from shoulder
    const pivot    = { ...pose.shoulder };
    const bobAngle = pose.armAngle - Math.PI / 2;
    const bob      = PendulumModule.bobPosition(pivot, PENDULUM_LENGTH, bobAngle);

    renderer.drawLine(pivot, bob, 'rgba(255,255,255,0.4)', 2);
    renderer.drawCircle(bob, 16, '#06d6a0', true);

    // Oscillation graph (bottom panel)
    const graphX  = 20;
    const graphY  = CANVAS_HEIGHT - 120;
    const graphW  = 400;
    const graphH  = 80;
    renderer.fillRect(graphX, graphY, graphW, graphH, '#000000', 0.4);
    renderer.drawLine({ x: graphX, y: graphY + graphH / 2 }, { x: graphX + graphW, y: graphY + graphH / 2 }, 'rgba(255,255,255,0.15)', 1);

    if (graphRef.current.length > 2) {
      const now = timestamp;
      const windowMs = 2000;
      const points = graphRef.current.map((p) => ({
        x: graphX + ((p.t - (now - windowMs)) / windowMs) * graphW,
        y: graphY + graphH / 2 - (p.angle * graphH * 0.4),
      }));
      renderer.drawPath(points, '#06d6a0', 2);
    }

    renderer.drawText('Angle vs time', { x: graphX + 4, y: graphY + 12 }, { color: 'rgba(255,255,255,0.3)', size: 11 });

    setStats({ freq, period: freq > 0 ? 1 / freq : 0, amplitude });

    // Success check: hold target for 3 seconds
    const ok = checkSuccess(freq, amplitude);
    if (ok && freq > 0) {
      if (!holdStartRef.current) holdStartRef.current = timestamp;
      const held = (timestamp - holdStartRef.current) / 1000;
      if (held >= 3 && !isSuccess) {
        setIsSuccess(true);
        attemptsHistory.current.push({
          challengeId: challenge.id,
          parameters: { freq },
          result: { freq, amplitude },
          success: true,
          timestamp: Date.now(),
        });
        if (successTimerRef.current) clearTimeout(successTimerRef.current);
        successTimerRef.current = window.setTimeout(() => {
          setIsSuccess(false);
          setAttempts(0);
          setHintIdx(-1);
          setAiHint('');
          setChallengeIdx((i) => Math.min(i + 1, PENDULUM_CHALLENGES.length - 1));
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
          <div>f = <span className="text-yellow-400 font-semibold">{stats.freq.toFixed(2)} Hz</span></div>
          <div>T = <span className="text-pink-400">{stats.period.toFixed(2)} s</span></div>
          <div>A = <span className="text-cyan-400">{radToDeg(stats.amplitude).toFixed(1)}°</span></div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/10 text-[11px] opacity-40 leading-relaxed">
          T = 2π√(L/g)<br />
          f = 1/T
        </div>
        {/* Target frequency indicator for challenge 3 */}
        {challenge.id === 'pend-003' && (
          <div className="mt-3 pt-3 border-t border-white/10">
            <div className="text-[11px] opacity-50 mb-1">Target: 0.8 Hz</div>
            <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 rounded-full transition-all"
                style={{ width: `${Math.min(100, (stats.freq / 2) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Challenge progress */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex gap-2">
        {PENDULUM_CHALLENGES.map((c, i) => (
          <div
            key={c.id}
            className={`h-1.5 rounded-full transition-all ${
              i < challengeIdx ? 'w-6 bg-cyan-400' :
              i === challengeIdx ? 'w-8 bg-yellow-400' :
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
