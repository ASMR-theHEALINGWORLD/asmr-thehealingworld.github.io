import { memo, type CSSProperties, type ReactNode } from 'react';
import type { Presentation, Slide, Theme } from '../model/types';
import { fillCss } from './paint';
import { ElementView, type RenderCtx } from './ElementView';
import { fontCss } from '../model/fonts';
import { shade } from '../model/defaults';

/** 테마 장식 */
export function ThemeDecor({ theme, W, H, layout }: { theme: Theme; W: number; H: number; layout: string }) {
  const c = theme.colors;
  const isTitle = layout === 'title' || layout === 'section';
  switch (theme.decor) {
    case 'band':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <rect x={0} y={isTitle ? H * 0.78 : H - 14} width={W} height={isTitle ? H * 0.22 : 14} fill={c.accent1} opacity={isTitle ? 0.95 : 1} />
          <rect x={0} y={isTitle ? H * 0.76 : H - 18} width={W} height={4} fill={c.accent2} />
        </svg>
      );
    case 'corner':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <polygon points={`${W},0 ${W},${H * 0.28} ${W - H * 0.28},0`} fill={c.accent2} opacity={0.6} />
          <polygon points={`0,${H} ${H * 0.2},${H} 0,${H - H * 0.2}`} fill={c.accent1} opacity={0.5} />
          <rect x={W * 0.07} y={H * 0.93} width={W * 0.86} height={1.5} fill={c.accent1} />
        </svg>
      );
    case 'frame':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <rect x={12} y={12} width={W - 24} height={H - 24} fill="none" stroke={c.accent1} strokeWidth={1.5} opacity={0.6} rx={6} />
          <circle cx={W - 40} cy={40} r={6} fill={c.accent2} />
        </svg>
      );
    case 'wave':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <path d={`M0,${H * 0.86} C${W * 0.3},${H * 0.76} ${W * 0.6},${H * 0.98} ${W},${H * 0.84} V${H} H0 Z`} fill={c.accent1} opacity={0.35} />
          <path d={`M0,${H * 0.92} C${W * 0.35},${H * 0.84} ${W * 0.65},${H * 1.02} ${W},${H * 0.9} V${H} H0 Z`} fill={c.accent2} opacity={0.45} />
        </svg>
      );
    case 'dots':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          {Array.from({ length: 6 }).map((_, i) =>
            Array.from({ length: 4 }).map((__, j) => <circle key={`${i}-${j}`} cx={W - 30 - i * 14} cy={24 + j * 14} r={2.6} fill={c.accent1} opacity={0.5} />),
          )}
          <rect x={0} y={0} width={8} height={H} fill={c.accent1} />
        </svg>
      );
    case 'side':
      return (
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
          <polygon points={`0,0 ${W * 0.05},0 0,${H * 0.3}`} fill={c.accent1} />
          <polygon points={`${W},${H} ${W - W * 0.12},${H} ${W},${H - H * 0.5}`} fill={shade(c.accent1, 0.3)} opacity={0.9} />
          <polygon points={`${W},${H} ${W - W * 0.06},${H} ${W},${H - H * 0.75}`} fill={c.accent2} opacity={0.9} />
        </svg>
      );
    default:
      return null;
  }
}

export interface SlideViewProps {
  pres: Presentation;
  slide: Slide;
  index: number;
  ctx: Omit<RenderCtx, 'theme' | 'fields'>;
  /** 화면 크기 배율 */
  scale?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function footerDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const SlideView = memo(function SlideView({ pres, slide, index, ctx, scale = 1, className, style, children }: SlideViewProps) {
  const theme = pres.theme;
  const W = pres.width, H = pres.height;
  const bg = fillCss(slide.background ?? theme.background, theme);
  const full: RenderCtx = { ...ctx, theme, fields: { slideNumber: index + 1, date: footerDate() } };
  const f = pres.footer;
  const showFooter = f && !(f.hideOnTitle && slide.layout === 'title');
  const footerColor = theme.textColor ?? '#8a8a8a';
  const footerStyle: CSSProperties = { position: 'absolute', bottom: H * 0.03, fontSize: 12, color: footerColor, opacity: 0.75, fontFamily: fontCss(theme.fonts.minor) };
  return (
    <div
      className={`slide ${className ?? ''}`}
      style={{
        position: 'relative',
        width: W,
        height: H,
        background: bg,
        overflow: 'hidden',
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        transformOrigin: 'top left',
        ...style,
      }}
    >
      <ThemeDecor theme={theme} W={W} H={H} layout={slide.layout} />
      {slide.elements.map((el) => (
        <ElementView key={el.id} el={el} ctx={full} />
      ))}
      {showFooter && f.showDate && <div style={{ ...footerStyle, left: W * 0.07 }}>{footerDate()}</div>}
      {showFooter && f.text && <div style={{ ...footerStyle, left: 0, right: 0, textAlign: 'center' }}>{f.text}</div>}
      {showFooter && f.showNumber && <div style={{ ...footerStyle, right: W * 0.07 }}>{index + 1}</div>}
      {children}
    </div>
  );
});

/** 미리 보기 (슬라이드 패널, 여러 슬라이드 보기 등) */
export function SlideThumb({ pres, slide, index, width }: { pres: Presentation; slide: Slide; index: number; width: number }) {
  const scale = width / pres.width;
  return (
    <div style={{ width, height: pres.height * scale, overflow: 'hidden', position: 'relative' }}>
      <SlideView pres={pres} slide={slide} index={index} ctx={THUMB_CTX} scale={scale} />
    </div>
  );
}

const THUMB_CTX = { mode: 'thumb' as const };
