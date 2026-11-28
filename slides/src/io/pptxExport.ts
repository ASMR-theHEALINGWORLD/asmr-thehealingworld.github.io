/**
 * PPTX 내보내기 (pptxgenjs 기반 + JSZip/DOM 후처리).
 *
 * 문서 모델 단위는 pt, pptxgenjs 위치/크기는 inch (= pt / 72).
 * pptxgenjs 가 지원하지 않는 것(그라데이션 채우기, 그룹, 전환 효과, 이미지 자르기/테두리,
 * 숨김 개체, 테마 색 등)은 생성된 XML 을 DOM 으로 후처리해서 넣는다.
 */
import pptxgen from 'pptxgenjs';
import JSZip from 'jszip';
import { resolveThemeColor } from '../model/defaults';
import type {
  ArrowHead,
  ChartEl,
  DashStyle,
  Fill,
  GroupEl,
  ImageEl,
  LineEl,
  MediaEl,
  Presentation,
  Shadow,
  ShapeEl,
  ShapeKind,
  Slide,
  SlideElement,
  Stroke,
  TableEl,
  TextBody,
  Theme,
  Transition,
} from '../model/types';

/* ------------------------------------------------------------------ 상수 */

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const NS_P14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main';
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

const inch = (pt: number) => (Number.isFinite(pt) ? pt / 72 : 0);
const emu = (pt: number) => Math.round(pt * 12700);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------------ 색 */

interface RGBA {
  hex: string; // RRGGBB (대문자, # 없음)
  a: number; // 0~1
}

let colorCtx: CanvasRenderingContext2D | null | undefined;

/** 내보내는 동안의 테마 색 (accent1, 'accent1:-0.35' 같은 테마 색 이름 해석용) */
let themeForColors: Theme | null = null;

function parseColor(input: string | undefined | null): RGBA | null {
  if (!input) return null;
  if (themeForColors && !input.startsWith('#') && !input.startsWith('rgb')) {
    const r = resolveThemeColor(input, themeForColors);
    if (r !== input) input = r;
  }
  const c = input.trim().toLowerCase();
  if (!c || c === 'transparent' || c === 'none' || c === 'inherit' || c === 'initial' || c === 'currentcolor') return null;
  const h2 = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(h)) return null;
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { hex: h.slice(0, 6).toUpperCase(), a };
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const parts = m[1].split(/[\s,/]+/).filter(Boolean);
    const num = (s: string, max: number) => (s.endsWith('%') ? (parseFloat(s) / 100) * max : parseFloat(s));
    const r = num(parts[0] ?? '0', 255);
    const g = num(parts[1] ?? '0', 255);
    const b = num(parts[2] ?? '0', 255);
    const a = parts[3] !== undefined ? num(parts[3], 1) : 1;
    if ([r, g, b, a].some((v) => Number.isNaN(v))) return null;
    return { hex: (h2(r) + h2(g) + h2(b)).toUpperCase(), a: clamp(a, 0, 1) };
  }
  if (/^[0-9a-f]{6}$/.test(c)) return { hex: c.toUpperCase(), a: 1 };
  // 이름 있는 색 (red 등) / hsl(): 캔버스로 정규화
  if (colorCtx === undefined) {
    try {
      colorCtx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
    } catch {
      colorCtx = null;
    }
  }
  if (colorCtx) {
    colorCtx.fillStyle = '#010203';
    colorCtx.fillStyle = c;
    const out = String(colorCtx.fillStyle);
    if (out !== '#010203' || c === '#010203') return out.startsWith('#') ? parseColor(out) : out.startsWith('rgb') ? parseColor(out) : null;
  }
  return null;
}

const hexOf = (c: string | undefined | null, fallback = '000000') => parseColor(c)?.hex ?? fallback;
/** 투명도 % (0~100) */
const transpOf = (alpha: number) => clamp(Math.round((1 - alpha) * 100), 0, 100);

function fillFirstColor(fill: Fill | undefined): string | null {
  if (!fill) return null;
  if (fill.type === 'solid') return fill.color;
  if (fill.type === 'gradient') return fill.stops[0]?.color ?? null;
  return null;
}

/* ------------------------------------------------------------------ HTML → 문단 */

type Align = 'left' | 'center' | 'right' | 'justify';

interface RunStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  sup?: boolean;
  sub?: boolean;
  color?: string;
  highlight?: string;
  font?: string;
  size?: number; // pt
  link?: string;
}

interface Run extends RunStyle {
  text: string;
  br?: boolean;
}

interface Para {
  runs: Run[];
  align?: Align;
  list?: 'ul' | 'ol';
  level: number;
}

interface WalkCtx {
  style: RunStyle;
  align?: Align;
  list?: 'ul' | 'ol';
  level: number;
}

const BLOCK_TAGS = new Set([
  'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'section', 'article', 'header', 'footer',
  'main', 'aside', 'nav', 'figure', 'figcaption', 'address', 'dl', 'dt', 'dd', 'table', 'tr', 'hr',
]);

const FONT_SIZE_TAG = [10, 13, 16, 18, 24, 32, 48];

function parseLen(v: string, base: number): number | undefined {
  const m = v.trim().match(/^(-?[\d.]+)(px|pt|em|rem|%)?$/);
  if (!m) {
    const kw: Record<string, number> = { 'xx-small': 9, 'x-small': 10, small: 13, medium: 16, large: 18, 'x-large': 24, 'xx-large': 32 };
    return kw[v.trim()];
  }
  const n = parseFloat(m[1]);
  switch (m[2]) {
    case 'em':
    case 'rem':
      return n * base;
    case '%':
      return (n / 100) * base;
    default:
      return n; // px == pt (슬라이드 좌표계)
  }
}

