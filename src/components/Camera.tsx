import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { PoseService } from '../services/PoseService';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

interface CameraProps {
  onPoseDetected: (result: PoseLandmarkerResult, timestamp: number) => void;
  onReady?: () => void;
  onLoadingChange?: (loading: boolean) => void;
}

export function Camera({ onPoseDetected, onReady, onLoadingChange }: CameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const poseServiceRef = useRef<PoseService | null>(null);
  const animationFrameRef = useRef<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function setup() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: CANVAS_WIDTH },
            height: { ideal: CANVAS_HEIGHT },
            facingMode: 'user',
          },
        });

        if (!mounted || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const service = new PoseService();
        await service.initialize();
        poseServiceRef.current = service;

        if (!mounted) return;
        setLoading(false);
        onLoadingChange?.(false);
        onReady?.();

        let lastTimestamp = -1;
        const detectLoop = () => {
          if (!mounted || !videoRef.current || !poseServiceRef.current) return;

          const ts = performance.now();
          if (ts !== lastTimestamp && videoRef.current.readyState >= 2) {
            const result = poseServiceRef.current.detect(videoRef.current, ts);
            if (result) onPoseDetected(result, ts);
            lastTimestamp = ts;
          }
          animationFrameRef.current = requestAnimationFrame(detectLoop);
        };
        detectLoop();
      } catch (err) {
        console.error('Camera setup failed:', err);
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Failed to access camera');
          setLoading(false);
          onLoadingChange?.(false);
        }
      }
    }

    setup();

    return () => {
      mounted = false;
      cancelAnimationFrame(animationFrameRef.current);
      poseServiceRef.current?.dispose();
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black/90">
        <div className="max-w-md text-center p-8 border border-red-500/30 rounded-2xl bg-red-500/5">
          <div className="text-4xl mb-4">📷</div>
          <h2 className="text-xl font-bold mb-2 text-red-400">Camera Error</h2>
          <p className="text-sm opacity-70 text-gray-300">{error}</p>
          <p className="text-xs mt-3 opacity-50">Allow camera access and reload the page.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }}
        playsInline
        muted
      />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90">
          <div className="text-center">
            <div className="relative w-16 h-16 mx-auto mb-6">
              <div className="absolute inset-0 rounded-full border-2 border-pink-500/20 animate-ping" />
              <div className="absolute inset-2 rounded-full border-2 border-t-pink-500 border-pink-500/20 animate-spin" />
            </div>
            <p className="text-sm font-mono opacity-60 mb-1">Loading pose model...</p>
            <p className="text-xs opacity-30">~2–3 seconds on first load</p>
          </div>
        </div>
      )}
    </>
  );
}
