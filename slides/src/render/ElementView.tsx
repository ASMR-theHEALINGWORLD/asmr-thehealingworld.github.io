import { memo, useId, type CSSProperties, type ReactNode } from 'react';
import type { ImageEl, LineEl, MediaEl, ShapeEl, SlideElement, TableEl, Theme, ArrowHead } from '../model/types';
import { DASH_ARRAY, shapeGeom, textRect } from '../model/shapes';
import { svgFill, shadowFilter, resolveColor } from './paint';
import { TextContent } from './TextContent';
import { ChartView } from './ChartView';
import { TableView } from './TableView';

export interface RenderCtx {
  theme: Theme;
  /** 편집 화면이면 빈 개체 틀 안내 문구를 보여 줌 */
  mode: 'edit' | 'thumb' | 'show';
  editing?: string | null;
  onTextInput?: (id: string, html: string) => void;
  onAutoSize?: (id: string, h: number, w?: number) => void;
  editRef?: (el: HTMLDivElement | null) => void;
  fields?: { slideNumber: number; date: string };
  /** 애니메이션 등으로 요소별 추가 스타일 */
  elStyle?: (el: SlideElement) => { style?: CSSProperties; className?: string; hidden?: boolean } | undefined;
  /** 슬라이드 쇼에서 링크 클릭 */
  onLink?: (link: string) => void;
  cellSel?: { id: string; r0: number; c0: number; r1: number; c1: number } | null;
}

export function elTransform(el: SlideElement): string | undefined {
  return el.rot ? `rotate(${el.rot}deg)` : undefined;
}

export const ElementView = memo(function ElementView({ el, ctx, offX = 0, offY = 0 }: { el: SlideElement; ctx: RenderCtx; offX?: number; offY?: number }) {
  if (el.hidden && ctx.mode !== 'edit') return null;
  const extra = ctx.elStyle?.(el);
  if (extra?.hidden) return null;
  const style: CSSProperties = {
    position: 'absolute',
    left: el.x - offX,
    top: el.y - offY,
    width: el.w,
    height: el.h,
    transform: elTransform(el),
    opacity: el.hidden ? 0.35 : el.opacity ?? 1,
    ...extra?.style,
  };
  let inner: ReactNode = null;
  switch (el.type) {
    case 'shape':
      inner = <ShapeView el={el} ctx={ctx} />;
      break;
    case 'line':
      inner = <LineView el={el} theme={ctx.theme} />;
      break;
    case 'image':
      inner = <ImageView el={el} />;
      break;
    case 'table':
      inner = <TableView el={el} ctx={ctx} />;
      break;
    case 'chart':
      inner = <ChartView el={el} theme={ctx.theme} />;
      break;
    case 'media':
      inner = <MediaView el={el} mode={ctx.mode} />;
      break;
    case 'group':
      inner = el.children.map((c) => <ElementView key={c.id} el={c} ctx={ctx} offX={el.x} offY={el.y} />);
      break;
  }
  const clickable = ctx.mode === 'show' && el.link;
  return (
    <div
      className={`el el-${el.type} ${extra?.className ?? ''}`}
      data-id={el.id}
      style={{ ...style, cursor: clickable ? 'pointer' : undefined }}
      onClick={clickable ? (e) => { e.stopPropagation(); ctx.onLink?.(el.link!); } : undefined}
    >
      {inner}
    </div>
  );
});

/* ------------------------------------------------------------ 도형 */

