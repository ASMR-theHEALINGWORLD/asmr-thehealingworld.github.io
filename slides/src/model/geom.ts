import type { Draft } from 'immer';
import type { SlideElement } from './types';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const boxOf = (e: { x: number; y: number; w: number; h: number }): Box => ({ x: e.x, y: e.y, w: e.w, h: e.h });

export function unionBox(boxes: Box[]): Box {
  if (!boxes.length) return { x: 0, y: 0, w: 0, h: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of boxes) {
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** 회전을 반영한 바깥 상자 */
export function rotatedAABB(e: { x: number; y: number; w: number; h: number; rot: number }): Box {
  if (!e.rot) return boxOf(e);
  const a = (e.rot * Math.PI) / 180;
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const w = e.w * c + e.h * s;
  const h = e.w * s + e.h * c;
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

export function rotatePoint(px: number, py: number, cx: number, cy: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const dx = px - cx, dy = py - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

/** 요소 이동 (그룹이면 자식까지) */
export function moveEl(el: Draft<SlideElement>, dx: number, dy: number) {
  el.x += dx;
  el.y += dy;
  if (el.type === 'group') for (const c of el.children) moveEl(c, dx, dy);
}

/** 요소를 새 상자로 (그룹이면 자식 비율대로) */
export function setBox(el: Draft<SlideElement>, b: Box) {
  if (el.type === 'group') {
    const sx = el.w ? b.w / el.w : 1;
    const sy = el.h ? b.h / el.h : 1;
    const ox = el.x, oy = el.y;
    for (const c of el.children) {
      setBox(c, { x: b.x + (c.x - ox) * sx, y: b.y + (c.y - oy) * sy, w: c.w * sx, h: c.h * sy });
    }
  }
  if (el.type === 'table') {
    const sx = el.w ? b.w / el.w : 1;
    const sy = el.h ? b.h / el.h : 1;
    el.colW = el.colW.map((w) => w * sx);
    el.rowH = el.rowH.map((h) => h * sy);
  }
  el.x = b.x;
  el.y = b.y;
  el.w = Math.max(0, b.w);
  el.h = Math.max(0, b.h);
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const round = (v: number, p = 100) => Math.round(v * p) / p;
