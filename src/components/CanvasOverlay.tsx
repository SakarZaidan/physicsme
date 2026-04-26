import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

export interface CanvasOverlayHandle {
  getContext: () => CanvasRenderingContext2D | null;
  getCanvas: () => HTMLCanvasElement | null;
}

export const CanvasOverlay = forwardRef<CanvasOverlayHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useImperativeHandle(ref, () => ({
    getContext: () => canvasRef.current?.getContext('2d') ?? null,
    getCanvas: () => canvasRef.current,
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
});

CanvasOverlay.displayName = 'CanvasOverlay';