function firstFamily(v: string): string | undefined {
  const f = v.split(',')[0]?.trim().replace(/^['"]|['"]$/g, '').trim();
  return f || undefined;
}

function blockAlign(el: Element): Align | undefined {
  const raw = ((el as HTMLElement).style?.textAlign || el.getAttribute('align') || '').toLowerCase();
  if (raw === 'center' || raw === '-webkit-center') return 'center';
  if (raw === 'right' || raw === 'end' || raw === '-webkit-right') return 'right';
  if (raw === 'justify') return 'justify';
  if (raw === 'left' || raw === 'start' || raw === '-webkit-left') return 'left';
  return undefined;
}

function applyStyle(el: Element, base: RunStyle, baseSize: number): RunStyle {
  const s: RunStyle = { ...base };
  const tag = el.localName;
  switch (tag) {
    case 'b':
    case 'strong':
      s.bold = true;
      break;
    case 'i':
    case 'em':
    case 'cite':
    case 'var':
      s.italic = true;
      break;
    case 'u':
    case 'ins':
      s.underline = true;
      break;
    case 's':
    case 'strike':
    case 'del':
      s.strike = true;
      break;
    case 'sup':
      s.sup = true;
      s.sub = false;
      break;
    case 'sub':
      s.sub = true;
      s.sup = false;
      break;
    case 'a': {
      const href = el.getAttribute('href');
      if (href) s.link = href;
      break;
    }
    case 'font': {
      const c = el.getAttribute('color');
      if (c) s.color = c;
      const f = el.getAttribute('face');
      if (f) s.font = firstFamily(f);
      const sz = parseInt(el.getAttribute('size') || '', 10);
      if (sz >= 1 && sz <= 7) s.size = FONT_SIZE_TAG[sz - 1];
      break;
    }
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
    case 'th':
      s.bold = true;
      break;
    default:
      break;
  }
  const st = (el as HTMLElement).style;
  if (st) {
    if (st.fontFamily) s.font = firstFamily(st.fontFamily) ?? s.font;
    if (st.fontSize) {
      const v = parseLen(st.fontSize, s.size ?? baseSize);
      if (v && v > 0) s.size = v;
    }
    if (st.color) s.color = st.color;
    if (st.backgroundColor) {
      const bg = parseColor(st.backgroundColor);
      if (bg && bg.a > 0) s.highlight = st.backgroundColor;
    }
    const fw = st.fontWeight;
    if (fw) {
      if (fw === 'bold' || fw === 'bolder' || parseInt(fw, 10) >= 600) s.bold = true;
      else if (fw === 'normal' || fw === 'lighter' || parseInt(fw, 10) < 600) s.bold = false;
    }
    if (st.fontStyle) s.italic = st.fontStyle === 'italic' || st.fontStyle === 'oblique';
    const td = `${st.textDecorationLine || ''} ${st.textDecoration || ''}`;
    if (td.trim()) {
      if (td.includes('underline')) s.underline = true;
      if (td.includes('line-through')) s.strike = true;
      if (/\bnone\b/.test(td) && !td.includes('underline') && !td.includes('line-through')) {
        s.underline = false;
        s.strike = false;
      }
    }
    const va = st.verticalAlign;
    if (va === 'super') {
      s.sup = true;
      s.sub = false;
    } else if (va === 'sub') {
      s.sub = true;
      s.sup = false;
    } else if (va === 'baseline') {
      s.sup = false;
      s.sub = false;
    }
  }
  return s;
}

/** contentEditable HTML → 문단 목록 */
export function htmlToParagraphs(html: string, baseSize = 18): Para[] {
  const paras: Para[] = [];
  if (!html || !html.trim()) return paras;
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(`<!doctype html><html><body>${html}</body></html>`, 'text/html');
  } catch {
    return [{ runs: [{ text: html.replace(/<[^>]*>/g, '') }], level: 0 }];
  }
  let cur: Para | null = null;

  const finalize = (p: Para) => {
    // 블록 끝의 <br> 하나는 contentEditable 의 자리 표시 → 제거
    const last = p.runs[p.runs.length - 1];
    if (last && last.br) p.runs.pop();
    p.runs = p.runs.filter((r) => r.br || r.text.length > 0);
  };
  const flush = (force: boolean) => {
    if (!cur) return;
    const p: Para = cur;
    cur = null;
    finalize(p);
    if (p.runs.length > 0 || force) paras.push(p);
  };
  const ensure = (ctx: WalkCtx): Para => {
    if (!cur) cur = { runs: [], align: ctx.align, list: ctx.list, level: ctx.level };
    return cur;
  };

  const walk = (node: Node, ctx: WalkCtx) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const raw = (child as Text).data.replace(/\r/g, '');
        if (!raw) return;
        // 블록 사이의 서식용 공백(줄바꿈 포함)은 무시
        if (!cur && /^\s*$/.test(raw) && raw.includes('\n')) return;
        const p = ensure(ctx);
        raw.split('\n').forEach((part, i) => {
          if (i > 0) p.runs.push({ ...ctx.style, text: '', br: true });
          if (part) p.runs.push({ ...ctx.style, text: part.replace(/ /g, ' ') });
        });
        return;
      }
      if (child.nodeType !== 1) return;
      const el = child as Element;
      const tag = el.localName;
      if (tag === 'br') {
        ensure(ctx).runs.push({ ...ctx.style, text: '', br: true });
        return;
      }
      if (tag === 'script' || tag === 'style' || tag === 'img' || tag === 'svg' || tag === 'video' || tag === 'audio') return;
      if (tag === 'ul' || tag === 'ol') {
        flush(false);
        walkList(el, ctx, tag);
        flush(false);
        return;
      }
      if (tag === 'li') {
        flush(false);
        walkItem(el, { ...ctx, list: ctx.list ?? 'ul' });
        return;
      }
      if (BLOCK_TAGS.has(tag)) {
        flush(false);
        const c2: WalkCtx = { ...ctx, style: applyStyle(el, ctx.style, baseSize), align: blockAlign(el) ?? ctx.align };
        const me: Para = { runs: [], align: c2.align, list: c2.list, level: c2.level };
        cur = me;
        walk(el, c2);
        flush(cur === me);
        return;
      }
      walk(el, { ...ctx, style: applyStyle(el, ctx.style, baseSize) });
    });
  };

  const walkItem = (li: Element, ctx: WalkCtx) => {
    const c2: WalkCtx = { ...ctx, style: applyStyle(li, ctx.style, baseSize), align: blockAlign(li) ?? ctx.align };
    const me: Para = { runs: [], align: c2.align, list: c2.list, level: c2.level };
    cur = me;
    walk(li, c2);
    flush(cur === me);
  };

  const walkList = (listEl: Element, ctx: WalkCtx, tag: 'ul' | 'ol') => {
    const level = ctx.list ? ctx.level + 1 : 0;
    const lctx: WalkCtx = { ...ctx, style: applyStyle(listEl, ctx.style, baseSize), list: tag, level: Math.min(level, 8) };
    listEl.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        const t = (n as Text).data;
        if (/^\s*$/.test(t)) return;
        flush(false);
        cur = { runs: [{ ...lctx.style, text: t.replace(/\n/g, ' ') }], align: lctx.align, list: tag, level: lctx.level };
        flush(false);
        return;
      }
      if (n.nodeType !== 1) return;
      const el = n as Element;
      if (el.localName === 'ul' || el.localName === 'ol') {
        flush(false);
        walkList(el, lctx, el.localName as 'ul' | 'ol');
        flush(false);
      } else if (el.localName === 'li') {
        flush(false);
        walkItem(el, lctx);
      } else {
        flush(false);
        const me: Para = { runs: [], align: lctx.align, list: tag, level: lctx.level };
        cur = me;
        walk(el, lctx);
        flush(false);
      }
    });
  };

  walk(doc.body, { style: {}, level: 0 });
  flush(false);
  return paras;
}

/* ------------------------------------------------------------------ 텍스트 → pptxgenjs 텍스트 런 */

interface TextCtx {
  theme: Theme;
  isTitle: boolean;
  /** '#slide:<id>' → 슬라이드 번호 */
  slideIndex: Map<string, number>;
  /** 개체 전체에 걸린 링크 (텍스트 런마다 적용) */
  elLink?: string;
  opacity: number;
}

function themeFont(theme: Theme, isTitle: boolean) {
  return (isTitle ? theme.fonts.major : theme.fonts.minor) || 'Calibri';
}

function themeTextColor(theme: Theme, isTitle: boolean) {
  return (isTitle ? theme.titleColor : theme.textColor) || theme.colors.dk1 || '#000000';
}

function hyperlinkFor(link: string | undefined, ctx: TextCtx): pptxgen.HyperlinkProps | undefined {
  if (!link) return undefined;
  if (link.startsWith('#slide:')) {
    const n = ctx.slideIndex.get(link.slice(7));
    return n ? { slide: n } : undefined;
  }
  if (/^(https?:|mailto:|ftp:|tel:)/i.test(link)) return { url: link };
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(link)) return { url: 'https://' + link };
  return undefined;
}

function bodyToRuns(body: TextBody, ctx: TextCtx): pptxgen.TextProps[] {
  const paras = htmlToParagraphs(body.html, body.fontSize || 18);
  const baseFont = body.fontFamily || themeFont(ctx.theme, ctx.isTitle);
  const baseColor = body.color || themeTextColor(ctx.theme, ctx.isTitle);
  const out: pptxgen.TextProps[] = [];
  paras.forEach((p, pi) => {
    const runs: Run[] = p.runs.length ? [...p.runs] : [{ text: '' }];
    if (runs[0].br) runs.unshift({ text: '' });
    const lastPara = pi === paras.length - 1;
    runs.forEach((r, ri) => {
      const col = parseColor(r.color || baseColor) ?? { hex: '000000', a: 1 };
      const alpha = col.a * ctx.opacity;
      const hl = parseColor(r.highlight);
      const o: pptxgen.TextPropsOptions = {
        fontFace: r.font || baseFont,
        fontSize: Math.max(1, Math.round((r.size || body.fontSize || 18) * 100) / 100),
        bold: r.bold ?? !!body.bold,
        italic: r.italic ?? !!body.italic,
        color: col.hex,
        align: p.align || body.align || 'left',
        lineSpacingMultiple: body.lineHeight && body.lineHeight > 0 ? body.lineHeight : undefined,
        paraSpaceBefore: body.paraSpaceBefore || undefined,
        paraSpaceAfter: body.paraSpaceAfter || undefined,
      };
      if (alpha < 1) o.transparency = transpOf(alpha);
      if (r.underline) o.underline = { style: 'sng' };
      if (r.strike) o.strike = 'sngStrike';
      if (r.sup) o.superscript = true;
      else if (r.sub) o.subscript = true;
      if (hl && hl.a > 0) o.highlight = hl.hex;
      if (body.letterSpacing) o.charSpacing = body.letterSpacing;
      const hlink = hyperlinkFor(r.link || ctx.elLink, ctx);
      if (hlink) o.hyperlink = hlink;
      if (ri === 0) {
        if (p.list === 'ul') o.bullet = { indent: 18 };
        else if (p.list === 'ol') o.bullet = { type: 'number', indent: 18 };
        if (p.level > 0) o.indentLevel = p.level;
      }
      if (r.br && ri > 0) o.softBreakBefore = true;
      if (ri === runs.length - 1 && !lastPara) o.breakLine = true;
      out.push({ text: r.br ? '' : r.text.replace(/[\r\n]/g, ' '), options: o });
    });
  });
  return out;
}

