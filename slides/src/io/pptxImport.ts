/**
 * PPTX 가져오기 (JSZip + DOMParser).
 *
 * EMU → pt (1pt = 12700 EMU). 개체 틀(placeholder)은 슬라이드 → 레이아웃 → 마스터 순으로
 * 위치/서식을 상속한다. 텍스트는 편집기 규칙에 맞는 HTML(<div> 문단, <ul>/<ol><li>, <span style>)로 바꾼다.
 * 편집기는 white-space: pre-wrap 으로 그리므로 HTML 에 줄바꿈/들여쓰기 공백을 넣지 않는다.
 */
import JSZip from 'jszip';
import type {
  ArrowHead,
  ChartEl,
  ChartSeries,
  ChartType,
  DashStyle,
  Fill,
  GroupEl,
  ImageEl,
  LayoutId,
  LineEl,
  Presentation,
  Shadow,
  ShapeEl,
  ShapeKind,
  Slide,
  SlideElement,
  Stroke,
  TableCell,
  TableEl,
  TextBody,
  Theme,
  ThemeColors,
  Transition,
} from '../model/types';
import { defaultTransition, uid } from '../model/defaults';

/* ------------------------------------------------------------------ 기본 도우미 */

const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const P14 = 'http://schemas.microsoft.com/office/powerpoint/2010/main';
const EMU = 12700;
const toPt = (v: string | null | undefined, def = 0) => {
  if (v === null || v === undefined || v === '') return def;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n / EMU : def;
};
const round2 = (n: number) => Math.round(n * 100) / 100;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

type Align = 'left' | 'center' | 'right' | 'justify';

function parseXml(s: string | undefined): Document | null {
  if (!s) return null;
  try {
    const doc = new DOMParser().parseFromString(s, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) return null;
    return doc;
  } catch {
    return null;
  }
}

function kids(el: Element | null | undefined, local?: string): Element[] {
  if (!el) return [];
  const out: Element[] = [];
  for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (!local || c.localName === local) out.push(c);
  return out;
}
function kid(el: Element | null | undefined, local: string): Element | undefined {
  if (!el) return undefined;
  for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === local) return c;
  return undefined;
}
function path(el: Element | null | undefined, ...locals: string[]): Element | undefined {
  let cur: Element | undefined = el ?? undefined;
  for (const l of locals) {
    cur = kid(cur, l);
    if (!cur) return undefined;
  }
  return cur;
}
function desc(el: Element | Document | null | undefined, local: string): Element | undefined {
  if (!el) return undefined;
  return (el.getElementsByTagNameNS('*', local)[0] as Element | undefined) ?? undefined;
}
function descAll(el: Element | Document | null | undefined, local: string): Element[] {
  if (!el) return [];
  return Array.from(el.getElementsByTagNameNS('*', local));
}
const attr = (el: Element | null | undefined, name: string) => (el ? el.getAttribute(name) : null);
const numAttr = (el: Element | null | undefined, name: string, def: number) => {
  const v = attr(el, name);
  if (v === null) return def;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : def;
};
const boolAttr = (el: Element | null | undefined, name: string): boolean | undefined => {
  const v = attr(el, name);
  if (v === null) return undefined;
  return v === '1' || v === 'true' || v === 'on';
};
const rAttr = (el: Element | null | undefined, name: string) =>
  el ? el.getAttributeNS(NS_R, name) || el.getAttribute('r:' + name) || null : null;

function resolvePath(baseFile: string, target: string): string {
  if (/^[a-z]+:/i.test(target)) return target;
  if (target.startsWith('/')) return target.slice(1);
  const parts = baseFile.split('/');
  parts.pop();
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}
const relsPathOf = (p: string) => {
  const i = p.lastIndexOf('/');
  return `${p.slice(0, i)}/_rels/${p.slice(i + 1)}.rels`;
};

interface Rel {
  type: string;
  target: string; // 해석된 zip 경로 또는 외부 URL
  external: boolean;
}

const IMAGE_MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jpe: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp',
  svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf', ico: 'image/x-icon',
};

class Pkg {
  texts = new Map<string, string>();
  docs = new Map<string, Document | null>();
  relsCache = new Map<string, Map<string, Rel>>();
  media = new Map<string, string>();

  static async load(data: ArrayBuffer): Promise<Pkg> {
    const zip = await JSZip.loadAsync(data);
    const pkg = new Pkg();
    const jobs: Promise<void>[] = [];
    zip.forEach((p, file) => {
      if (file.dir) return;
      const lower = p.toLowerCase();
      if (lower.endsWith('.xml') || lower.endsWith('.rels')) {
        jobs.push(file.async('string').then((s) => void pkg.texts.set(p, s)));
      } else {
        const ext = lower.split('.').pop() ?? '';
        const mime = IMAGE_MIME[ext];
        if (mime) jobs.push(file.async('base64').then((b) => void pkg.media.set(p, `data:${mime};base64,${b}`)));
      }
    });
    await Promise.all(jobs);
    return pkg;
  }

  xml(p: string): Document | null {
    if (!this.docs.has(p)) this.docs.set(p, parseXml(this.texts.get(p)));
    return this.docs.get(p) ?? null;
  }

  rels(part: string): Map<string, Rel> {
    let m = this.relsCache.get(part);
    if (m) return m;
    m = new Map();
    const doc = this.xml(relsPathOf(part));
    if (doc) {
      for (const r of descAll(doc, 'Relationship')) {
        const id = attr(r, 'Id');
        const target = attr(r, 'Target') || '';
        const external = attr(r, 'TargetMode') === 'External';
        if (id) m.set(id, { type: attr(r, 'Type') || '', target: external ? target : resolvePath(part, target), external });
      }
    }
    this.relsCache.set(part, m);
    return m;
  }

  relOfType(part: string, suffix: string): Rel | undefined {
    for (const r of this.rels(part).values()) if (r.type.endsWith('/' + suffix)) return r;
    return undefined;
  }
}

/* ------------------------------------------------------------------ 색 */

interface ThemeInfo {
  name: string;
  colors: ThemeColors;
  majorLatin: string;
  majorEa: string;
  minorLatin: string;
  minorEa: string;
  fillStyles: Element[];
  lnStyles: Element[];
  bgFillStyles: Element[];
  effectStyles: Element[];
}

interface ColorCtx {
  theme: ThemeInfo;
  clrMap: Record<string, string>;
  phClr?: string;
}

const DEFAULT_CLRMAP: Record<string, string> = {
  bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2',
  accent1: 'accent1', accent2: 'accent2', accent3: 'accent3', accent4: 'accent4', accent5: 'accent5', accent6: 'accent6',
  hlink: 'hlink', folHlink: 'folHlink',
};

const PRESET_COLORS: Record<string, string> = {
  black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', yellow: 'FFFF00', cyan: '00FFFF',
  magenta: 'FF00FF', gray: '808080', grey: '808080', darkGray: 'A9A9A9', lightGray: 'D3D3D3', orange: 'FFA500',
  purple: '800080', brown: 'A52A2A', pink: 'FFC0CB', navy: '000080', teal: '008080', silver: 'C0C0C0', gold: 'FFD700',
  maroon: '800000', olive: '808000', lime: '00FF00', darkBlue: '00008B', darkRed: '8B0000', darkGreen: '006400',
};

const SYS_COLORS: Record<string, string> = { windowText: '000000', window: 'FFFFFF', btnFace: 'F0F0F0', highlight: '0078D7', highlightText: 'FFFFFF', menuText: '000000' };

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}

const toLin = (c: number) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
};
const fromLin = (l: number) => {
  const x = clamp(l, 0, 1);
  return (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055) * 255;
};

const COLOR_TAGS = new Set(['srgbClr', 'schemeClr', 'sysClr', 'prstClr', 'scrgbClr', 'hslClr']);

function schemeColor(val: string, cc: ColorCtx): string {
  if (val === 'phClr') return cc.phClr ?? cc.theme.colors.accent1;
  const mapped = cc.clrMap[val] ?? DEFAULT_CLRMAP[val] ?? val;
  const c = (cc.theme.colors as unknown as Record<string, string>)[mapped];
  return c ?? '#000000';
}

/** a:srgbClr 등 색 요소 하나 → CSS 색 */
function readColorEl(el: Element, cc: ColorCtx): string | undefined {
  let hex: string | undefined;
  switch (el.localName) {
    case 'srgbClr':
      hex = '#' + (attr(el, 'val') || '000000');
      break;
    case 'schemeClr':
      hex = schemeColor(attr(el, 'val') || 'tx1', cc);
      break;
    case 'sysClr':
      hex = '#' + (attr(el, 'lastClr') || SYS_COLORS[attr(el, 'val') || ''] || '000000');
      break;
    case 'prstClr':
      hex = '#' + (PRESET_COLORS[attr(el, 'val') || ''] || '000000');
      break;
    case 'scrgbClr': {
      const f = (n: string) => {
        const v = numAttr(el, n, 0) / 100000;
        const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
        return s * 255;
      };
      hex = rgbToHex(f('r'), f('g'), f('b'));
      break;
    }
    case 'hslClr': {
      const [r, g, b] = hslToRgb(numAttr(el, 'hue', 0) / 21600000, numAttr(el, 'sat', 0) / 100000, numAttr(el, 'lum', 0) / 100000);
      hex = rgbToHex(r, g, b);
      break;
    }
    default:
      return undefined;
  }
  if (!/^#[0-9a-f]{6}/i.test(hex)) hex = '#000000';
  let [r, g, b] = hexToRgb(hex);
  let alpha = 1;
  for (const m of kids(el)) {
    const v = numAttr(m, 'val', 0) / 100000;
    switch (m.localName) {
      case 'lumMod':
      case 'lumOff': {
        const [h, s, l] = rgbToHsl(r, g, b);
        const nl = m.localName === 'lumMod' ? l * v : l + v;
        [r, g, b] = hslToRgb(h, s, clamp(nl, 0, 1));
        break;
      }
      case 'satMod': {
        const [h, s, l] = rgbToHsl(r, g, b);
        [r, g, b] = hslToRgb(h, clamp(s * v, 0, 1), l);
        break;
      }
      case 'tint':
        // 선형 RGB 공간에서 흰색 쪽으로 (LibreOffice/PowerPoint 와 같은 방식)
        [r, g, b] = [r, g, b].map((x) => fromLin(toLin(x) * v + (1 - v)));
        break;
      case 'shade':
        [r, g, b] = [r, g, b].map((x) => fromLin(toLin(x) * v));
        break;
      case 'alpha':
        alpha = v;
        break;
      case 'alphaMod':
        alpha *= v;
        break;
      case 'alphaOff':
        alpha += v;
        break;
      case 'inv':
        r = 255 - r;
        g = 255 - g;
        b = 255 - b;
        break;
      case 'gray': {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        r = g = b = y;
        break;
      }
      default:
        break;
    }
  }
  const h = rgbToHex(r, g, b);
  alpha = clamp(alpha, 0, 1);
  if (alpha >= 0.999) return h;
  const [rr, gg, bb] = hexToRgb(h);
  return `rgba(${rr},${gg},${bb},${round2(alpha)})`;
}

function colorIn(parent: Element | null | undefined, cc: ColorCtx): string | undefined {
  for (const c of kids(parent)) if (COLOR_TAGS.has(c.localName)) return readColorEl(c, cc);
  return undefined;
}

const alphaOf = (c: string) => {
  const m = c.match(/rgba\(([^)]+)\)/);
  return m ? parseFloat(m[1].split(',')[3] ?? '1') : 1;
};
const solidHex = (c: string) => {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((v) => parseFloat(v));
    return rgbToHex(r, g, b);
  }
  return c.slice(0, 7).toLowerCase();
};

/* ------------------------------------------------------------------ 채우기 / 선 */

interface PartCtx {
  path: string;
  cc: ColorCtx;
}