function ShapeView({ el, ctx }: { el: ShapeEl; ctx: RenderCtx }) {
  const uid = useId().replace(/:/g, '');
  const { theme } = ctx;
  const geom = shapeGeom(el.shape, el.w, el.h, el.adj);
  const fill = svgFill(el.fill, theme, `f${uid}`);
  const sw = el.stroke?.width ?? 0;
  const stroke = el.stroke ? resolveColor(el.stroke.color, theme) : 'none';
  const dash = el.stroke ? DASH_ARRAY[el.stroke.dash]?.(Math.max(1, sw)) : undefined;
  const flip = el.flipH || el.flipV ? `scale(${el.flipH ? -1 : 1},${el.flipV ? -1 : 1})` : undefined;
  const isText = el.textbox || (el.fill.type === 'none' && !el.stroke && el.shape === 'rect');
  const editing = ctx.editing === el.id;
  const tr = textRect(el.shape, el.w, el.h);
  const prompt = ctx.mode === 'edit' ? el.prompt : undefined;
  return (
    <>
      {!isText && (
        <svg
          className="shape-svg"
          width={el.w}
          height={el.h}
          viewBox={`0 0 ${el.w || 1} ${el.h || 1}`}
          style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', transform: flip, filter: shadowFilter(el.shadow) }}
        >
          {fill.defs && <defs>{fill.defs}</defs>}
          <path
            d={geom.d}
            fill={geom.open ? 'none' : fill.paint}
            fillRule="evenodd"
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
          {geom.extra && <path d={geom.extra} fill="none" stroke={stroke === 'none' ? 'rgba(0,0,0,.25)' : stroke} strokeWidth={Math.max(sw, 0.75)} />}
        </svg>
      )}
      {isText && (el.fill.type !== 'none' || el.stroke || el.shadow) && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: el.fill.type === 'solid' ? resolveColor(el.fill.color, theme) : undefined,
            border: el.stroke ? `${el.stroke.width}px ${el.stroke.dash === 'solid' ? 'solid' : 'dashed'} ${stroke}` : undefined,
            boxShadow: el.shadow ? `${el.shadow.dx}px ${el.shadow.dy}px ${el.shadow.blur}px ${el.shadow.color}` : undefined,
          }}
        />
      )}
      {(el.text.html || editing || prompt) && (
        <TextContent
          body={el.text}
          theme={theme}
          isTitle={el.placeholder === 'title'}
          box={tr}
          editing={editing}
          prompt={prompt}
          editRef={editing ? ctx.editRef : undefined}
          onInput={(h) => ctx.onTextInput?.(el.id, h)}
          onAutoSize={el.text.autofit === 'resize' && ctx.onAutoSize ? (h, w) => ctx.onAutoSize!(el.id, h, w) : undefined}
          fields={ctx.fields}
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------ 선 */

function marker(id: string, kind: ArrowHead, color: string, start: boolean) {
  if (kind === 'none') return null;
  const common = { id, markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: start ? 'auto-start-reverse' : 'auto', markerUnits: 'strokeWidth' as const };
  switch (kind) {
    case 'triangle':
      return (
        <marker {...common} refX={4.5}>
          <path d="M0,0 L6,3 L0,6 Z" fill={color} />
        </marker>
      );
    case 'arrow':
      return (
        <marker {...common} refX={5}>
          <path d="M0,0 L6,3 L0,6" fill="none" stroke={color} strokeWidth={1} />
        </marker>
      );
    case 'stealth':
      return (
        <marker {...common} refX={4.5}>
          <path d="M0,0 L6,3 L0,6 L1.8,3 Z" fill={color} />
        </marker>
      );
    case 'diamond':
      return (
        <marker {...common} refX={3}>
          <path d="M0,3 L3,0 L6,3 L3,6 Z" fill={color} />
        </marker>
      );
    case 'oval':
      return (
        <marker {...common} refX={3}>
          <circle cx={3} cy={3} r={2.6} fill={color} />
        </marker>
      );
  }
  return null;
}

export function linePoints(el: LineEl): { x1: number; y1: number; x2: number; y2: number } {
  const x1 = el.flipH ? el.w : 0;
  const x2 = el.flipH ? 0 : el.w;
  const y1 = el.flipV ? el.h : 0;
  const y2 = el.flipV ? 0 : el.h;
  return { x1, y1, x2, y2 };
}

function LineView({ el, theme }: { el: LineEl; theme: Theme }) {
  const uid = useId().replace(/:/g, '');
  const color = resolveColor(el.stroke.color, theme);
  const { x1, y1, x2, y2 } = linePoints(el);
  const dash = DASH_ARRAY[el.stroke.dash]?.(Math.max(1, el.stroke.width));
  let d = `M${x1},${y1} L${x2},${y2}`;
  if (el.connector === 'elbow') {
    const mx = (x1 + x2) / 2;
    d = `M${x1},${y1} H${mx} V${y2} H${x2}`;
  } else if (el.connector === 'curved') {
    const mx = (x1 + x2) / 2;
    d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  return (
    <svg width={Math.max(el.w, 1)} height={Math.max(el.h, 1)} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: shadowFilter(el.shadow) }}>
      <defs>
        {marker(`s${uid}`, el.startArrow, color, true)}
        {marker(`e${uid}`, el.endArrow, color, false)}
      </defs>
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={el.stroke.width}
        strokeDasharray={dash}
        strokeLinecap={el.stroke.dash === 'dot' ? 'round' : 'butt'}
        markerStart={el.startArrow !== 'none' ? `url(#s${uid})` : undefined}
        markerEnd={el.endArrow !== 'none' ? `url(#e${uid})` : undefined}
      />
    </svg>
  );
}

/* ------------------------------------------------------------ 그림 */

export function imageFilter(el: ImageEl): string | undefined {
  const f = el.filters;
  if (!f) return undefined;
  const parts: string[] = [];
  if (f.brightness != null && f.brightness !== 1) parts.push(`brightness(${f.brightness})`);
  if (f.contrast != null && f.contrast !== 1) parts.push(`contrast(${f.contrast})`);
  if (f.saturate != null && f.saturate !== 1) parts.push(`saturate(${f.saturate})`);
  if (f.grayscale) parts.push(`grayscale(${f.grayscale})`);
  if (f.sepia) parts.push(`sepia(${f.sepia})`);
  if (f.blur) parts.push(`blur(${f.blur}px)`);
  return parts.join(' ') || undefined;
}

function ImageView({ el }: { el: ImageEl }) {
  const [cl, ct, cr, cb] = el.crop ?? [0, 0, 0, 0];
  const iw = el.w / Math.max(0.01, 1 - cl - cr);
  const ih = el.h / Math.max(0.01, 1 - ct - cb);
  const flip = el.flipH || el.flipV ? `scale(${el.flipH ? -1 : 1},${el.flipV ? -1 : 1})` : undefined;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        borderRadius: el.radius,
        boxShadow: el.shadow ? `${el.shadow.dx}px ${el.shadow.dy}px ${el.shadow.blur}px ${el.shadow.color}` : undefined,
        transform: flip,
      }}
    >
      <img
        src={el.src}
        alt={el.alt ?? ''}
        draggable={false}
        style={{ position: 'absolute', left: -cl * iw, top: -ct * ih, width: iw, height: ih, maxWidth: 'none', filter: imageFilter(el), userSelect: 'none' }}
      />
      {el.stroke && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: el.radius,
            border: `${el.stroke.width}px ${el.stroke.dash === 'solid' ? 'solid' : el.stroke.dash === 'dot' ? 'dotted' : 'dashed'} ${el.stroke.color}`,
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------ 동영상/오디오 */

function MediaView({ el, mode }: { el: MediaEl; mode: RenderCtx['mode'] }) {
  if (mode === 'thumb') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: el.kind === 'audio' ? 'transparent' : '#000', display: 'grid', placeItems: 'center' }}>
        {el.poster ? <img src={el.poster} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" /> : <span style={{ fontSize: Math.min(el.w, el.h) * 0.4, color: el.kind === 'audio' ? '#666' : '#fff' }}>{el.kind === 'audio' ? '🔊' : '▶'}</span>}
      </div>
    );
  }
  const pe: CSSProperties = { pointerEvents: mode === 'edit' ? 'none' : 'auto' };
  if (el.kind === 'youtube') {
    return (
      <iframe
        title="YouTube"
        src={`https://www.youtube.com/embed/${el.src}?rel=0${mode === 'show' && el.autoplay ? '&autoplay=1' : ''}${el.loop ? `&loop=1&playlist=${el.src}` : ''}`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, ...pe }}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      />
    );
  }
  if (el.kind === 'audio') {
    return (
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', ...pe }}>
        {mode === 'edit' ? (
          <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', fontSize: Math.min(el.w, el.h) * 0.6 }}>🔊</div>
        ) : (
          <audio src={el.src} controls autoPlay={el.autoplay} loop={el.loop} style={{ width: '100%' }} />
        )}
      </div>
    );
  }
  return (
    <video
      src={el.src}
      poster={el.poster}
      controls={mode === 'show'}
      autoPlay={mode === 'show' && el.autoplay}
      loop={el.loop}
      muted={mode === 'edit'}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: '#000', objectFit: 'contain', ...pe }}
    />
  );
}

export type { TableEl };