const htmlIsEmpty = (html: string) => !html || !html.replace(/<br\s*\/?>/gi, '').replace(/<[^>]*>/g, '').replace(/&nbsp;| /g, ' ').trim();

/* ------------------------------------------------------------------ 도형 속성 변환 */

const SHAPE_EXPORT_NAME: Partial<Record<ShapeKind, string>> = {
  cross: 'mathMultiply',
  smiley: 'smileyFace',
  lightning: 'lightningBolt',
};

const DASH_MAP: Record<DashStyle, NonNullable<pptxgen.ShapeLineProps['dashType']>> = {
  solid: 'solid',
  dash: 'dash',
  dot: 'sysDot',
  dashDot: 'dashDot',
  longDash: 'lgDash',
  longDashDot: 'lgDashDot',
};

function arrowOf(a: ArrowHead | undefined): pptxgen.ShapeLineProps['endArrowType'] | undefined {
  if (!a || a === 'none') return undefined;
  return a;
}

function lineProps(stroke: Stroke | null | undefined, opacity: number, start?: ArrowHead, end?: ArrowHead): pptxgen.ShapeLineProps | undefined {
  if (!stroke || !(stroke.width > 0)) return undefined;
  const c = parseColor(stroke.color);
  if (!c || c.a <= 0) return undefined;
  const lp: pptxgen.ShapeLineProps = {
    color: c.hex,
    width: Math.max(0.1, stroke.width),
    dashType: DASH_MAP[stroke.dash] ?? 'solid',
  };
  const a = c.a * opacity;
  if (a < 1) lp.transparency = transpOf(a);
  const b = arrowOf(start);
  const e = arrowOf(end);
  if (b) lp.beginArrowType = b;
  if (e) lp.endArrowType = e;
  return lp;
}

function shadowProps(sh: Shadow | null | undefined): pptxgen.ShadowProps | undefined {
  if (!sh) return undefined;
  const c = parseColor(sh.color);
  if (!c || c.a <= 0) return undefined;
  const dist = Math.hypot(sh.dx || 0, sh.dy || 0);
  let ang = Math.round((Math.atan2(sh.dy || 0, sh.dx || 0) * 180) / Math.PI);
  ang = ((ang % 360) + 360) % 360;
  // pptxgenjs 는 0 을 "미지정"으로 보고 기본값으로 바꾸므로 0 은 피한다
  if (ang === 0) ang = 359;
  return {
    type: 'outer',
    color: c.hex,
    opacity: clamp(c.a, 0.01, 1),
    blur: clamp(sh.blur || 0.01, 0.01, 100),
    offset: clamp(dist || 0.01, 0.01, 200),
    angle: ang,
  };
}

function fillProps(fill: Fill | undefined, opacity: number): pptxgen.ShapeFillProps | undefined {
  const col = fillFirstColor(fill);
  if (!col) return undefined;
  const c = parseColor(col);
  if (!c) return undefined;
  const a = c.a * opacity;
  if (a <= 0) return undefined;
  const fp: pptxgen.ShapeFillProps = { color: c.hex, type: 'solid' };
  if (a < 1) fp.transparency = transpOf(a);
  return fp;
}

/* ------------------------------------------------------------------ 후처리 정보 */

interface ObjOp {
  name: string;
  hidden?: boolean;
  alt?: string;
  gradient?: Extract<Fill, { type: 'gradient' }>;
  opacity?: number;
  numCol?: number;
  crop?: [number, number, number, number];
  imgStroke?: Stroke;
  imgRadiusAdj?: number; // OOXML roundRect adj (0~50000)
  grayscale?: boolean;
  adj?: number; // OOXML adj (첫 번째 조정값) — prstGeom avLst
  ph?: 'ftr' | 'dt';
}

interface GroupOp {
  name: string;
  el: GroupEl;
  children: (string | GroupOp)[]; // string = 개체 토큰
}

interface SlidePost {
  ops: Map<string, ObjOp>;
  groups: GroupOp[];
  transition?: Transition;
  bgGradient?: Extract<Fill, { type: 'gradient' }>;
}

/** 도형 종류별 adj[0](0~1) → OOXML adj 값 (지원하는 것만) */
function ooxmlAdj(kind: ShapeKind, v: number): number | undefined {
  const x = clamp(v, 0, 1);
  switch (kind) {
    case 'roundRect':
    case 'snipRect':
    case 'plaque':
    case 'can':
    case 'cube':
      return Math.round(x * 50000);
    case 'triangle':
      return Math.round(x * 100000);
    case 'parallelogram':
    case 'trapezoid':
    case 'hexagon':
    case 'octagon':
    case 'chevron':
    case 'homePlate':
      return Math.round(x * 100000);
    case 'donut':
    case 'noSmoking':
    case 'frame':
      return Math.round(x * 50000);
    default:
      return undefined;
  }
}

/* ------------------------------------------------------------------ 내보내기 본체 */

interface ExportState {
  pres: Presentation;
  pptx: pptxgen;
  slideIndex: Map<string, number>;
  counter: number;
}

function token(st: ExportState) {
  st.counter += 1;
  return `__pxo${st.counter}__`;
}

function baseOp(el: SlideElement, fallbackName: string): ObjOp {
  return { name: el.name || fallbackName, hidden: el.hidden || undefined, alt: el.alt || undefined };
}

function addShapeEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: ShapeEl, collect: (t: string) => void) {
  const theme = st.pres.theme;
  const opacity = el.opacity ?? 1;
  const text = el.text;
  const hasText = !!text && !htmlIsEmpty(text.html);
  const hasFill = el.fill && el.fill.type !== 'none';
  const hasStroke = !!el.stroke && el.stroke.width > 0;
  if (el.placeholder && !hasText && !hasFill && !hasStroke) return; // 빈 개체 틀은 생략

  // 이미지 채우기 → 같은 자리에 그림을 먼저 넣는다
  if (el.fill && el.fill.type === 'image' && el.fill.src) {
    const t = token(st);
    const img: pptxgen.ImageProps = {
      x: inch(el.x), y: inch(el.y), w: inch(el.w), h: inch(el.h),
      rotate: el.rot || undefined,
      flipH: el.flipH || undefined,
      flipV: el.flipV || undefined,
      objectName: t,
    };
    if (el.fill.src.startsWith('data:')) img.data = el.fill.src;
    else img.path = el.fill.src;
    if (opacity < 1) img.transparency = transpOf(opacity);
    slide.addImage(img);
    post.ops.set(t, { name: (el.name || 'Picture') + ' fill', hidden: el.hidden || undefined });
    collect(t);
  }

  const t = token(st);
  const prst = SHAPE_EXPORT_NAME[el.shape] ?? el.shape ?? 'rect';
  const isTitle = el.placeholder === 'title';
  const runs: pptxgen.TextProps[] = hasText
    ? bodyToRuns(text, { theme, isTitle, slideIndex: st.slideIndex, elLink: el.link, opacity })
    : [{ text: '', options: { fontSize: text?.fontSize || 18, fontFace: text?.fontFamily || themeFont(theme, isTitle), color: hexOf(text?.color || themeTextColor(theme, isTitle)) } }];
  const inset = text?.inset ?? [7.2, 3.6, 7.2, 3.6];
  const opts: pptxgen.TextPropsOptions = {
    x: inch(el.x),
    y: inch(el.y),
    w: inch(el.w),
    h: inch(el.h),
    shape: prst as pptxgen.SHAPE_NAME,
    objectName: t,
    margin: [inset[0], inset[2], inset[3], inset[1]], // pptxgenjs: [L, R, B, T]
    valign: text?.vAlign ?? 'top',
    wrap: text ? text.wrap !== false : true,
    fit: text?.autofit ?? 'none',
  };
  if (el.textbox) opts.isTextBox = true;
  if (el.rot) opts.rotate = el.rot;
  if (el.flipH) opts.flipH = true;
  if (el.flipV) opts.flipV = true;
  if (el.fill?.type !== 'image') {
    const fp = fillProps(el.fill, opacity);
    if (fp) opts.fill = fp;
  }
  const lp = lineProps(el.stroke, opacity);
  if (lp) opts.line = lp;
  const sh = shadowProps(el.shadow);
  if (sh) opts.shadow = sh;
  if (text?.direction === 'vertical') opts.vert = 'eaVert';
  else if (text?.direction === 'rotate270') opts.vert = 'vert270';

  const op = baseOp(el, isTitle ? 'Title' : el.textbox ? 'TextBox' : 'Shape');
  if (el.fill?.type === 'gradient' && el.fill.stops.length > 1) {
    op.gradient = el.fill;
    op.opacity = opacity;
  }
  if (text?.columns && text.columns > 1) op.numCol = Math.round(text.columns);
  if (el.adj && typeof el.adj[0] === 'number') {
    if (prst === 'roundRect') {
      opts.rectRadius = inch((clamp(el.adj[0], 0, 1) * Math.min(el.w, el.h)) / 2);
    } else {
      const a = ooxmlAdj(el.shape, el.adj[0]);
      if (a !== undefined) op.adj = a;
    }
  }
  slide.addText(runs, opts);
  post.ops.set(t, op);
  collect(t);
}

function addLineEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: LineEl, collect: (t: string) => void) {
  const t = token(st);
  const lp = lineProps(el.stroke, el.opacity ?? 1, el.startArrow, el.endArrow) ?? { color: '000000', width: 1 };
  const prst = el.connector === 'elbow' ? 'bentConnector3' : el.connector === 'curved' ? 'curvedConnector3' : 'line';
  const opts: pptxgen.ShapeProps = {
    x: inch(el.x),
    y: inch(el.y),
    w: inch(Math.max(0, el.w)),
    h: inch(Math.max(0, el.h)),
    line: lp,
    objectName: t,
  };
  if (el.flipH) opts.flipH = true;
  if (el.flipV) opts.flipV = true;
  if (el.rot) opts.rotate = el.rot;
  const sh = shadowProps(el.shadow);
  if (sh) opts.shadow = sh;
  slide.addShape(prst as pptxgen.SHAPE_NAME, opts);
  post.ops.set(t, baseOp(el, 'Line'));
  collect(t);
}

function addImageEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: ImageEl, collect: (t: string) => void) {
  if (!el.src) return;
  const t = token(st);
  const img: pptxgen.ImageProps = {
    x: inch(el.x), y: inch(el.y), w: inch(el.w), h: inch(el.h),
    objectName: t,
    altText: el.alt || '',
  };
  if (el.src.startsWith('data:')) img.data = el.src;
  else img.path = el.src;
  if (el.rot) img.rotate = el.rot;
  if (el.flipH) img.flipH = true;
  if (el.flipV) img.flipV = true;
  const opacity = el.opacity ?? 1;
  if (opacity < 1) img.transparency = transpOf(opacity);
  const sh = shadowProps(el.shadow);
  if (sh) img.shadow = sh;
  const ctx: TextCtx = { theme: st.pres.theme, isTitle: false, slideIndex: st.slideIndex, opacity: 1 };
  const hl = hyperlinkFor(el.link, ctx);
  if (hl) img.hyperlink = hl;
  slide.addImage(img);
  const op = baseOp(el, 'Picture');
  if (el.crop && el.crop.some((v) => v > 0)) op.crop = el.crop;
  if (el.stroke && el.stroke.width > 0) op.imgStroke = el.stroke;
  if (el.radius && el.radius > 0) {
    const m = Math.min(el.w, el.h);
    op.imgRadiusAdj = m > 0 ? Math.round(clamp(el.radius / m, 0, 0.5) * 100000) : 0;
  }
  if (el.filters?.grayscale && el.filters.grayscale >= 0.5) op.grayscale = true;
  post.ops.set(t, op);
  collect(t);
}

function addTableEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: TableEl, collect: (t: string) => void) {
  if (!el.rows.length || !el.rows[0].length) return;
  const theme = st.pres.theme;
  const t = token(st);
  const nCols = Math.max(el.colW.length, ...el.rows.map((r) => r.length));
  const colW = Array.from({ length: nCols }, (_, i) => el.colW[i] ?? el.w / nCols);
  const rowH = el.rows.map((_, i) => el.rowH[i] ?? el.h / el.rows.length);
  const style = el.styleColor || theme.colors.accent1;
  const bandA = shadeHex(style, 0.78);
  const bandB = shadeHex(style, 0.9);
  const borderC = parseColor(el.borderColor);
  const border: pptxgen.BorderProps =
    el.borderWidth > 0 && borderC && borderC.a > 0 ? { type: 'solid', color: borderC.hex, pt: el.borderWidth } : { type: 'none' };
  const fontFamily = el.fontFamily || theme.fonts.minor || 'Calibri';
  const lastIdx = el.rows.length - 1;
  const rows: pptxgen.TableRow[] = el.rows.map((row, ri) => {
    const isHeader = el.headerRow && ri === 0;
    const isLast = !!el.lastRow && ri === lastIdx && ri > 0;
    const bodyIdx = ri - (el.headerRow ? 1 : 0);
    const cells: pptxgen.TableCell[] = [];
    row.forEach((cell, ci) => {
      if (cell.merged) return;
      const strong = isHeader || isLast || (el.firstCol && ci === 0);
      let fill: string | undefined = cell.fill;
      if (!fill) {
        if (isHeader) fill = style;
        else if (el.bandedRows) fill = bodyIdx % 2 === 0 ? bandA : bandB;
        else if (el.bandedCols) fill = ci % 2 === 0 ? bandA : bandB;
      }
      const defColor = isHeader ? '#ffffff' : themeTextColor(theme, false);
      const body: TextBody = {
        html: cell.html,
        vAlign: cell.vAlign ?? 'middle',
        inset: [7.2, 3.6, 7.2, 3.6],
        autofit: 'none',
        wrap: true,
        fontFamily,
        fontSize: el.fontSize || 14,
        color: cell.color || defColor,
        bold: cell.bold ?? strong,
        align: cell.align ?? 'left',
        lineHeight: 1,
      };
      let text = bodyToRuns(body, { theme, isTitle: false, slideIndex: st.slideIndex, opacity: el.opacity ?? 1 });
      if (!text.length) text = [{ text: '', options: { fontSize: body.fontSize, fontFace: fontFamily, color: hexOf(body.color) } }];
      const fc = parseColor(fill);
      const o: pptxgen.TableCellProps = {
        valign: body.vAlign,
        align: body.align,
        border: [{ ...border }, { ...border }, { ...border }, { ...border }],
        margin: [3.6, 7.2, 3.6, 7.2],
      };
      if (fc && fc.a > 0) o.fill = fc.a < 1 ? { color: fc.hex, transparency: transpOf(fc.a) } : { color: fc.hex };
      if (cell.colspan && cell.colspan > 1) o.colspan = cell.colspan;
      if (cell.rowspan && cell.rowspan > 1) o.rowspan = cell.rowspan;
      cells.push({ text: text as unknown as pptxgen.TableCell[], options: o });
    });
    return cells;
  });
  const opts: pptxgen.TableProps = {
    x: inch(el.x),
    y: inch(el.y),
    w: inch(el.w),
    h: inch(rowH.reduce((a, b) => a + b, 0)),
    colW: colW.map(inch),
    rowH: rowH.map(inch),
    objectName: t,
    fontFace: fontFamily,
    fontSize: el.fontSize || 14,
  };
  slide.addTable(rows, opts);
  post.ops.set(t, baseOp(el, 'Table'));
  collect(t);
}

