import { useCallback, useEffect, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './Camera';
import { CanvasOverlay } from './CanvasOverlay';
import type { CanvasOverlayHandle } from './CanvasOverlay';
import { ChallengeCard } from './ChallengeCard';
import { LandmarkProcessor } from '../engine/LandmarkProcessor';
import { Renderer } from '../engine/Renderer';
import { ProjectileModule } from '../modules/ProjectileModule';
import { TutorService } from '../services/TutorService';
import { PROJECTILE_CHALLENGES } from '../challenges/projectileChallenges';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PIXELS_PER_METER } from '../utils/constants';
import { radToDeg } from '../utils/math';
import type { Point, ChallengeAttempt } from '../types';

const GROUND_Y = CANVAS_HEIGHT - 60;
const TUTOR = new TutorService(import.meta.env.VITE_GEMINI_API_KEY ?? '');

export function ProjectileScene() {
  const canvasRef       = useRef<CanvasOverlayHandle>(null);
  const processorRef    = useRef(new LandmarkProcessor('right'));
  const currentAngleRef = useRef(0);
  const launchOriginRef = useRef<Point>({ x: 200, y: 500 });

  const animRef = useRef<{
    trajectory: Point[];
    progress: number;
    isAnimating: boolean;
    landingM: number;
    startOrigin: Point;
  }>({ trajectory: [], progress: 0, isAnimating: false, landingM: 0, startOrigin: { x: 0, y: 0 } });

  const [challengeIdx, setChallengeIdx] = useState(0);
  const [attempts, setAttempts]         = useState(0);
  const [hintIdx, setHintIdx]           = useState(-1);
  const [isSuccess, setIsSuccess]       = useState(false);
  const [aiHint, setAiHint]             = useState('');
  const [aiLoading, setAiLoading]       = useState(false);
  const [stats, setStats]               = useState({ angle: 0, range: 0, height: 0 });
  const attemptsHistory                 = useRef<ChallengeAttempt[]>([]);

  const challenge = PROJECTILE_CHALLENGES[challengeIdx];

  const checkSuccess = (landingM: number, angle: number): boolean => {
    switch (challenge.id) {
      case 'proj-001': return Math.abs(landingM - 8) < 0.5;
      case 'proj-002': return landingM > 14;
      case 'proj-003': {
        const thisOk = Math.abs(landingM - 10) < 0.5;
        if (!thisOk) return false;
        const prevOk = attemptsHistory.current.find(
          (a) =>
            a.challengeId === challenge.id &&
            Math.abs((a.result.landingM ?? 0) - 10) < 0.5 &&
            Math.abs((a.parameters.angleDeg ?? 0) - radToDeg(angle)) > 15
        );
        return !!prevOk;
      }
      case 'proj-004': return Math.abs(landingM - 12) < 0.25;
      default: return false;
    }
  };

  const launchProjectile = useCallback(() => {
    if (animRef.current.isAnimating) return;
    const origin = launchOriginRef.current;
    const angle  = currentAngleRef.current;
    const trajectory = ProjectileModule.computeTrajectory({ launchOrigin: origin, launchAngle: angle });
    const landingM   = ProjectileModule.computeRange(angle);

    animRef.current = {
      trajectory,
      progress: 0,
      isAnimating: true,
      landingM,
      startOrigin: { ...origin },
    };

    setAttempts((a) => a + 1);

    const success = checkSuccess(landingM, angle);
    attemptsHistory.current.push({
      challengeId: challenge.id,
      parameters: { angleDeg: radToDeg(angle), launchVelocity: 12 },
      result: { landingM },
      success,
      timestamp: Date.now(),
    });

    if (success) {
      setTimeout(() => {
        setIsSuccess(true);
        setTimeout(() => {
          setIsSuccess(false);
          setAttempts(0);
          setHintIdx(-1);
          setAiHint('');
          setChallengeIdx((i) => Math.min(i + 1, PROJECTILE_CHALLENGES.length - 1));
        }, 2000);
      }, 800);
    }
  }, [challenge.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') { e.preventDefault(); launchProjectile(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [launchProjectile]);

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

    // Ground line
    renderer.drawLine(
      { x: 0, y: GROUND_Y },
      { x: CANVAS_WIDTH, y: GROUND_Y },
      'rgba(255,255,255,0.12)',
      1
    );

    // Distance ruler ticks
    const origin = launchOriginRef.current;
    for (let m = 2; m <= 16; m += 2) {
      const tx = origin.x + m * PIXELS_PER_METER;
      if (tx > CANVAS_WIDTH) break;
      renderer.drawLine({ x: tx, y: GROUND_Y - 6 }, { x: tx, y: GROUND_Y + 6 }, 'rgba(255,255,255,0.2)', 1);
      renderer.drawText(`${m}m`, { x: tx, y: GROUND_Y + 18 }, { color: 'rgba(255,255,255,0.3)', size: 11, align: 'center' });
    }

    // Current challenge target
    const targetM = challenge.id === 'proj-001' ? 8 :
                    challenge.id === 'proj-002' ? 14.7 :
                    challenge.id === 'proj-003' ? 10 : 12;
    const targetX = origin.x + targetM * PIXELS_PER_METER;
    if (targetX < CANVAS_WIDTH) {
      renderer.drawCircle({ x: targetX, y: GROUND_Y }, 14, 'rgba(6,214,160,0.25)');
      renderer.drawCircle({ x: targetX, y: GROUND_Y }, 8, '#06d6a0', true);
      renderer.drawText(`${targetM}m`, { x: targetX, y: GROUND_Y - 22 }, { color: '#06d6a0', size: 14, align: 'center' });
    }

    // Pose processing
    if (result.landmarks.length > 0) {
      const pose = processorRef.current.process(
        result.landmarks[0],
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        timestamp
      );

      if (pose.isVisible && pose.shoulder && pose.elbow && pose.wrist) {
        launchOriginRef.current = pose.wrist;
        currentAngleRef.current = pose.armAngle;

        // Arm skeleton
        renderer.drawLine(pose.shoulder, pose.elbow, '#ffd166', 4, true);
        renderer.drawLine(pose.elbow, pose.wrist, '#ffd166', 4, true);
        renderer.drawCircle(pose.shoulder, 7, '#ffd166', true);
        renderer.drawCircle(pose.elbow, 5, '#ffd166');
        renderer.drawCircle(pose.wrist, 12, '#ef476f', true);

        // Angle arc at shoulder
        const angleDeg = radToDeg(pose.armAngle);
        if (angleDeg > 0) {
          renderer.drawAngleArc(pose.shoulder, 36, pose.armAngle, 'rgba(255,209,102,0.5)');
        }

        // Preview trajectory (dashed) when not animating
        if (!animRef.current.isAnimating) {
          const preview = ProjectileModule.computeTrajectory({
            launchOrigin: pose.wrist,
            launchAngle: pose.armAngle,
          });
          renderer.drawPath(preview, 'rgba(255,209,102,0.3)', 2, true);
        }

        const range  = ProjectileModule.computeRange(pose.armAngle);
        const height = ProjectileModule.computeMaxHeight(pose.armAngle);
        setStats({ angle: angleDeg, range, height });
      }
    }

    // Animate active projectile
    const anim = animRef.current;
    if (anim.isAnimating && anim.trajectory.length > 0) {
      anim.progress = Math.min(1, anim.progress + 0.018);
      const idx = Math.floor(anim.progress * (anim.trajectory.length - 1));
      const trail = anim.trajectory.slice(0, idx + 1);

      renderer.drawFadingTrail(trail, '#ffd166', 5);
      const ball = anim.trajectory[idx];
      renderer.drawCircle(ball, 11, '#ef476f', true);

      if (anim.progress >= 1) {
        anim.isAnimating = false;
        // Landing splash
        const landX = anim.trajectory[anim.trajectory.length - 1].x;
        renderer.drawCircle({ x: landX, y: GROUND_Y }, 20, 'rgba(239,71,111,0.2)');
        renderer.drawCircle({ x: landX, y: GROUND_Y }, 6, '#ef476f', true);
      }
    }
  }, [challenge.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Camera onPoseDetected={handlePose} />
      <CanvasOverlay ref={canvasRef} />

      {/* HUD */}
      <div className="absolute top-6 right-6 bg-black/70 backdrop-blur-sm border border-white/10 rounded-xl p-4 font-mono text-sm min-w-[200px]">
        <div className="text-[10px] uppercase tracking-widest opacity-40 mb-3">Live Stats</div>
        <div className="space-y-1.5">
          <div>
            θ = <span className="text-yellow-400 font-semibold">{stats.angle.toFixed(1)}°</span>
          </div>
          <div>
            Range = <span className="text-pink-400">{stats.range.toFixed(2)} m</span>
          </div>
          <div>
            Max H = <span className="text-blue-400">{stats.height.toFixed(2)} m</span>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-white/10 text-[11px] opacity-40 leading-relaxed">
          x = v₀·cos(θ)·t<br />
          y = v₀·sin(θ)·t − ½gt²
        </div>
      </div>

      {/* Challenge progress */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex gap-2">
        {PROJECTILE_CHALLENGES.map((c, i) => (
          <div
            key={c.id}
            className={`h-1.5 rounded-full transition-all ${
              i < challengeIdx ? 'w-6 bg-cyan-400' :
              i === challengeIdx ? 'w-8 bg-pink-400' :
              'w-6 bg-white/20'
            }`}
          />
        ))}
      </div>

      {/* Challenge card */}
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

      {/* Launch button */}
      <button
        onClick={launchProjectile}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 px-8 py-3 bg-pink-500 hover:bg-pink-600 active:scale-95 text-white font-semibold rounded-full shadow-lg shadow-pink-500/30 transition-all pointer-events-auto"
        style={{ fontFamily: '"Space Grotesk", sans-serif' }}
      >
        LAUNCH  <span className="opacity-50 text-sm font-normal ml-2">(or SPACE)</span>
      </button>
    </>
  );
}
