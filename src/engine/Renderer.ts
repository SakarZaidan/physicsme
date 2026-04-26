import type { Point } from '../types';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  constructor(ctx: CanvasRenderingContext2D) { this.ctx = ctx; }

  clear() {
    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
  }

  drawCircle(p: Point, radius: number, color: string, glow = false) {
    if (glow) {
      this.ctx.shadowBlur = 24;
      this.ctx.shadowColor = color;
    }
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    this.ctx.fillStyle = color;
    this.ctx.fill();
    if (glow) this.ctx.shadowBlur = 0;
  }

  drawRing(p: Point, radius: number, color: string, width = 2) {
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }

  drawLine(a: Point, b: Point, color: string, width = 2, glow = false) {
    if (glow) {
      this.ctx.shadowBlur = 12;
      this.ctx.shadowColor = color;
    }
    this.ctx.beginPath();
    this.ctx.moveTo(a.x, a.y);
    this.ctx.lineTo(b.x, b.y);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
    if (glow) this.ctx.shadowBlur = 0;
  }

  drawPath(points: Point[], color: string, width = 2, dashed = false) {
    if (points.length < 2) return;
    this.ctx.save();
    if (dashed) this.ctx.setLineDash([8, 6]);
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
    this.ctx.restore();
  }

  drawFadingTrail(points: Point[], color: string, maxWidth = 6) {
    if (points.length < 2) return;
    for (let i = 1; i < points.length; i++) {
      const t = i / points.length;
      this.ctx.globalAlpha = t * 0.9;
      this.ctx.lineWidth = t * maxWidth;
      this.ctx.strokeStyle = color;
      this.ctx.beginPath();
      this.ctx.moveTo(points[i - 1].x, points[i - 1].y);
      this.ctx.lineTo(points[i].x, points[i].y);
      this.ctx.stroke();
    }
    this.ctx.globalAlpha = 1;
  }

  drawText(
    text: string,
    p: Point,
    options?: { color?: string; size?: number; font?: string; align?: CanvasTextAlign }
  ) {
    const { color = '#ffffff', size = 16, font = 'JetBrains Mono', align = 'left' } = options ?? {};
    this.ctx.fillStyle = color;
    this.ctx.font = `${size}px "${font}"`;
    this.ctx.textAlign = align;
    this.ctx.fillText(text, p.x, p.y);
  }

  drawAngleArc(center: Point, radius: number, angleRad: number, color: string) {
    this.ctx.beginPath();
    this.ctx.arc(center.x, center.y, radius, -Math.PI / 2, -Math.PI / 2 + (-angleRad), angleRad > 0);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([4, 4]);
    this.ctx.stroke();
    this.ctx.setLineDash([]);
  }

  fillRect(x: number, y: number, w: number, h: number, color: string, alpha = 1) {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
    this.ctx.restore();
  }
}