function shadeHex(c: string, amount: number): string {
  const p = parseColor(c) ?? { hex: '4472C4', a: 1 };
  const n = parseInt(p.hex, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * amount));
  return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
}

function addChartEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: ChartEl, collect: (t: string) => void) {
  if (!el.series.length) return;
  const theme = st.pres.theme;
  const t = token(st);
  const accents = [theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6];
  const cats = el.categories.length ? el.categories : (el.series[0]?.values ?? []).map((_, i) => String(i + 1));
  const n = cats.length;
  const vals = (v: number[]) => Array.from({ length: n }, (_, i) => (Number.isFinite(v[i]) ? Number(v[i]) : 0));
  let type: pptxgen.CHART_NAME;
  const extra: pptxgen.IChartOpts = {};
  switch (el.chartType) {
    case 'column':
      type = 'bar';
      extra.barDir = 'col';
      extra.barGrouping = 'clustered';
      break;
    case 'stackedColumn':
      type = 'bar';
      extra.barDir = 'col';
      extra.barGrouping = 'stacked';
      extra.barOverlapPct = 100;
      break;
    case 'bar':
      type = 'bar';
      extra.barDir = 'bar';
      extra.barGrouping = 'clustered';
      break;
    case 'stackedBar':
      type = 'bar';
      extra.barDir = 'bar';
      extra.barGrouping = 'stacked';
      extra.barOverlapPct = 100;
      break;
    case 'line':
      type = 'line';
      extra.lineSize = 2;
      extra.lineDataSymbol = 'circle';
      break;
    case 'area':
      type = 'area';
      break;
    case 'pie':
      type = 'pie';
      break;
    case 'doughnut':
      type = 'doughnut';
      extra.holeSize = 50;
      break;
    case 'scatter':
      type = 'scatter';
      extra.lineSize = 0;
      extra.lineDataSymbol = 'circle';
      extra.lineDataSymbolSize = 7;
      break;
    case 'radar':
      type = 'radar';
      extra.radarStyle = 'marker';
      break;
    default:
      type = 'bar';
      extra.barDir = 'col';
  }
  const isPie = type === 'pie' || type === 'doughnut';
  let data: pptxgen.OptsChartData[];
  if (type === 'scatter') {
    const xs = cats.map((c, i) => {
      const v = parseFloat(c);
      return Number.isFinite(v) ? v : i + 1;
    });
    data = [{ name: 'X', values: xs }, ...el.series.map((s) => ({ name: s.name, values: vals(s.values) }))];
  } else if (isPie) {
    const s = el.series[0];
    data = [{ name: s.name, labels: cats, values: vals(s.values) }];
  } else {
    data = el.series.map((s) => ({ name: s.name, labels: cats, values: vals(s.values) }));
  }
  const font = el.fontFamily || theme.fonts.minor || 'Calibri';
  const fs = el.fontSize || 12;
  const tc = hexOf(el.textColor || themeTextColor(theme, false), '404040');
  const legendPos = ({ bottom: 'b', top: 't', left: 'l', right: 'r' } as const)[el.legend as 'bottom'];
  const opts: pptxgen.IChartOpts = {
    x: inch(el.x),
    y: inch(el.y),
    w: inch(el.w),
    h: inch(el.h),
    objectName: t,
    altText: el.alt || '',
    chartColors: el.series.map((s, i) => hexOf(s.color || accents[i % accents.length])),
    showTitle: !!el.title,
    title: el.title || undefined,
    titleFontFace: font,
    titleFontSize: Math.round(fs * 1.4),
    titleColor: tc,
    showLegend: el.legend !== 'none',
    legendPos: legendPos ?? 'b',
    legendFontFace: font,
    legendFontSize: fs,
    legendColor: tc,
    showValue: !!el.dataLabels,
    dataLabelColor: tc,
    dataLabelFontFace: font,
    dataLabelFontSize: Math.max(6, fs - 1),
    catAxisLabelColor: tc,
    catAxisLabelFontFace: font,
    catAxisLabelFontSize: fs,
    valAxisLabelColor: tc,
    valAxisLabelFontFace: font,
    valAxisLabelFontSize: fs,
    valGridLine: el.gridlines ? { color: 'D9D9D9', size: 0.75, style: 'solid' } : { style: 'none' },
    catGridLine: { style: 'none' },
    ...extra,
  };
  if (isPie) {
    // 파이 조각 색: 첫 계열 색 → 강조색 순
    opts.chartColors = cats.map((_, i) => hexOf(accents[i % accents.length]));
    if (el.series[0]?.color) opts.chartColors[0] = hexOf(el.series[0].color);
    if (el.dataLabels) opts.dataLabelPosition = 'bestFit';
  }
  slide.addChart(type, data, opts);
  post.ops.set(t, baseOp(el, 'Chart'));
  collect(t);
}

function addMediaEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: MediaEl, collect: (t: string) => void) {
  const t = token(st);
  const base = { x: inch(el.x), y: inch(el.y), w: inch(el.w), h: inch(el.h), objectName: t };
  const cover = el.poster && /^data:image\/[\w+.-]+;base64,/.test(el.poster) ? el.poster : undefined;
  try {
    if (el.kind === 'youtube') {
      const id = el.src.replace(/^.*(?:v=|youtu\.be\/|embed\/)/, '').replace(/[?&#].*$/, '');
      slide.addMedia({ ...base, type: 'online', link: `https://www.youtube.com/embed/${id}`, ...(cover ? { cover } : {}) });
    } else if (el.src.startsWith('data:') && el.src.includes('base64,')) {
      const extn = (el.src.match(/^data:[\w-]+\/([\w.+-]+)[;,]/)?.[1] ?? (el.kind === 'audio' ? 'mp3' : 'mp4')).replace('mpeg', el.kind === 'audio' ? 'mp3' : 'mpeg').replace('quicktime', 'mov');
      slide.addMedia({ ...base, type: el.kind, data: el.src, extn, ...(cover ? { cover } : {}) });
    } else {
      throw new Error('unsupported media source');
    }
  } catch {
    // 미디어를 넣을 수 없으면 포스터 그림 또는 자리 표시 도형
    if (cover) slide.addImage({ ...base, data: cover });
    else
      slide.addText(el.kind === 'audio' ? '♪' : '▶', {
        ...base, shape: 'rect', fill: { color: '222222' }, color: 'FFFFFF', fontSize: 24, align: 'center', valign: 'middle',
      });
  }
  post.ops.set(t, baseOp(el, el.kind === 'audio' ? 'Audio' : 'Video'));
  collect(t);
}

function addGroupEl(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: GroupEl, collect: (item: string | GroupOp) => void) {
  const g: GroupOp = { name: el.name || 'Group', el, children: [] };
  for (const child of el.children) {
    addElement(st, slide, post, child, (item) => g.children.push(item));
  }
  if (g.children.length) collect(g);
}

function addElement(st: ExportState, slide: pptxgen.Slide, post: SlidePost, el: SlideElement, collect: (item: string | GroupOp) => void) {
  try {
    switch (el.type) {
      case 'shape':
        addShapeEl(st, slide, post, el, collect);
        break;
      case 'line':
        addLineEl(st, slide, post, el, collect);
        break;
      case 'image':
        addImageEl(st, slide, post, el, collect);
        break;
      case 'table':
        addTableEl(st, slide, post, el, collect);
        break;
      case 'chart':
        addChartEl(st, slide, post, el, collect);
        break;
      case 'media':
        addMediaEl(st, slide, post, el, collect);
        break;
      case 'group':
        addGroupEl(st, slide, post, el, collect);
        break;
      default:
        break;
    }
  } catch (err) {
    console.warn('[pptxExport] 개체를 내보내지 못했어요', el, err);
  }
}

function setBackground(slide: pptxgen.Slide, post: SlidePost, fill: Fill | undefined) {
  if (!fill || fill.type === 'none') {
    slide.background = { color: 'FFFFFF' };
    return;
  }
  if (fill.type === 'image') {
    if (fill.src.startsWith('data:')) slide.background = { data: fill.src };
    else slide.background = { path: fill.src };
    return;
  }
  const c = parseColor(fillFirstColor(fill)) ?? { hex: 'FFFFFF', a: 1 };
  slide.background = c.a < 1 ? { color: c.hex, transparency: transpOf(c.a) } : { color: c.hex };
  if (fill.type === 'gradient' && fill.stops.length > 1) post.bgGradient = fill;
}

function addFooter(st: ExportState, slide: pptxgen.Slide, post: SlidePost, s: Slide) {
  const f = st.pres.footer;
  if (!f) return;
  if (f.hideOnTitle && s.layout === 'title') return;
  const W = st.pres.width;
  const H = st.pres.height;
  const color = hexOf(st.pres.theme.textColor || '#7f7f7f', '7F7F7F');
  const font = st.pres.theme.fonts.minor || 'Calibri';
  const y = inch(H - H * 0.075);
  const h = inch(H * 0.055);
  if (f.text) {
    const t = token(st);
    slide.addText(f.text, { x: inch(W * 0.33), y, w: inch(W * 0.34), h, fontSize: 12, fontFace: font, color, align: 'center', valign: 'middle', objectName: t, transparency: 25 });
    post.ops.set(t, { name: 'Footer', ph: 'ftr' });
  }
  if (f.showDate) {
    const t = token(st);
    const d = new Date();
    const txt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    slide.addText(txt, { x: inch(W * 0.07), y, w: inch(W * 0.22), h, fontSize: 12, fontFace: font, color, align: 'left', valign: 'middle', objectName: t, transparency: 25 });
    post.ops.set(t, { name: 'Date', ph: 'dt' });
  }
  if (f.showNumber) {
    slide.slideNumber = { x: inch(W * 0.71), y, w: inch(W * 0.22), h, fontSize: 12, fontFace: font, color, align: 'right', valign: 'middle' };
  }
}

/* ------------------------------------------------------------------ XML 후처리 */

function parseXml(xml: string): Document | null {
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) return null;
    return doc;
  } catch {
    return null;
  }
}

function serialize(doc: Document): string {
  let s = new XMLSerializer().serializeToString(doc);
  if (!s.startsWith('<?xml')) s = XML_HEADER + s;
  return s;
}

/** 이름공간이 선언된 XML 조각 → 대상 문서의 노드 */
function frag(doc: Document, xml: string): Element {
  const wrapped = `<root xmlns:a="${NS_A}" xmlns:p="${NS_P}" xmlns:r="${NS_R}" xmlns:mc="${NS_MC}" xmlns:p14="${NS_P14}">${xml}</root>`;
  const d = new DOMParser().parseFromString(wrapped, 'application/xml');
  return doc.importNode(d.documentElement.firstElementChild as Element, true) as Element;
}

const kids = (el: Element, local: string) => Array.from(el.children).filter((c) => c.localName === local);
const kid = (el: Element | null | undefined, local: string): Element | undefined =>
  el ? Array.from(el.children).find((c) => c.localName === local) : undefined;

function gradXml(g: Extract<Fill, { type: 'gradient' }>, opacity = 1): string {
  const stops = [...g.stops].sort((a, b) => a.pos - b.pos);
  const gs = stops
    .map((s) => {
      const c = parseColor(s.color) ?? { hex: 'FFFFFF', a: 1 };
      const a = c.a * opacity;
      const alpha = a < 1 ? `<a:alpha val="${Math.round(a * 100000)}"/>` : '';
      return `<a:gs pos="${Math.round(clamp(s.pos, 0, 100) * 1000)}"><a:srgbClr val="${c.hex}">${alpha}</a:srgbClr></a:gs>`;
    })
    .join('');
  const shade =
    g.kind === 'radial'
      ? '<a:path path="circle"><a:fillToRect l="50000" t="50000" r="50000" b="50000"/></a:path>'
      : `<a:lin ang="${Math.round(((((g.angle ?? 90) - 90) % 360) + 360) % 360) * 60000}" scaled="0"/>`;
  return `<a:gradFill flip="none" rotWithShape="1"><a:gsLst>${gs}</a:gsLst>${shade}</a:gradFill>`;
}

const FILL_TAGS = new Set(['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill']);

function replaceSpPrFill(doc: Document, spPr: Element, xml: string) {
  const old = Array.from(spPr.children).find((c) => FILL_TAGS.has(c.localName));
  const node = frag(doc, xml);
  if (old) spPr.replaceChild(node, old);
  else {
    const geom = Array.from(spPr.children).find((c) => c.localName === 'prstGeom' || c.localName === 'custGeom');
    if (geom && geom.nextSibling) spPr.insertBefore(node, geom.nextSibling);
    else spPr.appendChild(node);
  }
}

function strokeXml(s: Stroke): string {
  const c = parseColor(s.color) ?? { hex: '000000', a: 1 };
  const alpha = c.a < 1 ? `<a:alpha val="${Math.round(c.a * 100000)}"/>` : '';
  return `<a:ln w="${emu(s.width)}"><a:solidFill><a:srgbClr val="${c.hex}">${alpha}</a:srgbClr></a:solidFill><a:prstDash val="${DASH_MAP[s.dash] ?? 'solid'}"/></a:ln>`;
}

const SPD = (d: number) => (d <= 0.5 ? 'fast' : d <= 0.75 ? 'med' : 'slow');
const DIR: Record<string, string> = { left: 'l', right: 'r', top: 'u', bottom: 'd' };

function transitionXml(tr: Transition): string | null {
  const type = tr.type || 'none';
  const hasAdv = tr.advanceAfter !== undefined && tr.advanceAfter >= 0;
  const noClick = tr.advanceOnClick === false;
  if (type === 'none' && !hasAdv && !noClick) return null;
  const dir = tr.direction ? DIR[tr.direction] : undefined;
  const dirAttr = (def: string) => ` dir="${dir ?? def}"`;
  let inner = '';
  let p14Inner = '';
  switch (type) {
    case 'none':
      inner = '';
      break;
    case 'fade':
      inner = '<p:fade/>';
      break;
    case 'push':
      inner = `<p:push${dirAttr('u')}/>`;
      break;
    case 'wipe':
      inner = `<p:wipe${dirAttr('r')}/>`;
      break;
    case 'split':
      inner = '<p:split orient="horz" dir="out"/>';
      break;
    case 'cover':
      inner = `<p:cover${dirAttr('l')}/>`;
      break;
    case 'uncover':
      inner = `<p:pull${dirAttr('l')}/>`;
      break;
    case 'zoom':
      inner = '<p:zoom/>';
      break;
    case 'clock':
      inner = '<p:wheel spokes="1"/>';
      break;
    case 'shape':
      inner = '<p:circle/>';
      break;
    case 'reveal':
      inner = '<p:fade thruBlk="1"/>';
      p14Inner = `<p14:reveal${dir === 'r' ? ' dir="r"' : ''}/>`;
      break;
    case 'flip':
      inner = '<p:fade/>';
      p14Inner = `<p14:flip${dir === 'r' ? ' dir="r"' : ''}/>`;
      break;
    case 'gallery':
      inner = '<p:fade/>';
      p14Inner = `<p14:gallery${dir === 'r' ? ' dir="r"' : ''}/>`;
      break;
    case 'cube':
      inner = '<p:fade/>';
      p14Inner = '<p14:prism isContent="1"/>';
      break;
    case 'ripple':
      inner = '<p:fade/>';
      p14Inner = '<p14:ripple/>';
      break;
    case 'morph':
      inner = '<p:fade/>';
      break;
    default:
      inner = '<p:fade/>';
  }
  const attrs = (p14: boolean) =>
    ` spd="${SPD(tr.duration ?? 0.7)}"` +
    (p14 ? ` p14:dur="${Math.round((tr.duration ?? 0.7) * 1000)}"` : '') +
    (noClick ? ' advClick="0"' : '') +
    (hasAdv ? ` advTm="${Math.round((tr.advanceAfter as number) * 1000)}"` : '');
  return (
    `<mc:AlternateContent xmlns:mc="${NS_MC}"><mc:Choice xmlns:p14="${NS_P14}" Requires="p14">` +
    `<p:transition${attrs(true)}>${p14Inner || inner}</p:transition></mc:Choice>` +
    `<mc:Fallback><p:transition${attrs(false)}>${inner}</p:transition></mc:Fallback></mc:AlternateContent>`
  );
}