const FILL_TAGS = new Set(['noFill', 'solidFill', 'gradFill', 'blipFill', 'pattFill', 'grpFill']);

interface ParseEnv {
  pkg: Pkg;
  grpFill?: Fill;
}

function fillFromEl(el: Element, part: PartCtx, env: ParseEnv): Fill | undefined {
  switch (el.localName) {
    case 'noFill':
      return { type: 'none' };
    case 'solidFill': {
      const c = colorIn(el, part.cc);
      return c ? { type: 'solid', color: c } : { type: 'none' };
    }
    case 'gradFill': {
      const stops = kids(kid(el, 'gsLst'), 'gs')
        .map((gs) => ({ pos: round2(numAttr(gs, 'pos', 0) / 1000), color: colorIn(gs, part.cc) ?? '#000000' }))
        .sort((a, b) => a.pos - b.pos);
      if (!stops.length) return { type: 'none' };
      if (stops.length === 1) return { type: 'solid', color: stops[0].color };
      const lin = kid(el, 'lin');
      const pathEl = kid(el, 'path');
      const ang = lin ? numAttr(lin, 'ang', 0) / 60000 : 0;
      return {
        type: 'gradient',
        kind: pathEl && !lin ? 'radial' : 'linear',
        angle: Math.round((((ang + 90) % 360) + 360) % 360),
        stops,
      };
    }
    case 'blipFill': {
      const src = blipSrc(el, part, env);
      if (!src) return { type: 'none' };
      return { type: 'image', src, mode: kid(el, 'tile') ? 'tile' : 'stretch' };
    }
    case 'pattFill': {
      const c = colorIn(kid(el, 'fgClr'), part.cc) ?? colorIn(kid(el, 'bgClr'), part.cc);
      return c ? { type: 'solid', color: c } : { type: 'none' };
    }
    case 'grpFill':
      return env.grpFill ?? { type: 'none' };
    default:
      return undefined;
  }
}

/** spPr 등에서 채우기를 찾는다. 채우기 요소가 없으면 undefined (상속/스타일 사용) */
function findFill(parent: Element | null | undefined, part: PartCtx, env: ParseEnv): Fill | undefined {
  for (const c of kids(parent)) if (FILL_TAGS.has(c.localName)) return fillFromEl(c, part, env);
  return undefined;
}

function blipSrc(blipFill: Element, part: PartCtx, env: ParseEnv): string | undefined {
  const blip = kid(blipFill, 'blip');
  if (!blip) return undefined;
  const rels = env.pkg.rels(part.path);
  const svg = desc(blip, 'svgBlip');
  const ids = [rAttr(svg, 'embed'), rAttr(blip, 'embed')].filter(Boolean) as string[];
  for (const id of ids) {
    const rel = rels.get(id);
    if (!rel) continue;
    if (rel.external) {
      if (/^https?:/i.test(rel.target)) return rel.target;
      continue;
    }
    const d = env.pkg.media.get(rel.target);
    if (d) return d;
  }
  const link = rAttr(blip, 'link');
  if (link) {
    const rel = rels.get(link);
    if (rel && /^https?:/i.test(rel.target)) return rel.target;
  }
  return undefined;
}

/** 스타일 참조 (fillRef / lnRef 등) 의 테마 스타일 요소 → 채우기 */
function styleRefFill(ref: Element | undefined, part: PartCtx, env: ParseEnv): Fill | undefined {
  if (!ref) return undefined;
  const idx = numAttr(ref, 'idx', 0);
  if (idx <= 0) return { type: 'none' };
  const phClr = colorIn(ref, part.cc);
  const cc: ColorCtx = { ...part.cc, phClr };
  const list = idx >= 1000 ? part.cc.theme.bgFillStyles : part.cc.theme.fillStyles;
  const el = list[(idx >= 1000 ? idx - 1001 : idx - 1)];
  if (el) {
    const f = fillFromEl(el, { path: part.path, cc }, env);
    if (f) return f;
  }
  return phClr ? { type: 'solid', color: phClr } : undefined;
}

const DASH_IN: Record<string, DashStyle> = {
  solid: 'solid', dash: 'dash', sysDash: 'dash', dot: 'dot', sysDot: 'dot', dashDot: 'dashDot', sysDashDot: 'dashDot',
  lgDash: 'longDash', lgDashDot: 'longDashDot', lgDashDotDot: 'longDashDot', sysDashDotDot: 'dashDot',
};

/** a:ln → Stroke. 반환: undefined = 정보 없음, null = 선 없음 */
function strokeFromLn(ln: Element | undefined, part: PartCtx, env: ParseEnv, fallbackColor?: string, fallbackW?: number): Stroke | null | undefined {
  if (!ln) return undefined;
  const f = findFill(ln, part, env);
  if (f && f.type === 'none') return null;
  let color = fallbackColor;
  if (f && f.type === 'solid') color = f.color;
  else if (f && f.type === 'gradient') color = f.stops[0]?.color;
  if (!color) return undefined;
  const w = attr(ln, 'w') !== null ? toPt(attr(ln, 'w')) : fallbackW ?? 0.75;
  const dashVal = attr(kid(ln, 'prstDash'), 'val') || 'solid';
  return { color, width: round2(w), dash: DASH_IN[dashVal] ?? (kid(ln, 'custDash') ? 'dash' : 'solid') };
}

function styleRefStroke(ref: Element | undefined, part: PartCtx, env: ParseEnv): Stroke | null | undefined {
  if (!ref) return undefined;
  const idx = numAttr(ref, 'idx', 0);
  if (idx <= 0) return null;
  const phClr = colorIn(ref, part.cc);
  const ln = part.cc.theme.lnStyles[idx - 1];
  const w = ln && attr(ln, 'w') ? toPt(attr(ln, 'w')) : [0.5, 1, 1.5][idx - 1] ?? 0.75;
  if (ln) {
    const s = strokeFromLn(ln, { path: part.path, cc: { ...part.cc, phClr } }, env, phClr, w);
    if (s !== undefined) return s;
  }
  return phClr ? { color: phClr, width: round2(w), dash: 'solid' } : undefined;
}

function shadowFrom(spPr: Element | undefined, part: PartCtx): Shadow | undefined {
  const sh = path(spPr, 'effectLst', 'outerShdw');
  if (!sh) return undefined;
  const color = colorIn(sh, part.cc) ?? 'rgba(0,0,0,0.4)';
  const dist = toPt(attr(sh, 'dist'));
  const dir = (numAttr(sh, 'dir', 0) / 60000) * (Math.PI / 180);
  const [r, g, b] = hexToRgb(solidHex(color));
  return {
    color: `rgba(${r},${g},${b},${round2(alphaOf(color))})`,
    blur: round2(toPt(attr(sh, 'blurRad'))),
    dx: round2(dist * Math.cos(dir)),
    dy: round2(dist * Math.sin(dir)),
  };
}

/* ------------------------------------------------------------------ 텍스트 스타일 */

interface RP {
  sz?: number;
  b?: boolean;
  i?: boolean;
  u?: boolean;
  strike?: boolean;
  color?: string;
  latin?: string;
  ea?: string;
  baseline?: number;
  highlight?: string;
  spc?: number;
}

interface Spacing {
  pts?: number;
  pct?: number;
}

interface PP {
  algn?: Align;
  lnSpc?: Spacing;
  spcBef?: Spacing;
  spcAft?: Spacing;
  bu?: 'none' | 'char' | 'num';
  rp: RP;
}

type LvlStyle = (PP | undefined)[];

