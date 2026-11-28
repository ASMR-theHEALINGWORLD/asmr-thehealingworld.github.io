import type { Fill, Shadow, Theme } from '../model/types';
import { resolveThemeColor } from '../model/defaults';

/** 테마 색 이름(accent1, 'accent1:-0.35' = 35% 어둡게)도 허용 → 테마를 바꾸면 색도 따라 바뀜 */
export function resolveColor(c: string | undefined, theme: Theme): string {
  if (!c) return 'transparent';
  return resolveThemeColor(c, theme);
}

/** 채우기를 CSS background 로 */
export function fillCss(fill: Fill | undefined, theme: Theme): string {
  if (!fill || fill.type === 'none') return 'transparent';
  if (fill.type === 'solid') return resolveColor(fill.color, theme);
  if (fill.type === 'gradient') {
    const stops = [...fill.stops].sort((a, b) => a.pos - b.pos).map((s) => `${resolveColor(s.color, theme)} ${s.pos}%`).join(', ');
    return fill.kind === 'radial' ? `radial-gradient(circle, ${stops})` : `linear-gradient(${fill.angle + 90}deg, ${stops})`;
  }
  if (fill.type === 'image') {
    return fill.mode === 'tile' ? `url("${fill.src}") repeat` : `url("${fill.src}") center / cover no-repeat`;
  }
  return 'transparent';
}

/** SVG 채우기 정의. paint 는 fill 속성값 */
export function svgFill(fill: Fill | undefined, theme: Theme, id: string): { paint: string; defs: JSX.Element | null } {
  if (!fill || fill.type === 'none') return { paint: 'none', defs: null };
  if (fill.type === 'solid') return { paint: resolveColor(fill.color, theme), defs: null };
  if (fill.type === 'gradient') {
    const stops = [...fill.stops]
      .sort((a, b) => a.pos - b.pos)
      .map((s, i) => <stop key={i} offset={`${s.pos}%`} stopColor={resolveColor(s.color, theme)} />);
    if (fill.kind === 'radial') {
      return { paint: `url(#${id})`, defs: <radialGradient id={id}>{stops}</radialGradient> };
    }
    const a = ((fill.angle % 360) * Math.PI) / 180;
    const x = Math.cos(a) / 2, y = Math.sin(a) / 2;
    return {
      paint: `url(#${id})`,
      defs: (
        <linearGradient id={id} x1={0.5 - x} y1={0.5 - y} x2={0.5 + x} y2={0.5 + y}>
          {stops}
        </linearGradient>
      ),
    };
  }
  if (fill.type === 'image') {
    return {
      paint: `url(#${id})`,
      defs:
        fill.mode === 'tile' ? (
          <pattern id={id} patternUnits="userSpaceOnUse" width={96} height={96}>
            <image href={fill.src} width={96} height={96} />
          </pattern>
        ) : (
          <pattern id={id} patternUnits="objectBoundingBox" width={1} height={1} patternContentUnits="objectBoundingBox">
            <image href={fill.src} width={1} height={1} preserveAspectRatio="xMidYMid slice" />
          </pattern>
        ),
    };
  }
  return { paint: 'none', defs: null };
}

export const shadowFilter = (s: Shadow | null | undefined) => (s ? `drop-shadow(${s.dx}px ${s.dy}px ${s.blur}px ${s.color})` : undefined);