function bboxOfGroup(g: GroupOp): { x: number; y: number; w: number; h: number } {
  return { x: g.el.x, y: g.el.y, w: Math.max(0, g.el.w), h: Math.max(0, g.el.h) };
}

function postSlide(xml: string, post: SlidePost): string {
  const doc = parseXml(xml);
  if (!doc) return xml;
  const spTree = doc.getElementsByTagNameNS(NS_P, 'spTree')[0];
  if (!spTree) return xml;

  // 토큰 → 최상위 개체 요소
  const byToken = new Map<string, Element>();
  const cNvPrs = Array.from(doc.getElementsByTagNameNS(NS_P, 'cNvPr'));
  for (const c of cNvPrs) {
    const name = c.getAttribute('name') || '';
    if (!name.startsWith('__pxo')) continue;
    let top: Element | null = c;
    while (top && top.parentElement !== spTree) top = top.parentElement;
    if (top) byToken.set(name, top);
    const op = post.ops.get(name);
    c.setAttribute('name', op?.name || 'Object');
    if (op?.hidden) c.setAttribute('hidden', '1');
    if (op?.alt) c.setAttribute('descr', op.alt);
    else if (c.hasAttribute('descr')) c.removeAttribute('descr');
  }

  // 개체별 후처리
  post.ops.forEach((op, tok) => {
    const el = byToken.get(tok);
    if (!el) return;
    try {
      const spPr = kid(el, 'spPr');
      if (op.ph) {
        const nvPr = kid(kid(el, 'nvSpPr'), 'nvPr');
        if (nvPr && !kid(nvPr, 'ph')) nvPr.insertBefore(frag(doc, `<p:ph type="${op.ph}" sz="quarter"/>`), nvPr.firstChild);
      }
      if (op.gradient && spPr) replaceSpPrFill(doc, spPr, gradXml(op.gradient, op.opacity ?? 1));
      if (op.adj !== undefined && spPr) {
        const geom = kid(spPr, 'prstGeom');
        const av = kid(geom, 'avLst');
        if (av && !kid(av, 'gd')) av.appendChild(frag(doc, `<a:gd name="adj" fmla="val ${op.adj}"/>`));
      }
      if (op.numCol) {
        const bodyPr = kid(kid(el, 'txBody'), 'bodyPr');
        if (bodyPr) {
          bodyPr.setAttribute('numCol', String(op.numCol));
          bodyPr.setAttribute('spcCol', String(emu(18)));
        }
      }
      if (el.localName === 'pic') {
        const blipFill = kid(el, 'blipFill');
        if (op.crop && blipFill) {
          const [l, t, r, b] = op.crop.map((v) => Math.round(clamp(v, 0, 0.99) * 100000));
          kids(blipFill, 'srcRect').forEach((n) => blipFill.removeChild(n));
          const stretch = kid(blipFill, 'stretch');
          const sr = frag(doc, `<a:srcRect l="${l}" t="${t}" r="${r}" b="${b}"/>`);
          if (stretch) blipFill.insertBefore(sr, stretch);
          else blipFill.appendChild(sr);
        }
        if (op.grayscale && blipFill) {
          const blip = kid(blipFill, 'blip');
          if (blip) blip.insertBefore(frag(doc, '<a:grayscl/>'), blip.firstChild);
        }
        if (spPr) {
          if (op.imgRadiusAdj !== undefined) {
            const geom = kid(spPr, 'prstGeom');
            if (geom) spPr.replaceChild(frag(doc, `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${op.imgRadiusAdj}"/></a:avLst></a:prstGeom>`), geom);
          }
          if (op.imgStroke) {
            const ln = frag(doc, strokeXml(op.imgStroke));
            const effect = kid(spPr, 'effectLst');
            if (effect) spPr.insertBefore(ln, effect);
            else spPr.appendChild(ln);
          }
        }
      }
    } catch (err) {
      console.warn('[pptxExport] 후처리 실패', err);
    }
  });

  // 그룹 만들기 (자식 개체는 절대 좌표 → chOff/chExt = off/ext)
  let nextId = 5000;
  const buildGroup = (g: GroupOp): Element | null => {
    const nodes: Element[] = [];
    for (const c of g.children) {
      const n = typeof c === 'string' ? byToken.get(c) : buildGroup(c);
      if (n) nodes.push(n);
    }
    if (!nodes.length) return null;
    const b = bboxOfGroup(g);
    const rot = g.el.rot ? ` rot="${Math.round(g.el.rot * 60000)}"` : '';
    const flips = (g.el.flipH ? ' flipH="1"' : '') + (g.el.flipV ? ' flipV="1"' : '');
    const grp = frag(
      doc,
      `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${nextId++}" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
        `<p:grpSpPr><a:xfrm${rot}${flips}><a:off x="${emu(b.x)}" y="${emu(b.y)}"/><a:ext cx="${emu(b.w)}" cy="${emu(b.h)}"/>` +
        `<a:chOff x="${emu(b.x)}" y="${emu(b.y)}"/><a:chExt cx="${emu(b.w)}" cy="${emu(b.h)}"/></a:xfrm></p:grpSpPr></p:grpSp>`,
    );
    const cnv = grp.getElementsByTagNameNS(NS_P, 'cNvPr')[0];
    cnv.setAttribute('name', g.name);
    if (g.el.hidden) cnv.setAttribute('hidden', '1');
    nodes[0].parentNode?.insertBefore(grp, nodes[0]);
    nodes.forEach((n) => grp.appendChild(n));
    return grp;
  };
  for (const g of post.groups) {
    try {
      buildGroup(g);
    } catch (err) {
      console.warn('[pptxExport] 그룹 실패', err);
    }
  }

  // 문단마다 a:pPr 는 하나만 (pptxgenjs 는 런마다 pPr 를 만든다)
  for (const p of Array.from(doc.getElementsByTagNameNS(NS_A, 'p'))) {
    const pprs = kids(p, 'pPr');
    for (let i = 1; i < pprs.length; i++) p.removeChild(pprs[i]);
    if (pprs[0] && p.firstElementChild !== pprs[0]) p.insertBefore(pprs[0], p.firstChild);
  }
  // 빈 <a:ln> → 선 없음
  for (const ln of Array.from(doc.getElementsByTagNameNS(NS_A, 'ln'))) {
    if (ln.parentElement?.localName !== 'spPr') continue;
    const hasFill = Array.from(ln.children).some((c) => FILL_TAGS.has(c.localName));
    if (!hasFill) ln.insertBefore(frag(doc, '<a:noFill/>'), ln.firstChild);
  }
  // 슬라이드 배경 그라데이션
  if (post.bgGradient) {
    const bgPr = doc.getElementsByTagNameNS(NS_P, 'bgPr')[0];
    if (bgPr) {
      const old = Array.from(bgPr.children).find((c) => FILL_TAGS.has(c.localName));
      const node = frag(doc, gradXml(post.bgGradient));
      if (old) bgPr.replaceChild(node, old);
      else bgPr.insertBefore(node, bgPr.firstChild);
      if (!kid(bgPr, 'effectLst')) bgPr.appendChild(frag(doc, '<a:effectLst/>'));
    }
  }
  // cNvPr id 중복 제거 (미디어 개체는 rId 와 묶여 있어 그대로 둔다)
  const used = new Set<string>();
  const all = Array.from(doc.getElementsByTagNameNS(NS_P, 'cNvPr'));
  const isMedia = (c: Element) => !!c.parentElement?.parentElement?.getElementsByTagNameNS(NS_A, 'videoFile').length || !!c.parentElement?.parentElement?.getElementsByTagNameNS(NS_A, 'audioFile').length;
  all.filter(isMedia).forEach((c) => used.add(c.getAttribute('id') || ''));
  let id = 2;
  for (const c of all) {
    if (isMedia(c)) continue;
    if (c.getAttribute('id') === '1' && c.parentElement?.parentElement === spTree) {
      used.add('1');
      continue;
    }
    while (used.has(String(id)) || id === 1) id++;
    c.setAttribute('id', String(id));
    used.add(String(id));
  }
  // 전환 효과
  if (post.transition) {
    const x = transitionXml(post.transition);
    if (x) {
      const root = doc.documentElement;
      const clr = kid(root, 'clrMapOvr');
      const node = frag(doc, x);
      if (clr && clr.nextSibling) root.insertBefore(node, clr.nextSibling);
      else if (clr) root.appendChild(node);
      else root.appendChild(node);
    }
  }
  return serialize(doc);
}

function postNotes(xml: string): string {
  if (!/\n/.test(xml.slice(xml.indexOf('<p:spTree')))) return xml;
  const doc = parseXml(xml);
  if (!doc) return xml;
  for (const sp of Array.from(doc.getElementsByTagNameNS(NS_P, 'sp'))) {
    const ph = sp.getElementsByTagNameNS(NS_P, 'ph')[0];
    if (!ph || ph.getAttribute('type') !== 'body') continue;
    const txBody = kid(sp, 'txBody');
    if (!txBody) continue;
    const ps = kids(txBody, 'p');
    const text = ps.map((p) => Array.from(p.getElementsByTagNameNS(NS_A, 't')).map((t) => t.textContent || '').join('')).join('\n');
    ps.forEach((p) => txBody.removeChild(p));
    text
      .replace(/\r/g, '')
      .split('\n')
      .forEach((line) => {
        const p = frag(doc, line ? '<a:p><a:r><a:rPr lang="ko-KR" dirty="0"/><a:t></a:t></a:r></a:p>' : '<a:p><a:endParaRPr lang="ko-KR" dirty="0"/></a:p>');
        const t = p.getElementsByTagNameNS(NS_A, 't')[0];
        if (t) t.textContent = line;
        txBody.appendChild(p);
      });
  }
  return serialize(doc);
}

function postTheme(xml: string, theme: Theme): string {
  const doc = parseXml(xml);
  if (!doc) return xml;
  const scheme = doc.getElementsByTagNameNS(NS_A, 'clrScheme')[0];
  if (scheme) {
    scheme.setAttribute('name', theme.name || 'Custom');
    const keys: (keyof Theme['colors'])[] = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
    for (const k of keys) {
      const el = kid(scheme, k);
      const col = theme.colors[k];
      if (!el || !col) continue;
      while (el.firstChild) el.removeChild(el.firstChild);
      el.appendChild(frag(doc, `<a:srgbClr val="${hexOf(col)}"/>`));
    }
  }
  const eaWanted = (f: string) => /[^\x00-\x7f]/.test(f) || /(KR|Korean|Gothic|Myeongjo|Pretendard|Nanum|Malgun|Batang|Gulim|Dotum|Spoqa|Apple SD)/i.test(f);
  const setFont = (tag: string, font: string) => {
    const el = doc.getElementsByTagNameNS(NS_A, tag)[0];
    if (!el || !font) return;
    const latin = kid(el, 'latin');
    if (latin) {
      latin.setAttribute('typeface', font);
      latin.removeAttribute('panose');
    }
    const ea = kid(el, 'ea');
    if (ea && eaWanted(font)) ea.setAttribute('typeface', font);
  };
  setFont('majorFont', theme.fonts.major);
  setFont('minorFont', theme.fonts.minor);
  return serialize(doc);
}

/* ------------------------------------------------------------------ 공개 API */

export async function exportPptx(pres: Presentation): Promise<Blob> {
  themeForColors = pres.theme;
  const pptx = new pptxgen();
  const W = pres.width || 960;
  const H = pres.height || 540;
  pptx.defineLayout({ name: 'APP_LAYOUT', width: inch(W), height: inch(H) });
  pptx.layout = 'APP_LAYOUT';
  pptx.title = pres.title || '';
  if (pres.author) pptx.author = pres.author;
  pptx.company = '';
  pptx.theme = { headFontFace: pres.theme.fonts.major || 'Calibri Light', bodyFontFace: pres.theme.fonts.minor || 'Calibri' };

  const slideIndex = new Map<string, number>();
  pres.slides.forEach((s, i) => slideIndex.set(s.id, i + 1));
  const st: ExportState = { pres, pptx, slideIndex, counter: 0 };
  const posts: SlidePost[] = [];

  const useSections = pres.slides.some((s) => s.section);
  let sectionTitle: string | undefined;
  const sectionNames = new Set<string>();
  if (useSections && !pres.slides[0]?.section) {
    sectionTitle = '기본 구역';
    sectionNames.add(sectionTitle);
    pptx.addSection({ title: sectionTitle });
  }

  for (const s of pres.slides) {
    if (useSections && s.section) {
      // 같은 이름의 구역은 pptxgenjs 에서 합쳐지므로 이름이 겹치면 번호를 붙인다
      let title = s.section;
      let k = 2;
      while (sectionNames.has(title)) title = `${s.section} (${k++})`;
      sectionNames.add(title);
      sectionTitle = title;
      pptx.addSection({ title });
    }
    const slide = pptx.addSlide(sectionTitle ? { sectionTitle } : undefined);
    const post: SlidePost = { ops: new Map(), groups: [], transition: s.transition };
    posts.push(post);
    try {
      setBackground(slide, post, s.background ?? pres.theme.background);
    } catch (err) {
      console.warn('[pptxExport] 배경 실패', err);
    }
    if (s.hidden) slide.hidden = true;
    for (const el of s.elements) {
      addElement(st, slide, post, el, (item) => {
        if (typeof item !== 'string') post.groups.push(item);
      });
    }
    try {
      addFooter(st, slide, post, s);
    } catch (err) {
      console.warn('[pptxExport] 바닥글 실패', err);
    }
    if (s.notes && s.notes.trim()) slide.addNotes(s.notes);
  }
  if (!pres.slides.length) pptx.addSlide();

  const raw = (await pptx.write({ outputType: 'arraybuffer', compression: true })) as ArrayBuffer;
  const zip = await JSZip.loadAsync(raw);

  for (let i = 0; i < posts.length; i++) {
    const path = `ppt/slides/slide${i + 1}.xml`;
    const f = zip.file(path);
    if (!f) continue;
    try {
      zip.file(path, postSlide(await f.async('string'), posts[i]));
    } catch (err) {
      console.warn('[pptxExport] 슬라이드 후처리 실패', path, err);
    }
    const np = `ppt/notesSlides/notesSlide${i + 1}.xml`;
    const nf = zip.file(np);
    if (nf) {
      try {
        zip.file(np, postNotes(await nf.async('string')));
      } catch (err) {
        console.warn('[pptxExport] 노트 후처리 실패', np, err);
      }
    }
  }
  const themeFile = zip.file('ppt/theme/theme1.xml');
  if (themeFile) {
    try {
      zip.file('ppt/theme/theme1.xml', postTheme(await themeFile.async('string'), pres.theme));
    } catch (err) {
      console.warn('[pptxExport] 테마 후처리 실패', err);
    }
  }

  return zip.generateAsync({ type: 'blob', mimeType: PPTX_MIME, compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