const ALGN: Record<string, Align> = { l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify', thaiDist: 'justify', justLow: 'justify' };

function fontRef(name: string | null, theme: ThemeInfo): string | undefined {
  if (!name) return undefined;
  if (name.startsWith('+mj')) return name.endsWith('-ea') ? theme.majorEa || theme.majorLatin : theme.majorLatin;
  if (name.startsWith('+mn')) return name.endsWith('-ea') ? theme.minorEa || theme.minorLatin : theme.minorLatin;
  return name || undefined;
}

function parseRPr(el: Element | undefined, cc: ColorCtx): RP {
  const rp: RP = {};
  if (!el) return rp;
  const sz = attr(el, 'sz');
  if (sz) rp.sz = parseFloat(sz) / 100;
  const b = boolAttr(el, 'b');
  if (b !== undefined) rp.b = b;
  const i = boolAttr(el, 'i');
  if (i !== undefined) rp.i = i;
  const u = attr(el, 'u');
  if (u !== null) rp.u = u !== 'none';
  const st = attr(el, 'strike');
  if (st !== null) rp.strike = st !== 'noStrike';
  const bl = attr(el, 'baseline');
  if (bl !== null) rp.baseline = parseFloat(bl) / 1000;
  const spc = attr(el, 'spc');
  if (spc !== null) rp.spc = parseFloat(spc) / 100;
  const fill = kid(el, 'solidFill') ?? kid(el, 'gradFill');
  if (fill) {
    const c = fill.localName === 'solidFill' ? colorIn(fill, cc) : colorIn(desc(fill, 'gs'), cc);
    if (c) rp.color = c;
  } else if (kid(el, 'noFill')) {
    rp.color = 'rgba(0,0,0,0)';
  }
  const hl = kid(el, 'highlight');
  if (hl) rp.highlight = colorIn(hl, cc);
  const latin = attr(kid(el, 'latin'), 'typeface');
  if (latin) rp.latin = fontRef(latin, cc.theme);
  const ea = attr(kid(el, 'ea'), 'typeface');
  if (ea) rp.ea = fontRef(ea, cc.theme);
  return rp;
}

function spacing(el: Element | undefined): Spacing | undefined {
  if (!el) return undefined;
  const pts = kid(el, 'spcPts');
  if (pts) return { pts: numAttr(pts, 'val', 0) / 100 };
  const pct = kid(el, 'spcPct');
  if (pct) return { pct: numAttr(pct, 'val', 100000) / 100000 };
  return undefined;
}

function parsePPr(el: Element | undefined, cc: ColorCtx): PP {
  const pp: PP = { rp: {} };
  if (!el) return pp;
  const a = attr(el, 'algn');
  if (a && ALGN[a]) pp.algn = ALGN[a];
  const ln = spacing(kid(el, 'lnSpc'));
  if (ln) pp.lnSpc = ln;
  const sb = spacing(kid(el, 'spcBef'));
  if (sb) pp.spcBef = sb;
  const sa = spacing(kid(el, 'spcAft'));
  if (sa) pp.spcAft = sa;
  if (kid(el, 'buNone')) pp.bu = 'none';
  else if (kid(el, 'buAutoNum')) pp.bu = 'num';
  else if (kid(el, 'buChar') || kid(el, 'buBlip')) pp.bu = 'char';
  pp.rp = parseRPr(kid(el, 'defRPr'), cc);
  return pp;
}

const mergeRP = (a: RP, b: RP): RP => {
  const o: RP = { ...a };
  (Object.keys(b) as (keyof RP)[]).forEach((k) => {
    if (b[k] !== undefined) (o as Record<string, unknown>)[k] = b[k];
  });
  return o;
};
const mergePP = (a: PP | undefined, b: PP | undefined): PP => {
  const o: PP = { ...(a ?? { rp: {} }), rp: { ...(a?.rp ?? {}) } };
  if (!b) return o;
  if (b.algn) o.algn = b.algn;
  if (b.lnSpc) o.lnSpc = b.lnSpc;
  if (b.spcBef) o.spcBef = b.spcBef;
  if (b.spcAft) o.spcAft = b.spcAft;
  if (b.bu) o.bu = b.bu;
  o.rp = mergeRP(o.rp, b.rp);
  return o;
};

function parseLstStyle(el: Element | undefined, cc: ColorCtx): LvlStyle {
  const out: LvlStyle = [];
  if (!el) return out;
  const def = kid(el, 'defPPr') ? parsePPr(kid(el, 'defPPr'), cc) : undefined;
  for (let i = 0; i < 9; i++) {
    const lv = kid(el, `lvl${i + 1}pPr`);
    out[i] = lv ? mergePP(def, parsePPr(lv, cc)) : def;
  }
  return out;
}

function mergeLevels(chain: LvlStyle[]): PP[] {
  const out: PP[] = [];
  for (let i = 0; i < 9; i++) {
    let pp: PP = { rp: {} };
    for (const s of chain) pp = mergePP(pp, s[i]);
    out.push(pp);
  }
  return out;
}

/* ------------------------------------------------------------------ 텍스트 → HTML */

interface IRun {
  text: string;
  br?: boolean;
  size: number;
  font: string;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  baseline: number;
  highlight?: string;
  link?: string;
}

interface IPara {
  runs: IRun[];
  align: Align;
  list?: 'ul' | 'ol';
  level: number;
  lnSpc: number;
  spcBef: number;
  spcAft: number;
  endSize: number;
}

const CJK = /[ᄀ-ᇿ぀-ヿ㄰-㆏㐀-鿿가-힯豈-﫿＀-￯]/;

interface TextEnv {
  pkg: Pkg;
  part: PartCtx;
  slideIdByPath: Map<string, string>;
  theme: ThemeInfo;
  titleColor?: string;
  textColor?: string;
}

function linkOf(hl: Element | undefined, env: TextEnv): string | undefined {
  if (!hl) return undefined;
  const id = rAttr(hl, 'id');
  const action = attr(hl, 'action') || '';
  if (id) {
    const rel = env.pkg.rels(env.part.path).get(id);
    if (rel) {
      if (action.includes('hlinksldjump') || rel.type.endsWith('/slide')) {
        const sid = env.slideIdByPath.get(rel.target);
        return sid ? `#slide:${sid}` : undefined;
      }
      if (rel.external || /^[a-z]+:/i.test(rel.target)) return rel.target;
    }
  }
  return undefined;
}

function readParagraphs(
  txBody: Element | undefined,
  levels: PP[],
  defaults: { color: string; font: string; bullets: boolean },
  env: TextEnv,
): IPara[] {
  const out: IPara[] = [];
  if (!txBody) return out;
  const cc = env.part.cc;
  for (const p of kids(txBody, 'p')) {
    const pPr = kid(p, 'pPr');
    const lvl = clamp(Math.round(numAttr(pPr, 'lvl', 0)), 0, 8);
    const pp = mergePP(levels[lvl], parsePPr(pPr, cc));
    const runs: IRun[] = [];
    const mk = (rPr: Element | undefined, text: string, br = false): IRun => {
      const rp = mergeRP(pp.rp, parseRPr(rPr, cc));
      const useEa = !!rp.ea && (CJK.test(text) || !rp.latin);
      const font = (useEa ? rp.ea : rp.latin) || rp.ea || defaults.font;
      const run: IRun = {
        text,
        size: rp.sz ?? 18,
        font,
        color: rp.color ?? defaults.color,
        bold: !!rp.b,
        italic: !!rp.i,
        underline: !!rp.u,
        strike: !!rp.strike,
        baseline: rp.baseline ?? 0,
      };
      if (br) run.br = true;
      if (rp.highlight) run.highlight = rp.highlight;
      const link = linkOf(kid(rPr, 'hlinkClick'), env);
      if (link) run.link = link;
      return run;
    };
    for (const c of kids(p)) {
      if (c.localName === 'r' || c.localName === 'fld') {
        const t = kids(c, 't')
          .map((x) => x.textContent || '')
          .join('')
          .replace(/[\r\n\t\v\f]/g, ' ');
        if (t) runs.push(mk(kid(c, 'rPr'), t));
      } else if (c.localName === 'br') {
        runs.push(mk(kid(c, 'rPr'), '', true));
      } else if (c.localName === 'AlternateContent') {
        // 수식 등: 대체 텍스트
        const t = descAll(c, 't').map((x) => x.textContent || '').join('');
        if (t) runs.push(mk(undefined, t));
      }
    }
    const endRp = mergeRP(pp.rp, parseRPr(kid(p, 'endParaRPr'), cc));
    const endSize = endRp.sz ?? runs[0]?.size ?? 18;
    const refSize = runs[0]?.size ?? endSize;
    const toMult = (s: Spacing | undefined) => (s ? (s.pct !== undefined ? s.pct : s.pts !== undefined && refSize > 0 ? s.pts / (refSize * 1.2) : 1) : 1);
    const toPts = (s: Spacing | undefined) => (s ? (s.pts !== undefined ? s.pts : (s.pct ?? 0) * refSize * 1.2) : 0);
    let list: 'ul' | 'ol' | undefined;
    const bu = pp.bu ?? (defaults.bullets ? 'char' : 'none');
    if (bu === 'char') list = 'ul';
    else if (bu === 'num') list = 'ol';
    out.push({
      runs,
      align: pp.algn ?? 'left',
      list,
      level: lvl,
      lnSpc: round2(toMult(pp.lnSpc)),
      spcBef: round2(toPts(pp.spcBef)),
      spcAft: round2(toPts(pp.spcAft)),
      endSize,
    });
  }
  return out;
}

function mode<T>(items: [T, number][], fallback: T): T {
  const m = new Map<T, number>();
  for (const [v, w] of items) m.set(v, (m.get(v) ?? 0) + w);
  let best = fallback;
  let bw = -1;
  m.forEach((w, v) => {
    if (w > bw) {
      best = v;
      bw = w;
    }
  });
  return best;
}

interface Base {
  size: number;
  font: string;
  color: string;
  bold: boolean;
  italic: boolean;
  align: Align;
}

function dominant(paras: IPara[], fallback: Base): Base {
  const runs = paras.flatMap((p) => p.runs.filter((r) => !r.br));
  if (!runs.length) {
    const p0 = paras[0];
    return { ...fallback, size: p0 ? p0.endSize : fallback.size, align: p0 ? p0.align : fallback.align };
  }
  const w = (r: IRun) => Math.max(1, r.text.trim().length);
  const boldW = runs.reduce((s, r) => s + (r.bold ? w(r) : 0), 0);
  const italW = runs.reduce((s, r) => s + (r.italic ? w(r) : 0), 0);
  const total = runs.reduce((s, r) => s + w(r), 0);
  return {
    size: mode(runs.map((r) => [r.size, w(r)] as [number, number]), fallback.size),
    font: mode(runs.map((r) => [r.font, w(r)] as [string, number]), fallback.font),
    color: mode(runs.map((r) => [r.color, w(r)] as [string, number]), fallback.color),
    bold: boldW * 2 > total,
    italic: italW * 2 > total,
    align: mode(paras.map((p) => [p.align, Math.max(1, p.runs.length)] as [Align, number]), fallback.align),
  };
}

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s: string) => escHtml(s).replace(/"/g, '&quot;');
const cssFont = (f: string) => (/^[\w-]+$/.test(f) ? f : `'${f.replace(/'/g, '')}'`);

function runHtml(r: IRun, base: Base): string {
  if (r.br) return '<br>';
  const st: string[] = [];
  if (r.font && r.font !== base.font) st.push(`font-family: ${cssFont(r.font)}`);
  if (Math.abs(r.size - base.size) > 0.01) st.push(`font-size: ${round2(r.size)}px`);
  if (r.color && r.color !== base.color) st.push(`color: ${r.color}`);
  if (r.bold !== base.bold) st.push(`font-weight: ${r.bold ? 'bold' : 'normal'}`);
  if (r.italic !== base.italic) st.push(`font-style: ${r.italic ? 'italic' : 'normal'}`);
  // 링크는 편집기가 밑줄을 그리므로 (pptxgenjs/PowerPoint 가 넣는) 밑줄은 생략
  const deco = [r.underline && !r.link ? 'underline' : '', r.strike ? 'line-through' : ''].filter(Boolean).join(' ');
  if (deco) st.push(`text-decoration: ${deco}`);
  if (r.baseline > 0) st.push('vertical-align: super');
  else if (r.baseline < 0) st.push('vertical-align: sub');
  if (r.highlight) st.push(`background-color: ${r.highlight}`);
  let h = escHtml(r.text);
  if (st.length) h = `<span style="${escAttr(st.join('; '))}">${h}</span>`;
  if (r.link) h = `<a href="${escAttr(r.link)}">${h}</a>`;
  return h;
}

function parasToHtml(paras: IPara[], base: Base): string {
  const out: string[] = [];
  const stack: { tag: 'ul' | 'ol'; liOpen: boolean }[] = [];
  const closeTo = (depth: number) => {
    while (stack.length > depth) {
      const top = stack.pop() as { tag: 'ul' | 'ol'; liOpen: boolean };
      if (top.liOpen) out.push('</li>');
      out.push(`</${top.tag}>`);
    }
  };
  const content = (p: IPara) => {
    const runs = [...p.runs];
    // 문단 끝 <br> 은 contentEditable 에서 보이지 않으므로 하나 더 넣어 준다
    let h = runs.map((r) => runHtml(r, base)).join('');
    if (!runs.some((r) => !r.br)) h = '<br>' + (runs.length ? h : '');
    else if (runs[runs.length - 1].br) h += '<br>';
    return h;
  };
  const alignStyle = (p: IPara) => (p.align !== base.align ? ` style="text-align: ${p.align}"` : '');
  for (const p of paras) {
    if (!p.list) {
      closeTo(0);
      out.push(`<div${alignStyle(p)}>${content(p)}</div>`);
      continue;
    }
    const d = p.level + 1;
    closeTo(d);
    if (stack.length === d && stack[d - 1].tag !== p.list) closeTo(d - 1);
    while (stack.length < d) {
      const parent = stack[stack.length - 1];
      if (parent && !parent.liOpen) {
        out.push('<li>');
        parent.liOpen = true;
      }
      out.push(`<${p.list}>`);
      stack.push({ tag: p.list, liOpen: false });
    }
    const top = stack[stack.length - 1];
    if (top.liOpen) out.push('</li>');
    out.push(`<li${alignStyle(p)}>${content(p)}`);
    top.liOpen = true;
  }
  closeTo(0);
  return out.join('');
}

/* ------------------------------------------------------------------ 패키지 구조 (마스터/레이아웃) */

interface PhRef {
  type: string;
  idx?: string;
  sp: Element;
}

interface MasterInfo {
  path: string;
  doc: Document;
  part: PartCtx;
  phs: PhRef[];
  titleStyle: LvlStyle;
  bodyStyle: LvlStyle;
  otherStyle: LvlStyle;
  bg?: Fill;
  decor?: SlideElement[];
}

interface LayoutInfo {
  path: string;
  doc: Document;
  part: PartCtx;
  phs: PhRef[];
  master?: MasterInfo;
  type: string;
  showMasterSp: boolean;
  bg?: Fill;
  decor?: SlideElement[];
}

function phOf(sp: Element): Element | undefined {
  const nv = kids(sp).find((c) => c.localName.startsWith('nv'));
  return path(nv, 'nvPr', 'ph');
}

function collectPhs(doc: Document): PhRef[] {
  const tree = desc(doc, 'spTree');
  const out: PhRef[] = [];
  for (const c of kids(tree)) {
    const ph = phOf(c);
    if (ph) out.push({ type: attr(ph, 'type') || 'obj', idx: attr(ph, 'idx') ?? undefined, sp: c });
  }
  return out;
}

const normPhType = (t: string) => {
  if (t === 'ctrTitle' || t === 'title') return 'title';
  if (t === 'dt' || t === 'ftr' || t === 'sldNum') return t;
  return 'body';
};

function matchPh(list: PhRef[] | undefined, type: string, idx: string | undefined, master: boolean): PhRef | undefined {
  if (!list || !list.length) return undefined;
  if (!master) {
    if (idx !== undefined) {
      const byIdx = list.find((p) => p.idx === idx && (normPhType(p.type) === normPhType(type) || type === 'obj' || p.type === 'obj'));
      if (byIdx) return byIdx;
      const anyIdx = list.find((p) => p.idx === idx);
      if (anyIdx && type === 'obj') return anyIdx;
    }
    const exact = list.find((p) => p.type === type);
    if (exact) return exact;
    if (type === 'title' || type === 'ctrTitle') return list.find((p) => normPhType(p.type) === 'title');
    if (idx === undefined && type !== 'obj') return list.find((p) => normPhType(p.type) === normPhType(type));
    return undefined;
  }
  const n = normPhType(type);
  return list.find((p) => normPhType(p.type) === n);
}

/* ------------------------------------------------------------------ 슬라이드 파싱 */

interface Tf {
  a: number;
  b: number;
  c: number;
  d: number;
}
const ID_TF: Tf = { a: 0, b: 1, c: 0, d: 1 };

interface XfrmPt {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
}

function readXfrm(x: Element | undefined): XfrmPt | undefined {
  if (!x) return undefined;
  const off = kid(x, 'off');
  const ext = kid(x, 'ext');
  if (!off && !ext) return undefined;
  return {
    x: toPt(attr(off, 'x')),
    y: toPt(attr(off, 'y')),
    w: toPt(attr(ext, 'cx')),
    h: toPt(attr(ext, 'cy')),
    rot: numAttr(x, 'rot', 0) / 60000,
    flipH: attr(x, 'flipH') === '1',
    flipV: attr(x, 'flipV') === '1',
  };
}

function applyTf(tf: Tf, x: XfrmPt) {
  return { x: round2(tf.a + x.x * tf.b), y: round2(tf.c + x.y * tf.d), w: round2(Math.abs(x.w * tf.b)), h: round2(Math.abs(x.h * tf.d)) };
}

const normRot = (r: number) => {
  const v = ((r % 360) + 360) % 360;
  return round2(v);
};

interface SlideCtx {
  env: TextEnv;
  pkg: Pkg;
  layout?: LayoutInfo;
  master?: MasterInfo;
  defaultText: LvlStyle;
  /** 마스터/레이아웃 장식 개체를 읽는 중 */
  decor: boolean;
  footer: { text?: string; num: boolean; date: boolean };
  grpFill?: Fill;
}

const SHAPE_KINDS = new Set<string>([
  'rect', 'roundRect', 'snipRect', 'ellipse', 'triangle', 'rtTriangle', 'diamond', 'parallelogram', 'trapezoid', 'pentagon', 'hexagon',
  'heptagon', 'octagon', 'decagon', 'star4', 'star5', 'star6', 'star8', 'star12', 'plus', 'cross', 'donut', 'noSmoking', 'blockArc',
  'heart', 'lightning', 'sun', 'moon', 'cloud', 'smiley', 'can', 'cube', 'frame', 'halfFrame', 'corner', 'plaque', 'teardrop', 'pie',
  'chord', 'arc', 'rightArrow', 'leftArrow', 'upArrow', 'downArrow', 'leftRightArrow', 'upDownArrow', 'quadArrow', 'chevron', 'homePlate',
  'notchedRightArrow', 'stripedRightArrow', 'uturnArrow', 'wedgeRectCallout', 'wedgeRoundRectCallout', 'wedgeEllipseCallout',
  'cloudCallout', 'flowChartProcess', 'flowChartAlternateProcess', 'flowChartDecision', 'flowChartInputOutput', 'flowChartDocument',
  'flowChartTerminator', 'flowChartPredefinedProcess', 'flowChartManualInput', 'flowChartPreparation', 'flowChartConnector',
  'flowChartMagneticDisk', 'flowChartDelay', 'flowChartMerge', 'flowChartExtract', 'ribbon', 'wave', 'doubleWave', 'bracketPair',
  'bracePair', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace', 'mathPlus', 'mathMinus', 'mathMultiply', 'mathDivide',
  'mathEqual', 'mathNotEqual',
]);

const SHAPE_ALIAS: Record<string, ShapeKind> = {
  smileyFace: 'smiley',
  lightningBolt: 'lightning',
  snip1Rect: 'snipRect',
  snip2SameRect: 'snipRect',
  snip2DiagRect: 'snipRect',
  round1Rect: 'roundRect',
  round2SameRect: 'roundRect',
  round2DiagRect: 'roundRect',
  flowChartOnlineStorage: 'flowChartProcess',
  star7: 'star6',
  star10: 'star8',
  star16: 'star12',
  star24: 'star12',
  star32: 'star12',
  ribbon2: 'ribbon',
  ellipseRibbon: 'ribbon',
  ellipseRibbon2: 'ribbon',
  flowChartMultidocument: 'flowChartDocument',
  flowChartOffpageConnector: 'pentagon',
  nonIsoscelesTrapezoid: 'trapezoid',
  pieWedge: 'pie',
};

const LINE_PRSTS = /^(line|lineInv|straightConnector1|bentConnector[2-5]|curvedConnector[2-5])$/;

function shapeKindOf(prst: string | null): ShapeKind {
  if (!prst) return 'rect';
  if (SHAPE_KINDS.has(prst)) return prst as ShapeKind;
  return SHAPE_ALIAS[prst] ?? 'rect';
}

function adjOf(kind: ShapeKind, prstGeom: Element | undefined): number[] | undefined {
  const gd = kids(kid(prstGeom, 'avLst'), 'gd').find((g) => /^adj1?$/.test(attr(g, 'name') || ''));
  if (!gd) return undefined;
  const m = (attr(gd, 'fmla') || '').match(/val\s+(-?\d+)/);
  if (!m) return undefined;
  const v = parseInt(m[1], 10);
  switch (kind) {
    case 'roundRect':
    case 'snipRect':
    case 'plaque':
    case 'can':
    case 'cube':
    case 'donut':
    case 'noSmoking':
    case 'frame':
      return [round2(clamp(v / 50000, 0, 1))];
    case 'triangle':
    case 'parallelogram':
    case 'trapezoid':
    case 'hexagon':
    case 'octagon':
    case 'chevron':
    case 'homePlate':
      return [round2(clamp(v / 100000, 0, 1))];
    default:
      return undefined;
  }
}

interface NvInfo {
  name?: string;
  alt?: string;
  hidden?: boolean;
  link?: string;
}

function readNv(el: Element, env: TextEnv): NvInfo {
  const nv = kids(el).find((c) => c.localName.startsWith('nv'));
  const c = kid(nv, 'cNvPr');
  const info: NvInfo = {};
  const name = attr(c, 'name');
  if (name) info.name = name;
  const descr = attr(c, 'descr');
  if (descr) info.alt = descr;
  if (attr(c, 'hidden') === '1' || attr(c, 'hidden') === 'true') info.hidden = true;
  const link = linkOf(kid(c, 'hlinkClick'), env);
  if (link) info.link = link;
  return info;
}

function baseEl(nv: NvInfo, box: { x: number; y: number; w: number; h: number }, xf: XfrmPt, ctx: SlideCtx) {
  const o: { id: string; x: number; y: number; w: number; h: number; rot: number; name?: string; alt?: string; hidden?: boolean; link?: string; flipH?: boolean; flipV?: boolean; locked?: boolean } = {
    id: uid(),
    ...box,
    rot: normRot(xf.rot),
  };
  if (nv.name) o.name = nv.name;
  if (nv.alt) o.alt = nv.alt;
  if (nv.hidden) o.hidden = true;
  if (nv.link) o.link = nv.link;
  if (xf.flipH) o.flipH = true;
  if (xf.flipV) o.flipV = true;
  if (ctx.decor) o.locked = true;
  return o;
}

const ARROWS = new Set(['triangle', 'arrow', 'stealth', 'diamond', 'oval']);
const arrowOf = (el: Element | undefined): ArrowHead => {
  const t = attr(el, 'type');
  return t && ARROWS.has(t) ? (t as ArrowHead) : 'none';
};

function parseLine(el: Element, spPr: Element | undefined, prst: string, xf: XfrmPt, tf: Tf, ctx: SlideCtx): LineEl {
  const env = { pkg: ctx.pkg, grpFill: ctx.grpFill };
  const part = ctx.env.part;
  const nv = readNv(el, ctx.env);
  const style = kid(el, 'style');
  const ln = kid(spPr, 'ln');
  let stroke = strokeFromLn(ln, part, env);
  if (stroke === undefined) {
    const s = styleRefStroke(kid(style, 'lnRef'), part, env);
    if (s) stroke = s;
    if (stroke === undefined && ln) {
      // 색 없이 굵기/점선만 지정된 경우: 스타일 색을 쓴다
      const sc = styleRefStroke(kid(style, 'lnRef'), part, env);
      stroke = sc ? { ...sc, width: toPt(attr(ln, 'w'), sc.width) } : undefined;
    }
  }
  if (stroke && ln && attr(ln, 'w') && stroke.width !== toPt(attr(ln, 'w'))) stroke = { ...stroke, width: round2(toPt(attr(ln, 'w'))) };
  const box = applyTf(tf, xf);
  const line: LineEl = {
    ...baseEl(nv, box, xf, ctx),
    type: 'line',
    stroke: stroke ?? { color: '#000000', width: 0.75, dash: 'solid' },
    startArrow: arrowOf(kid(ln, 'headEnd')),
    endArrow: arrowOf(kid(ln, 'tailEnd')),
  };
  if (prst.startsWith('bent')) line.connector = 'elbow';
  else if (prst.startsWith('curved')) line.connector = 'curved';
  else if (el.localName === 'cxnSp') line.connector = 'straight';
  const sh = shadowFrom(spPr, part);
  if (sh) line.shadow = sh;
  return line;
}

function bodyPrChain(els: (Element | undefined)[]) {
  const r = {
    l: 7.2, t: 3.6, r: 7.2, b: 3.6,
    anchor: 'top' as TextBody['vAlign'],
    wrap: true,
    autofit: 'none' as TextBody['autofit'],
    vert: undefined as TextBody['direction'],
    numCol: 1,
  };
  for (const b of els) {
    if (!b) continue;
    if (attr(b, 'lIns') !== null) r.l = round2(toPt(attr(b, 'lIns')));
    if (attr(b, 'tIns') !== null) r.t = round2(toPt(attr(b, 'tIns')));
    if (attr(b, 'rIns') !== null) r.r = round2(toPt(attr(b, 'rIns')));
    if (attr(b, 'bIns') !== null) r.b = round2(toPt(attr(b, 'bIns')));
    const an = attr(b, 'anchor');
    if (an) r.anchor = an === 'ctr' ? 'middle' : an === 'b' ? 'bottom' : 'top';
    const wr = attr(b, 'wrap');
    if (wr) r.wrap = wr !== 'none';
    const v = attr(b, 'vert');
    if (v) r.vert = v === 'horz' ? 'horizontal' : v === 'vert270' ? 'rotate270' : 'vertical';
    if (kid(b, 'normAutofit')) r.autofit = 'shrink';
    else if (kid(b, 'spAutoFit')) r.autofit = 'resize';
    else if (kid(b, 'noAutofit')) r.autofit = 'none';
    const nc = attr(b, 'numCol');
    if (nc) r.numCol = parseInt(nc, 10) || 1;
  }
  return r;
}

interface ThemeDefaults {
  titleFont: string;
  bodyFont: string;
  titleColor: string;
  bodyColor: string;
}

function themeDefaults(ctx: SlideCtx): ThemeDefaults {
  const t = ctx.env.theme;
  return {
    titleFont: t.majorEa || t.majorLatin,
    bodyFont: t.minorEa || t.minorLatin,
    titleColor: ctx.env.titleColor ?? t.colors.dk1,
    bodyColor: ctx.env.textColor ?? t.colors.dk1,
  };
}

function buildTextBody(
  txBody: Element | undefined,
  chain: LvlStyle[],
  bodyPrs: (Element | undefined)[],
  opts: { isTitle: boolean; bullets: boolean; fontRefColor?: string; fontRefFont?: string },
  ctx: SlideCtx,
): TextBody {
  const td = themeDefaults(ctx);
  const levels = mergeLevels(chain);
  const roleFont = opts.isTitle ? td.titleFont : td.bodyFont;
  const roleColor = opts.isTitle ? td.titleColor : td.bodyColor;
  const lv1 = levels[0];
  const defColor = lv1.rp.color ?? opts.fontRefColor ?? ctx.env.theme.colors.dk1;
  const defFont = (lv1.rp.ea && !lv1.rp.latin ? lv1.rp.ea : lv1.rp.latin) || opts.fontRefFont || roleFont;
  const paras = readParagraphs(txBody, levels, { color: defColor, font: defFont, bullets: opts.bullets }, ctx.env);
  const bp = bodyPrChain(bodyPrs);
  const base = dominant(paras, {
    size: lv1.rp.sz ?? 18,
    font: defFont,
    color: defColor,
    bold: !!lv1.rp.b,
    italic: !!lv1.rp.i,
    align: lv1.algn ?? 'left',
  });
  const hasText = paras.some((p) => p.runs.some((r) => r.text.trim()));
  const html = hasText ? parasToHtml(paras, base) : '';
  const p0 = paras.find((p) => p.runs.length) ?? paras[0];
  const body: TextBody = {
    html,
    vAlign: bp.anchor,
    inset: [bp.l, bp.t, bp.r, bp.b],
    autofit: bp.autofit,
    wrap: bp.wrap,
    fontFamily: base.font === roleFont ? '' : base.font,
    fontSize: round2(base.size),
    color: base.color.toLowerCase() === roleColor.toLowerCase() ? '' : base.color,
    align: base.align,
    lineHeight: p0 ? p0.lnSpc || 1 : levels[0].lnSpc?.pct ?? 1,
  };
  if (base.bold) body.bold = true;
  if (base.italic) body.italic = true;
  if (p0 && p0.spcBef) body.paraSpaceBefore = p0.spcBef;
  if (p0 && p0.spcAft) body.paraSpaceAfter = p0.spcAft;
  const spc = lv1.rp.spc;
  if (spc) body.letterSpacing = spc;
  if (bp.vert && bp.vert !== 'horizontal') body.direction = bp.vert;
  if (bp.numCol > 1) body.columns = bp.numCol;
  return body;
}

function parseSp(sp: Element, tf: Tf, ctx: SlideCtx): SlideElement | null {
  const env = { pkg: ctx.pkg, grpFill: ctx.grpFill };
  const part = ctx.env.part;
  const ph = phOf(sp);
  const phType = ph ? attr(ph, 'type') || 'obj' : undefined;
  const phIdx = ph ? attr(ph, 'idx') ?? undefined : undefined;
  if (ph && ctx.decor) return null; // 마스터/레이아웃 개체 틀은 장식이 아님
  if (phType === 'ftr' || phType === 'sldNum' || phType === 'dt') {
    if (phType === 'sldNum') ctx.footer.num = true;
    else if (phType === 'dt') ctx.footer.date = true;
    else {
      const t = descAll(kid(sp, 'txBody'), 't').map((x) => x.textContent || '').join('').trim();
      if (t && !ctx.footer.text) ctx.footer.text = t;
    }
    return null;
  }
  const layoutPh = ph ? matchPh(ctx.layout?.phs, phType as string, phIdx, false) : undefined;
  const masterPh = ph ? matchPh(ctx.master?.phs, layoutPh?.type ?? (phType as string), undefined, true) : undefined;
  const spPr = kid(sp, 'spPr');
  const lSpPr = kid(layoutPh?.sp, 'spPr');
  const mSpPr = kid(masterPh?.sp, 'spPr');
  const xf = readXfrm(kid(spPr, 'xfrm')) ?? readXfrm(kid(lSpPr, 'xfrm')) ?? readXfrm(kid(mSpPr, 'xfrm'));
  if (!xf) return null;
  const geom = kid(spPr, 'prstGeom') ?? (kid(spPr, 'custGeom') ? undefined : kid(lSpPr, 'prstGeom'));
  const prst = attr(geom, 'prst') || 'rect';
  if (LINE_PRSTS.test(prst)) return parseLine(sp, spPr, prst, xf, tf, ctx);

  const style = kid(sp, 'style');
  const nv = readNv(sp, ctx.env);
  const lPart: PartCtx | undefined = ctx.layout?.part;
  const mPart: PartCtx | undefined = ctx.master?.part;
  let fill = findFill(spPr, part, env);
  if (fill === undefined && lSpPr && lPart) fill = findFill(lSpPr, lPart, env);
  if (fill === undefined && mSpPr && mPart) fill = findFill(mSpPr, mPart, env);
  if (fill === undefined) fill = styleRefFill(kid(style, 'fillRef'), part, env);
  let stroke = strokeFromLn(kid(spPr, 'ln'), part, env);
  if (stroke === undefined && lSpPr && lPart) stroke = strokeFromLn(kid(lSpPr, 'ln'), lPart, env);
  if (stroke === undefined && mSpPr && mPart) stroke = strokeFromLn(kid(mSpPr, 'ln'), mPart, env);
  if (stroke === undefined) {
    const s = styleRefStroke(kid(style, 'lnRef'), part, env);
    // a:ln 에 굵기만 있고 색은 스타일에서
    const ln = kid(spPr, 'ln');
    stroke = s && ln && attr(ln, 'w') ? { ...s, width: round2(toPt(attr(ln, 'w'))) } : s;
  }

  // 텍스트 스타일 상속 체인
  const isTitle = phType === 'title' || phType === 'ctrTitle';
  let chain: LvlStyle[] = [];
  let bullets = false;
  if (ph && ctx.master) {
    const m = ctx.master;
    const mStyle = isTitle ? m.titleStyle : m.bodyStyle;
    chain = [
      mStyle,
      parseLstStyle(path(masterPh?.sp, 'txBody', 'lstStyle'), m.part.cc),
      parseLstStyle(path(layoutPh?.sp, 'txBody', 'lstStyle'), ctx.layout?.part.cc ?? m.part.cc),
      parseLstStyle(path(sp, 'txBody', 'lstStyle'), part.cc),
    ];
    bullets = false; // 글머리 기호는 bodyStyle 의 buChar 를 통해 들어온다
  }
  const fontRef = kid(style, 'fontRef');
  const fontRefColor = colorIn(fontRef, part.cc);
  const fontRefFont = fontRef ? fontRef_(attr(fontRef, 'idx'), ctx) : undefined;
  if (!(ph && ctx.master)) {
    // 도형 스타일(fontRef)의 글자색/글꼴은 기본 텍스트 스타일보다 우선
    const refStyle: LvlStyle = [];
    if (fontRefColor || fontRefFont) {
      const rp: RP = {};
      if (fontRefColor) rp.color = fontRefColor;
      if (fontRefFont) {
        rp.latin = fontRefFont;
        rp.ea = fontRefFont;
      }
      for (let i = 0; i < 9; i++) refStyle[i] = { rp };
    }
    chain = [ctx.defaultText, refStyle, parseLstStyle(path(sp, 'txBody', 'lstStyle'), part.cc)];
  }
  const text = buildTextBody(
    kid(sp, 'txBody'),
    chain,
    [path(masterPh?.sp, 'txBody', 'bodyPr'), path(layoutPh?.sp, 'txBody', 'bodyPr'), path(sp, 'txBody', 'bodyPr')],
    { isTitle, bullets, fontRefColor, fontRefFont },
    ctx,
  );

  if (ph && !text.html && /^(pic|chart|tbl|dgm|media|clipArt)$/.test(phType as string)) return null;

  const box = applyTf(tf, xf);
  const kind = shapeKindOf(kid(spPr, 'custGeom') ? 'rect' : prst);
  const el: ShapeEl = {
    ...baseEl(nv, box, xf, ctx),
    type: 'shape',
    shape: kind,
    fill: fill ?? { type: 'none' },
    stroke: stroke ?? null,
    text,
  };
  const adj = adjOf(kind, geom);
  if (adj) el.adj = adj;
  const sh = shadowFrom(spPr, part);
  if (sh) el.shadow = sh;
  const txBoxAttr = attr(path(kids(sp).find((c) => c.localName === 'nvSpPr'), 'cNvSpPr'), 'txBox');
  if (txBoxAttr === '1' && !ph) el.textbox = true;
  if (ph) {
    el.placeholder = isTitle ? 'title' : phType === 'subTitle' ? 'subtitle' : 'body';
  }
  return el;
}

function fontRef_(idx: string | null, ctx: SlideCtx): string | undefined {
  const t = ctx.env.theme;
  if (idx === 'major') return t.majorEa || t.majorLatin;
  if (idx === 'minor') return t.minorEa || t.minorLatin;
  return undefined;
}

function parsePic(pic: Element, tf: Tf, ctx: SlideCtx): SlideElement | null {
  const env = { pkg: ctx.pkg, grpFill: ctx.grpFill };
  const part = ctx.env.part;
  const ph = phOf(pic);
  if (ph && ctx.decor) return null;
  const spPr = kid(pic, 'spPr');
  let xf = readXfrm(kid(spPr, 'xfrm'));
  if (!xf && ph) {
    const lp = matchPh(ctx.layout?.phs, attr(ph, 'type') || 'obj', attr(ph, 'idx') ?? undefined, false);
    xf = readXfrm(path(lp?.sp, 'spPr', 'xfrm'));
    if (!xf) {
      const mp = matchPh(ctx.master?.phs, lp?.type ?? attr(ph, 'type') ?? 'obj', undefined, true);
      xf = readXfrm(path(mp?.sp, 'spPr', 'xfrm'));
    }
  }
  if (!xf) return null;
  const blipFill = kid(pic, 'blipFill');
  const src = blipFill ? blipSrc(blipFill, part, env) : undefined;
  if (!src) return null;
  const nv = readNv(pic, ctx.env);
  const box = applyTf(tf, xf);
  const img: ImageEl = {
    ...baseEl(nv, box, xf, ctx),
    type: 'image',
    src,
    stroke: null,
  };
  const sr = kid(blipFill, 'srcRect');
  if (sr) {
    const c = ['l', 't', 'r', 'b'].map((k) => round2(clamp(numAttr(sr, k, 0) / 100000, 0, 0.99))) as [number, number, number, number];
    if (c.some((v) => v > 0)) img.crop = c;
  }
  const stroke = strokeFromLn(kid(spPr, 'ln'), part, env);
  if (stroke) img.stroke = stroke;
  else if (stroke === undefined) {
    const s = styleRefStroke(kid(kid(pic, 'style'), 'lnRef'), part, env);
    if (s) img.stroke = s;
  }
  const geom = kid(spPr, 'prstGeom');
  const prst = attr(geom, 'prst');
  const m = Math.min(box.w, box.h);
  if (prst === 'roundRect') {
    const adj = adjOf('roundRect', geom)?.[0] ?? 0.3333;
    img.radius = round2((adj * m) / 2);
  } else if (prst === 'ellipse') {
    img.radius = round2(m / 2);
  }
  const blip = kid(blipFill, 'blip');
  const amf = kid(blip, 'alphaModFix');
  if (amf) img.opacity = round2(numAttr(amf, 'amt', 100000) / 100000);
  if (kid(blip, 'grayscl')) img.filters = { grayscale: 1 };
  const sh = shadowFrom(spPr, part);
  if (sh) img.shadow = sh;
  return img;
}

function parseGroup(g: Element, tf: Tf, ctx: SlideCtx): SlideElement | null {
  const env = { pkg: ctx.pkg, grpFill: ctx.grpFill };
  const grpSpPr = kid(g, 'grpSpPr');
  const x = kid(grpSpPr, 'xfrm');
  const xf = readXfrm(x);
  const chOff = kid(x, 'chOff');
  const chExt = kid(x, 'chExt');
  let childTf = tf;
  if (xf) {
    const cx = toPt(attr(chOff, 'x'), xf.x);
    const cy = toPt(attr(chOff, 'y'), xf.y);
    const cw = toPt(attr(chExt, 'cx'), xf.w);
    const chh = toPt(attr(chExt, 'cy'), xf.h);
    const sx = cw > 0 ? xf.w / cw : 1;
    const sy = chh > 0 ? xf.h / chh : 1;
    childTf = { a: tf.a + (xf.x - cx * sx) * tf.b, b: sx * tf.b, c: tf.c + (xf.y - cy * sy) * tf.d, d: sy * tf.d };
  }
  const gf = findFill(grpSpPr, ctx.env.part, env);
  const prevFill = ctx.grpFill;
  if (gf) ctx.grpFill = gf;
  const children = parseTree(g, childTf, ctx);
  ctx.grpFill = prevFill;
  if (!children.length) return null;
  const nv = readNv(g, ctx.env);
  let box: { x: number; y: number; w: number; h: number };
  const xfr = xf ?? { x: 0, y: 0, w: 0, h: 0, rot: 0, flipH: false, flipV: false };
  if (xf && xf.w > 0 && xf.h > 0) box = applyTf(tf, xf);
  else {
    const xs = children.flatMap((c) => [c.x, c.x + c.w]);
    const ys = children.flatMap((c) => [c.y, c.y + c.h]);
    box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  const group: GroupEl = { ...baseEl(nv, box, xfr, ctx), type: 'group', children };
  return group;
}

/* ---------------- 표 */

function parseTable(frame: Element, tbl: Element, xf: XfrmPt, tf: Tf, ctx: SlideCtx): TableEl {
  const env = { pkg: ctx.pkg, grpFill: ctx.grpFill };
  const part = ctx.env.part;
  const nv = readNv(frame, ctx.env);
  const box = applyTf(tf, xf);
  const colW = kids(kid(tbl, 'tblGrid'), 'gridCol').map((g) => round2(toPt(attr(g, 'w')) * Math.abs(tf.b)));
  const tblPr = kid(tbl, 'tblPr');
  const trs = kids(tbl, 'tr');
  const rowH = trs.map((tr) => round2(toPt(attr(tr, 'h')) * Math.abs(tf.d)));
  const td = themeDefaults(ctx);
  const levels: LvlStyle[] = [ctx.defaultText];
  interface CellTmp {
    cell: TableCell;
    paras: IPara[];
  }
  const tmp: CellTmp[][] = [];
  let borderColor: string | undefined;
  let borderWidth: number | undefined;
  trs.forEach((tr) => {
    const row: CellTmp[] = [];
    kids(tr, 'tc').forEach((tc) => {
      const tcPr = kid(tc, 'tcPr');
      const paras = readParagraphs(kid(tc, 'txBody'), mergeLevels([...levels, parseLstStyle(path(tc, 'txBody', 'lstStyle'), part.cc)]), { color: ctx.env.theme.colors.dk1, font: td.bodyFont, bullets: false }, ctx.env);
      const cell: TableCell = { html: '' };
      const gs = numAttr(tc, 'gridSpan', 1);
      const rs = numAttr(tc, 'rowSpan', 1);
      if (gs > 1) cell.colspan = gs;
      if (rs > 1) cell.rowspan = rs;
      if (attr(tc, 'hMerge') === '1' || attr(tc, 'vMerge') === '1') cell.merged = true;
      const f = findFill(tcPr, part, env);
      if (f && f.type === 'solid') cell.fill = f.color;
      else if (f && f.type === 'gradient') cell.fill = f.stops[0]?.color;
      const an = attr(tcPr, 'anchor');
      if (an) cell.vAlign = an === 'ctr' ? 'middle' : an === 'b' ? 'bottom' : 'top';
      if (borderColor === undefined) {
        for (const side of ['lnT', 'lnL', 'lnB', 'lnR']) {
          const s = strokeFromLn(kid(tcPr, side), part, env);
          if (s) {
            borderColor = s.color;
            borderWidth = s.width;
            break;
          }
        }
      }
      row.push({ cell, paras });
    });
    tmp.push(row);
  });
  const allRuns = tmp.flat().flatMap((c) => c.paras.flatMap((p) => p.runs.filter((r) => !r.br)));
  const tSize = mode(allRuns.map((r) => [r.size, Math.max(1, r.text.length)] as [number, number]), 18);
  const tFont = mode(allRuns.map((r) => [r.font, Math.max(1, r.text.length)] as [string, number]), td.bodyFont);
  tmp.forEach((row) =>
    row.forEach(({ cell, paras }) => {
      if (cell.merged) return;
      const b = dominant(paras, { size: tSize, font: tFont, color: ctx.env.theme.colors.dk1, bold: false, italic: false, align: 'left' });
      const base: Base = { ...b, size: tSize, font: tFont };
      const hasText = paras.some((p) => p.runs.some((r) => r.text.trim()));
      cell.html = hasText ? parasToHtml(paras, base) : '';
      if (hasText) {
        // 기본 글자색이면 비워 둬서 편집기의 표 스타일(머리글 흰색 등)을 따르게 한다
        if (solidHex(base.color) !== ctx.env.theme.colors.dk1) cell.color = base.color;
        if (base.bold) cell.bold = true;
      }
      if (base.align !== 'left') cell.align = base.align;
    }),
  );
  const rows = tmp.map((r) => r.map((c) => c.cell));
  const nCols = Math.max(colW.length, ...rows.map((r) => r.length));
  while (colW.length < nCols) colW.push(round2(box.w / nCols));
  rows.forEach((r) => {
    while (r.length < nCols) r.push({ html: '', merged: true });
  });
  const headerRow = attr(tblPr, 'firstRow') === '1';
  const headerFill = headerRow ? rows[0]?.find((c) => c.fill)?.fill : undefined;
  const el: TableEl = {
    ...baseEl(nv, { ...box, w: round2(colW.reduce((a, b) => a + b, 0)) || box.w, h: round2(rowH.reduce((a, b) => a + b, 0)) || box.h }, xf, ctx),
    type: 'table',
    rows,
    colW,
    rowH,
    headerRow,
    bandedRows: attr(tblPr, 'bandRow') === '1',
    firstCol: attr(tblPr, 'firstCol') === '1',
    styleColor: headerFill ? solidHex(headerFill) : ctx.env.theme.colors.accent1,
    borderColor: borderColor ?? '#ffffff',
    borderWidth: borderWidth ?? 1,
    fontSize: round2(tSize),
    fontFamily: tFont === td.bodyFont ? '' : tFont,
  };
  if (attr(tblPr, 'lastRow') === '1') el.lastRow = true;
  if (attr(tblPr, 'bandCol') === '1') el.bandedCols = true;
  return el;
}

/* ---------------- 차트 */

function cacheValues(el: Element | undefined): string[] {
  if (!el) return [];
  const cache = desc(el, 'strCache') ?? desc(el, 'numCache') ?? desc(el, 'strLit') ?? desc(el, 'numLit');
  if (!cache) {
    // 다단계 범주
    const lvl = desc(el, 'lvl');
    if (lvl) {
      const pts = kids(lvl, 'pt');
      const out: string[] = [];
      pts.forEach((p) => (out[numAttr(p, 'idx', out.length)] = kid(p, 'v')?.textContent ?? ''));
      return Array.from(out, (v) => v ?? '');
    }
    return [];
  }
  const count = numAttr(kid(cache, 'ptCount'), 'val', 0);
  const out: string[] = new Array(count).fill('');
  kids(cache, 'pt').forEach((p) => {
    const i = numAttr(p, 'idx', 0);
    out[i] = kid(p, 'v')?.textContent ?? '';
  });
  return out;
}

function richText(el: Element | undefined): string {
  if (!el) return '';
  const paras = descAll(el, 'p');
  if (paras.length) return paras.map((p) => descAll(p, 't').map((t) => t.textContent || '').join('')).join(' ').trim();
  return cacheValues(el).join(' ').trim();
}

function parseChart(frame: Element, chartRef: Element, xf: XfrmPt, tf: Tf, ctx: SlideCtx): ChartEl | null {
  const rid = rAttr(chartRef, 'id');
  if (!rid) return null;
  const rel = ctx.pkg.rels(ctx.env.part.path).get(rid);
  if (!rel || rel.external) return null;
  const doc = ctx.pkg.xml(rel.target);
  if (!doc) return null;
  const cc = ctx.env.part.cc;
  const chartEl = desc(doc, 'chart');
  const plot = desc(chartEl, 'plotArea');
  if (!plot) return null;
  const typeEl = kids(plot).find((c) => /Chart$/.test(c.localName));
  if (!typeEl) return null;
  const tn = typeEl.localName;
  let chartType: ChartType = 'column';
  const grouping = attr(kid(typeEl, 'grouping'), 'val') || 'clustered';
  const stacked = grouping === 'stacked' || grouping === 'percentStacked';
  if (tn === 'barChart' || tn === 'bar3DChart') {
    const dir = attr(kid(typeEl, 'barDir'), 'val') || 'col';
    chartType = dir === 'bar' ? (stacked ? 'stackedBar' : 'bar') : stacked ? 'stackedColumn' : 'column';
  } else if (tn === 'lineChart' || tn === 'line3DChart' || tn === 'stockChart') chartType = 'line';
  else if (tn === 'areaChart' || tn === 'area3DChart') chartType = 'area';
  else if (tn === 'pieChart' || tn === 'pie3DChart' || tn === 'ofPieChart') chartType = 'pie';
  else if (tn === 'doughnutChart') chartType = 'doughnut';
  else if (tn === 'scatterChart' || tn === 'bubbleChart') chartType = 'scatter';
  else if (tn === 'radarChart') chartType = 'radar';
  const accents = ['accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map((k) => (cc.theme.colors as unknown as Record<string, string>)[k]);
  let categories: string[] = [];
  const series: ChartSeries[] = [];
  kids(typeEl, 'ser').forEach((ser, i) => {
    const name = richText(kid(ser, 'tx')) || `계열 ${i + 1}`;
    const cat = kid(ser, 'cat') ?? kid(ser, 'xVal');
    const val = kid(ser, 'val') ?? kid(ser, 'yVal');
    const cats = cacheValues(cat);
    if (cats.length > categories.length) categories = cats;
    const values = cacheValues(val).map((v) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : 0;
    });
    const spPr = kid(ser, 'spPr');
    let color = colorIn(kid(spPr, 'solidFill'), cc) ?? colorIn(path(spPr, 'ln', 'solidFill'), cc);
    if ((chartType === 'pie' || chartType === 'doughnut') && !color) {
      const dpt = kid(ser, 'dPt');
      color = colorIn(path(dpt, 'spPr', 'solidFill'), cc);
    }
    series.push({ name, color: color ? solidHex(color) : accents[i % 6], values });
  });
  if (!series.length) return null;
  const n = Math.max(categories.length, ...series.map((s) => s.values.length));
  while (categories.length < n) categories.push(String(categories.length + 1));
  series.forEach((s) => {
    while (s.values.length < n) s.values.push(0);
  });
  const titleEl = kid(chartEl, 'title');
  const autoDel = attr(kid(chartEl, 'autoTitleDeleted'), 'val') === '1';
  let title = titleEl ? richText(kid(titleEl, 'tx')) : '';
  if (!title && !autoDel && series.length === 1 && (titleEl || chartType === 'pie' || chartType === 'doughnut')) title = series[0].name;
  const legendEl = kid(chartEl, 'legend');
  const lp = attr(kid(legendEl, 'legendPos'), 'val') || 'r';
  const legend: ChartEl['legend'] = !legendEl ? 'none' : lp === 'b' ? 'bottom' : lp === 't' ? 'top' : lp === 'l' ? 'left' : 'right';
  const dl = [kid(typeEl, 'dLbls'), ...kids(typeEl, 'ser').map((s) => kid(s, 'dLbls'))];
  const dataLabels = dl.some((d) => attr(kid(d, 'showVal'), 'val') === '1' || attr(kid(d, 'showPercent'), 'val') === '1');
  const gridlines = kids(plot, 'valAx').some((a) => !!kid(a, 'majorGridlines'));
  const defRPr = descAll(doc, 'defRPr').find((d) => attr(d, 'sz'));
  const fontSize = defRPr ? numAttr(defRPr, 'sz', 1200) / 100 : 12;
  const fontRaw = attr(kid(defRPr, 'latin'), 'typeface');
  const theme = ctx.env.theme;
  const font = fontRef(fontRaw, theme) ?? '';
  const textColor = colorIn(kid(defRPr, 'solidFill'), cc);
  const nv = readNv(frame, ctx.env);
  const box = applyTf(tf, xf);
  return {
    ...baseEl(nv, box, xf, ctx),
    type: 'chart',
    chartType,
    title,
    categories,
    series,
    legend,
    dataLabels,
    gridlines,
    fontFamily: font === (theme.minorEa || theme.minorLatin) ? '' : font,
    fontSize: round2(fontSize),
    textColor: textColor ? solidHex(textColor) : '#595959',
  };
}

function parseFrame(frame: Element, tf: Tf, ctx: SlideCtx): SlideElement | null {
  let xf = readXfrm(kid(frame, 'xfrm'));
  const ph = phOf(frame);
  if (!xf && ph) {
    const lp = matchPh(ctx.layout?.phs, attr(ph, 'type') || 'obj', attr(ph, 'idx') ?? undefined, false);
    xf = readXfrm(path(lp?.sp, 'spPr', 'xfrm'));
  }
  if (!xf) return null;
  const gd = path(frame, 'graphic', 'graphicData');
  if (!gd) return null;
  const tbl = kid(gd, 'tbl');
  if (tbl) return parseTable(frame, tbl, xf, tf, ctx);
  const chart = kid(gd, 'chart');
  if (chart) return parseChart(frame, chart, xf, tf, ctx);
  // SmartArt: 미리 그려 둔 도형(diagramDrawing)을 그룹으로
  const relIds = kid(gd, 'relIds');
  if (relIds) {
    const g = parseSmartArt(frame, relIds, xf, tf, ctx);
    if (g) return g;
  }
  // OLE 개체 등: 미리 보기 그림이 있으면 사용
  const pic = desc(gd, 'pic');
  if (pic) {
    const img = parsePic(pic, ID_TF, ctx);
    if (img) {
      const box = applyTf(tf, xf);
      return { ...img, ...box };
    }
  }
  return null;
}

function parseSmartArt(frame: Element, relIds: Element, xf: XfrmPt, tf: Tf, ctx: SlideCtx): SlideElement | null {
  const slidePath = ctx.env.part.path;
  const rels = ctx.pkg.rels(slidePath);
  const dm = rels.get(rAttr(relIds, 'dm') || '');
  let drawingPath: string | undefined;
  if (dm) {
    const ext = desc(ctx.pkg.xml(dm.target), 'dataModelExt');
    const rid = attr(ext, 'relId');
    if (rid) drawingPath = rels.get(rid)?.target;
  }
  if (!drawingPath) return null;
  const doc = ctx.pkg.xml(drawingPath);
  const tree = desc(doc, 'spTree');
  if (!tree) return null;
  // 도형 좌표는 그래픽 프레임 기준
  const sub: SlideCtx = { ...ctx, env: { ...ctx.env, part: { path: drawingPath, cc: ctx.env.part.cc } } };
  const childTf: Tf = { a: tf.a + xf.x * tf.b, b: tf.b, c: tf.c + xf.y * tf.d, d: tf.d };
  const children = parseTree(tree, childTf, sub);
  if (!children.length) return null;
  const nv = readNv(frame, ctx.env);
  const group: GroupEl = { ...baseEl(nv, applyTf(tf, xf), xf, ctx), type: 'group', children };
  return group;
}

function parseNode(c: Element, tf: Tf, ctx: SlideCtx): SlideElement[] {
  switch (c.localName) {
    case 'sp': {
      const e = parseSp(c, tf, ctx);
      return e ? [e] : [];
    }
    case 'pic': {
      const e = parsePic(c, tf, ctx);
      return e ? [e] : [];
    }
    case 'cxnSp': {
      const spPr = kid(c, 'spPr');
      const xf = readXfrm(kid(spPr, 'xfrm'));
      if (!xf) return [];
      return [parseLine(c, spPr, attr(kid(spPr, 'prstGeom'), 'prst') || 'straightConnector1', xf, tf, ctx)];
    }
    case 'grpSp': {
      const e = parseGroup(c, tf, ctx);
      return e ? [e] : [];
    }
    case 'graphicFrame': {
      const e = parseFrame(c, tf, ctx);
      return e ? [e] : [];
    }
    case 'AlternateContent': {
      for (const branch of [...kids(c, 'Choice'), ...kids(c, 'Fallback')]) {
        const out = kids(branch).flatMap((k) => parseNodeSafe(k, tf, ctx));
        if (out.length) return out;
      }
      return [];
    }
    default:
      return [];
  }
}

function parseNodeSafe(c: Element, tf: Tf, ctx: SlideCtx): SlideElement[] {
  try {
    return parseNode(c, tf, ctx);
  } catch (err) {
    console.warn('[pptxImport] 개체를 읽지 못했어요', c.localName, err);
    return [];
  }
}

function parseTree(container: Element | undefined, tf: Tf, ctx: SlideCtx): SlideElement[] {
  return kids(container).flatMap((c) => parseNodeSafe(c, tf, ctx));
}

/* ---------------- 배경 / 전환 / 노트 */

function parseBg(doc: Document, part: PartCtx, pkg: Pkg): Fill | undefined {
  const cSld = desc(doc, 'cSld');
  const bg = kid(cSld, 'bg');
  if (!bg) return undefined;
  const env = { pkg };
  const bgPr = kid(bg, 'bgPr');
  if (bgPr) return findFill(bgPr, part, env);
  const ref = kid(bg, 'bgRef');
  if (ref) return styleRefFill(ref, part, env);
  return undefined;
}

const TR_TYPES: Record<string, string> = {
  fade: 'fade', dissolve: 'fade', push: 'push', wipe: 'wipe', split: 'split', cover: 'cover', pull: 'uncover', zoom: 'zoom',
  newsflash: 'zoom', wheel: 'clock', wheelReverse: 'clock', circle: 'shape', diamond: 'shape', plus: 'shape', wedge: 'shape',
  randomBar: 'wipe', blinds: 'wipe', checker: 'wipe', comb: 'wipe', strips: 'wipe', random: 'fade', cut: 'none',
  reveal: 'reveal', flip: 'flip', gallery: 'gallery', prism: 'cube', ripple: 'ripple', morph: 'morph', vortex: 'ripple',
  switch: 'flip', flythrough: 'zoom', doors: 'split', window: 'split', ferris: 'gallery', conveyor: 'push', pan: 'push',
  glitter: 'fade', honeycomb: 'ripple', flash: 'fade', shred: 'fade', warp: 'zoom', curtains: 'split', wind: 'push',
  prestige: 'fade', fracture: 'fade', crush: 'fade', peelOff: 'uncover', pageCurlDouble: 'uncover', pageCurlSingle: 'uncover',
  airplane: 'push', origami: 'fade',
};
const TR_DIR: Record<string, Transition['direction']> = { l: 'left', r: 'right', u: 'top', d: 'bottom', lu: 'left', ru: 'right', ld: 'left', rd: 'right' };

function parseTransition(doc: Document): Transition {
  const tr = defaultTransition();
  const all = descAll(doc, 'transition');
  if (!all.length) return tr;
  const t = all[0];
  const effect = kids(t).find((c) => c.localName !== 'sndAc' && c.localName !== 'extLst');
  if (effect) {
    tr.type = TR_TYPES[effect.localName] ?? 'fade';
    const dir = attr(effect, 'dir');
    if (dir && TR_DIR[dir]) tr.direction = TR_DIR[dir];
  }
  const dur = t.getAttributeNS(P14, 'dur') || t.getAttribute('p14:dur');
  if (dur) tr.duration = round2(parseFloat(dur) / 1000);
  else {
    const spd = attr(t, 'spd');
    tr.duration = spd === 'fast' ? 0.5 : spd === 'med' ? 0.75 : spd === 'slow' ? 1 : tr.duration;
  }
  const adv = attr(t, 'advTm');
  if (adv) tr.advanceAfter = round2(parseFloat(adv) / 1000);
  if (attr(t, 'advClick') === '0') tr.advanceOnClick = false;
  return tr;
}

function parseNotes(pkg: Pkg, slidePath: string): string {
  const rel = pkg.relOfType(slidePath, 'notesSlide');
  if (!rel) return '';
  const doc = pkg.xml(rel.target);
  if (!doc) return '';
  for (const sp of descAll(doc, 'sp')) {
    const ph = phOf(sp);
    if (!ph || attr(ph, 'type') !== 'body') continue;
    const tx = kid(sp, 'txBody');
    return kids(tx, 'p')
      .map((p) =>
        kids(p)
          .map((c) => (c.localName === 'br' ? '\n' : c.localName === 'r' || c.localName === 'fld' ? kids(c, 't').map((t) => t.textContent || '').join('') : ''))
          .join(''),
      )
      .join('\n')
      .replace(/\s+$/, '');
  }
  return '';
}

/* ------------------------------------------------------------------ 테마 */

function parseTheme(doc: Document | null): ThemeInfo {
  const def: ThemeColors = {
    dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6',
    accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47',
    hlink: '#0563c1', folHlink: '#954f72',
  };
  const info: ThemeInfo = {
    name: '가져온 테마', colors: { ...def }, majorLatin: 'Calibri Light', majorEa: '', minorLatin: 'Calibri', minorEa: '',
    fillStyles: [], lnStyles: [], bgFillStyles: [], effectStyles: [],
  };
  if (!doc) return info;
  const themeEl = doc.documentElement;
  if (attr(themeEl, 'name')) info.name = attr(themeEl, 'name') as string;
  const scheme = desc(doc, 'clrScheme');
  const cc: ColorCtx = { theme: info, clrMap: DEFAULT_CLRMAP };
  for (const k of Object.keys(def) as (keyof ThemeColors)[]) {
    const el = kid(scheme, k);
    const c = el ? colorIn(el, cc) : undefined;
    if (c) info.colors[k] = solidHex(c);
  }
  const fs = desc(doc, 'fontScheme');
  const major = kid(fs, 'majorFont');
  const minor = kid(fs, 'minorFont');
  info.majorLatin = attr(kid(major, 'latin'), 'typeface') || info.majorLatin;
  info.majorEa = attr(kid(major, 'ea'), 'typeface') || '';
  info.minorLatin = attr(kid(minor, 'latin'), 'typeface') || info.minorLatin;
  info.minorEa = attr(kid(minor, 'ea'), 'typeface') || '';
  const fmt = desc(doc, 'fmtScheme');
  info.fillStyles = kids(kid(fmt, 'fillStyleLst'));
  info.lnStyles = kids(kid(fmt, 'lnStyleLst'));
  info.bgFillStyles = kids(kid(fmt, 'bgFillStyleLst'));
  info.effectStyles = kids(kid(fmt, 'effectStyleLst'));
  return info;
}

/* ------------------------------------------------------------------ 공개 API */

const LAYOUT_TYPES: Record<string, LayoutId> = {
  title: 'title', obj: 'titleContent', tx: 'titleContent', secHead: 'section', twoObj: 'twoContent', twoTxTwoObj: 'comparison',
  titleOnly: 'titleOnly', blank: 'blank', objTx: 'contentCaption', picTx: 'pictureCaption', vertTitleAndTx: 'verticalTitle',
  vertTx: 'titleContent', txAndObj: 'twoContent', objAndTx: 'twoContent', twoColTx: 'twoContent',
};

function reId(el: SlideElement): SlideElement {
  const c = { ...el, id: uid() } as SlideElement;
  if (c.type === 'group') c.children = c.children.map(reId);
  return c;
}

export async function importPptx(data: ArrayBuffer): Promise<Presentation> {
  const pkg = await Pkg.load(data);
  const presPath = (() => {
    const root = pkg.xml('_rels/.rels');
    const r = descAll(root, 'Relationship').find((x) => (attr(x, 'Type') || '').endsWith('/officeDocument'));
    const t = attr(r, 'Target');
    return t ? resolvePath('', t) : 'ppt/presentation.xml';
  })();
  const presDoc = pkg.xml(presPath);
  if (!presDoc) throw new Error('PPTX 파일이 아니거나 손상되었어요 (presentation.xml 없음)');
  const presRels = pkg.rels(presPath);

  // 슬라이드 크기
  const sldSz = desc(presDoc, 'sldSz');
  const width = round2(toPt(attr(sldSz, 'cx'), 960 * EMU) || 960);
  const height = round2(toPt(attr(sldSz, 'cy'), 540 * EMU) || 540);

  // 테마
  const themeRel = pkg.relOfType(presPath, 'theme');
  const themeDoc = themeRel ? pkg.xml(themeRel.target) : null;

  // 슬라이드 순서
  const sldIds = kids(kid(presDoc.documentElement, 'sldIdLst'), 'sldId');
  const slidePaths: { path: string; sldId: string }[] = [];
  for (const s of sldIds) {
    const rel = presRels.get(rAttr(s, 'id') || '');
    if (rel && pkg.texts.has(rel.target)) slidePaths.push({ path: rel.target, sldId: attr(s, 'id') || '' });
  }
  const slideIdByPath = new Map<string, string>();
  slidePaths.forEach((s) => slideIdByPath.set(s.path, uid('s')));

  // 구역
  const sectionByFirstSldId = new Map<string, string>();
  descAll(presDoc, 'section').forEach((sec, i) => {
    const first = desc(sec, 'sldId');
    const name = attr(sec, 'name');
    if (!first || !name) return;
    const id = attr(first, 'id') || '';
    // 첫 슬라이드에서 시작하는 기본 구역은 구역으로 보지 않는다
    if (i === 0 && id === slidePaths[0]?.sldId && /^(기본 구역|Default Section)$/i.test(name.trim())) return;
    sectionByFirstSldId.set(id, name);
  });

  // 마스터 / 레이아웃 캐시
  const masters = new Map<string, MasterInfo>();
  const layouts = new Map<string, LayoutInfo>();
  let firstThemeInfo: ThemeInfo | undefined;
  const themeInfos = new Map<string, ThemeInfo>();
  const themeFor = (masterPath: string): ThemeInfo => {
    const rel = pkg.relOfType(masterPath, 'theme');
    const key = rel?.target ?? themeRel?.target ?? '';
    let ti = themeInfos.get(key);
    if (!ti) {
      ti = parseTheme(rel ? pkg.xml(rel.target) : themeDoc);
      themeInfos.set(key, ti);
    }
    return ti;
  };
  const getMaster = (p: string): MasterInfo | undefined => {
    if (masters.has(p)) return masters.get(p);
    const doc = pkg.xml(p);
    if (!doc) return undefined;
    const theme = themeFor(p);
    const cm = desc(doc, 'clrMap');
    const clrMap: Record<string, string> = { ...DEFAULT_CLRMAP };
    if (cm) for (const a of Array.from(cm.attributes)) clrMap[a.localName] = a.value;
    const part: PartCtx = { path: p, cc: { theme, clrMap } };
    const tx = desc(doc, 'txStyles');
    const m: MasterInfo = {
      path: p,
      doc,
      part,
      phs: collectPhs(doc),
      titleStyle: parseLstStyle(kid(tx, 'titleStyle'), part.cc),
      bodyStyle: parseLstStyle(kid(tx, 'bodyStyle'), part.cc),
      otherStyle: parseLstStyle(kid(tx, 'otherStyle'), part.cc),
    };
    m.bg = parseBg(doc, part, pkg);
    masters.set(p, m);
    return m;
  };
  const getLayout = (p: string): LayoutInfo | undefined => {
    if (layouts.has(p)) return layouts.get(p);
    const doc = pkg.xml(p);
    if (!doc) return undefined;
    const mRel = pkg.relOfType(p, 'slideMaster');
    const master = mRel ? getMaster(mRel.target) : undefined;
    const theme = master?.part.cc.theme ?? firstThemeInfo ?? parseTheme(themeDoc);
    const part: PartCtx = { path: p, cc: { theme, clrMap: master?.part.cc.clrMap ?? DEFAULT_CLRMAP } };
    const l: LayoutInfo = {
      path: p,
      doc,
      part,
      phs: collectPhs(doc),
      master,
      type: attr(doc.documentElement, 'type') || '',
      showMasterSp: attr(doc.documentElement, 'showMasterSp') !== '0',
    };
    l.bg = parseBg(doc, part, pkg);
    layouts.set(p, l);
    return l;
  };

  // 기준 마스터 (첫 번째)
  const firstMasterRel = Array.from(presRels.values()).find((r) => r.type.endsWith('/slideMaster'));
  const firstMaster = firstMasterRel ? getMaster(firstMasterRel.target) : undefined;
  firstThemeInfo = firstMaster?.part.cc.theme ?? parseTheme(themeDoc);
  const ti = firstThemeInfo;
  const baseCc: ColorCtx = firstMaster?.part.cc ?? { theme: ti, clrMap: DEFAULT_CLRMAP };
  const defaultText = parseLstStyle(desc(presDoc, 'defaultTextStyle'), baseCc);

  const titleLv = firstMaster ? mergeLevels([firstMaster.titleStyle])[0] : undefined;
  const bodyLv = firstMaster ? mergeLevels([firstMaster.bodyStyle])[0] : undefined;
  const titleColor = titleLv?.rp.color && solidHex(titleLv.rp.color) !== ti.colors.dk1 ? solidHex(titleLv.rp.color) : undefined;
  const textColor = bodyLv?.rp.color && solidHex(bodyLv.rp.color) !== ti.colors.dk1 ? solidHex(bodyLv.rp.color) : undefined;

  const theme: Theme = {
    id: 'imported',
    name: ti.name,
    colors: { ...ti.colors },
    fonts: { major: ti.majorEa || ti.majorLatin, minor: ti.minorEa || ti.minorLatin },
    background: firstMaster?.bg && firstMaster.bg.type !== 'none' ? firstMaster.bg : { type: 'solid', color: ti.colors.lt1 },
    decor: 'none',
  };
  if (titleColor) theme.titleColor = titleColor;
  if (textColor) theme.textColor = textColor;

  const footer = { text: '', showNumber: false, showDate: false, hideOnTitle: true };
  let footerTitleSeen = false;

  const decorOf = (holder: MasterInfo | LayoutInfo, master: MasterInfo | undefined, layout: LayoutInfo | undefined): SlideElement[] => {
    if (holder.decor) return holder.decor;
    const ctx: SlideCtx = {
      env: { pkg, part: holder.part, slideIdByPath, theme: holder.part.cc.theme, titleColor, textColor },
      pkg,
      layout,
      master,
      defaultText: master?.otherStyle.length ? master.otherStyle : defaultText,
      decor: true,
      footer: { num: false, date: false },
    };
    holder.decor = parseTree(desc(holder.doc, 'spTree'), ID_TF, ctx);
    return holder.decor;
  };

  const slides: Slide[] = [];
  for (const { path: sp, sldId } of slidePaths) {
    try {
      const doc = pkg.xml(sp);
      if (!doc) continue;
      const lRel = pkg.relOfType(sp, 'slideLayout');
      const layout = lRel ? getLayout(lRel.target) : undefined;
      const master = layout?.master ?? firstMaster;
      const part: PartCtx = { path: sp, cc: master?.part.cc ?? baseCc };
      const ctx: SlideCtx = {
        env: { pkg, part, slideIdByPath, theme: part.cc.theme, titleColor, textColor },
        pkg,
        layout,
        master,
        defaultText,
        decor: false,
        footer: { num: false, date: false },
      };
      const elements: SlideElement[] = [];
      const showMaster = attr(doc.documentElement, 'showMasterSp') !== '0';
      if (showMaster) {
        if (master && layout?.showMasterSp !== false) elements.push(...decorOf(master, master, undefined).map(reId));
        if (layout) elements.push(...decorOf(layout, master, layout).map(reId));
      }
      elements.push(...parseTree(desc(doc, 'spTree'), ID_TF, ctx));

      const layoutId: LayoutId = LAYOUT_TYPES[layout?.type ?? ''] ?? 'blank';
      if (ctx.footer.text && !footer.text) footer.text = ctx.footer.text;
      if (ctx.footer.num) footer.showNumber = true;
      if (ctx.footer.date) footer.showDate = true;
      if (layoutId === 'title' && (ctx.footer.text || ctx.footer.num || ctx.footer.date)) footerTitleSeen = true;

      const ownBg = parseBg(doc, part, pkg);
      let background: Fill | undefined = ownBg;
      if (!background && layout?.bg) background = layout.bg;
      if (!background && master && master !== firstMaster && master.bg) background = master.bg;
      const slide: Slide = {
        id: slideIdByPath.get(sp) as string,
        layout: layoutId,
        elements,
        notes: parseNotes(pkg, sp),
        transition: parseTransition(doc),
        animations: [],
      };
      if (background) slide.background = background;
      if (attr(doc.documentElement, 'show') === '0') slide.hidden = true;
      const sec = sectionByFirstSldId.get(sldId);
      if (sec) slide.section = sec;
      slides.push(slide);
    } catch (err) {
      console.warn('[pptxImport] 슬라이드를 읽지 못했어요', sp, err);
    }
  }
  if (footerTitleSeen) footer.hideOnTitle = false;

  // 가장 많이 쓰인 슬라이드 배경을 테마 배경으로 삼고, 같은 배경은 슬라이드에서 지운다
  if (slides.length) {
    const counts = new Map<string, number>();
    for (const s of slides) {
      if (!s.background) s.background = theme.background;
      const k = JSON.stringify(s.background);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    let bestKey = '';
    let best = 0;
    counts.forEach((n, k) => {
      if (n > best) {
        best = n;
        bestKey = k;
      }
    });
    theme.background = JSON.parse(bestKey) as Fill;
    for (const s of slides) if (JSON.stringify(s.background) === bestKey) delete s.background;
  }

  // 문서 속성
  const core = pkg.xml('docProps/core.xml');
  const title = (desc(core, 'title')?.textContent || '').trim();
  const author = (desc(core, 'creator')?.textContent || '').trim();
  const now = Date.now();
  const parseDate = (s: string | null | undefined) => {
    const t = s ? Date.parse(s) : NaN;
    return Number.isFinite(t) ? t : now;
  };
  const pres: Presentation = {
    version: 1,
    id: uid('p'),
    title: title || '프레젠테이션1',
    width,
    height,
    theme,
    slides,
    footer,
    created: parseDate(desc(core, 'created')?.textContent),
    modified: now,
  };
  if (author) pres.author = author;
  return pres;
}
