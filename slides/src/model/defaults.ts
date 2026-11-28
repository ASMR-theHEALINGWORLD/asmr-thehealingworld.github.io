import type {
  Fill,
  LayoutId,
  LineEl,
  Presentation,
  ShapeEl,
  ShapeKind,
  Slide,
  SlideElement,
  TextBody,
  Theme,
  Transition,
} from './types';

let counter = 0;
export const uid = (p = 'e') => `${p}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const SLIDE_SIZES = {
  wide: { w: 960, h: 540, label: '와이드스크린 (16:9)' },
  standard: { w: 720, h: 540, label: '표준 (4:3)' },
  a4: { w: 780, h: 540, label: 'A4 용지 (210×297mm)' },
  letter: { w: 720, h: 540, label: 'Letter 용지' },
  wide1610: { w: 864, h: 540, label: '와이드 (16:10)' },
  square: { w: 540, h: 540, label: '정사각형 (1:1)' },
  story: { w: 540, h: 960, label: '세로 (9:16)' },
} as const;

/* ------------------------------------------------------------------ 테마 */

const solid = (color: string): Fill => ({ type: 'solid', color });

export const THEMES: Theme[] = [
  {
    id: 'office',
    name: 'Office 테마',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#0e2841', lt2: '#e8e8e8',
      accent1: '#156082', accent2: '#e97132', accent3: '#196b24', accent4: '#0f9ed5', accent5: '#a02b93', accent6: '#4ea72e',
      hlink: '#467886', folHlink: '#96607d',
    },
    fonts: { major: '맑은 고딕', minor: '맑은 고딕' },
    background: solid('#ffffff'),
    decor: 'none',
  },
  {
    id: 'office2013',
    name: 'Office 2013',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6',
      accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47',
      hlink: '#0563c1', folHlink: '#954f72',
    },
    fonts: { major: '맑은 고딕', minor: '맑은 고딕' },
    background: solid('#ffffff'),
    decor: 'none',
  },
  {
    id: 'facet',
    name: '패싯',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#2c3c43', lt2: '#ebebeb',
      accent1: '#90c226', accent2: '#54a021', accent3: '#e6b91e', accent4: '#e76618', accent5: '#c42f1a', accent6: '#918655',
      hlink: '#99ca3c', folHlink: '#b9d181',
    },
    fonts: { major: 'Trebuchet MS', minor: 'Trebuchet MS' },
    background: solid('#ffffff'),
    titleColor: '#2c3c43',
    decor: 'side',
  },
  {
    id: 'ion',
    name: '이온',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#1e5155', lt2: '#ebebeb',
      accent1: '#b01513', accent2: '#ea6312', accent3: '#e6b729', accent4: '#6aac90', accent5: '#5f9c9d', accent6: '#9e5e9b',
      hlink: '#58c1ba', folHlink: '#9dffcb',
    },
    fonts: { major: 'Century Gothic', minor: 'Century Gothic' },
    background: { type: 'gradient', kind: 'linear', angle: 135, stops: [{ pos: 0, color: '#1e5155' }, { pos: 100, color: '#123234' }] },
    titleColor: '#ffffff',
    textColor: '#ffffff',
    decor: 'band',
  },
  {
    id: 'retrospect',
    name: '레트로스펙트',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#637052', lt2: '#ccddea',
      accent1: '#6f6f74', accent2: '#a7b789', accent3: '#beae98', accent4: '#92a9b9', accent5: '#9c8265', accent6: '#8d6974',
      hlink: '#67afbd', folHlink: '#c2a874',
    },
    fonts: { major: 'Georgia', minor: 'Georgia' },
    background: solid('#f7f5ef'),
    titleColor: '#3b3b3f',
    decor: 'corner',
  },
  {
    id: 'slice',
    name: '슬라이스',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#146194', lt2: '#d8d8d8',
      accent1: '#052f61', accent2: '#a50e82', accent3: '#14967c', accent4: '#6a9e1f', accent5: '#e87d37', accent6: '#c62324',
      hlink: '#0d2e46', folHlink: '#356a95',
    },
    fonts: { major: 'Century Gothic', minor: 'Century Gothic' },
    background: { type: 'gradient', kind: 'linear', angle: 160, stops: [{ pos: 0, color: '#1f6ba5' }, { pos: 100, color: '#0b3a63' }] },
    titleColor: '#ffffff',
    textColor: '#ffffff',
    decor: 'wave',
  },
  {
    id: 'wisp',
    name: '위스프',
    colors: {
      dk1: '#000000', lt1: '#ffffff', dk2: '#4e3b30', lt2: '#fbeec9',
      accent1: '#a53010', accent2: '#de7e18', accent3: '#9f8351', accent4: '#728653', accent5: '#92aa4c', accent6: '#6aac91',
      hlink: '#fb4a18', folHlink: '#fb9318',
    },
    fonts: { major: 'Century Gothic', minor: 'Century Gothic' },
    background: solid('#fdf8ea'),
    titleColor: '#a53010',
    decor: 'wave',
  },
  {
    id: 'mint',
    name: '민트',
    colors: {
      dk1: '#1b2a28', lt1: '#ffffff', dk2: '#25423d', lt2: '#e5f4ef',
      accent1: '#2bb39a', accent2: '#f4a259', accent3: '#5b8e7d', accent4: '#f25f5c', accent5: '#247ba0', accent6: '#bc4b51',
      hlink: '#247ba0', folHlink: '#5b8e7d',
    },
    fonts: { major: 'Noto Sans KR', minor: 'Noto Sans KR' },
    background: solid('#f3faf7'),
    titleColor: '#25423d',
    decor: 'dots',
  },
  {
    id: 'dark',
    name: '다크',
    colors: {
      dk1: '#ffffff', lt1: '#16181d', dk2: '#e6e6e6', lt2: '#2a2d35',
      accent1: '#7aa2ff', accent2: '#ff8a65', accent3: '#4dd0a1', accent4: '#ffd54f', accent5: '#ba68c8', accent6: '#4fc3f7',
      hlink: '#7aa2ff', folHlink: '#ba68c8',
    },
    fonts: { major: 'Pretendard', minor: 'Pretendard' },
    background: solid('#16181d'),
    titleColor: '#ffffff',
    textColor: '#e6e6e6',
    decor: 'frame',
  },
  {
    id: 'coral',
    name: '코랄',
    colors: {
      dk1: '#2b2b2b', lt1: '#ffffff', dk2: '#3d2c2e', lt2: '#fff1ec',
      accent1: '#ff6f61', accent2: '#ffb347', accent3: '#6b5b95', accent4: '#88b04b', accent5: '#45b8ac', accent6: '#d65076',
      hlink: '#d65076', folHlink: '#6b5b95',
    },
    fonts: { major: 'Nanum Myeongjo', minor: 'Nanum Gothic' },
    background: solid('#fff7f3'),
    titleColor: '#3d2c2e',
    decor: 'band',
  },
];

export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

/* ------------------------------------------------------------------ 기본값 */

export function textBody(partial: Partial<TextBody> = {}): TextBody {
  return {
    html: '',
    vAlign: 'top',
    inset: [7.2, 3.6, 7.2, 3.6],
    autofit: 'none',
    wrap: true,
    fontFamily: '',
    fontSize: 18,
    color: '',
    align: 'left',
    lineHeight: 1.0,
    ...partial,
  };
}

export const defaultTransition = (): Transition => ({ type: 'none', duration: 0.7, advanceOnClick: true });

export function newShape(kind: ShapeKind, x: number, y: number, w: number, h: number, theme: Theme): ShapeEl {
  void theme;
  return {
    id: uid(),
    type: 'shape',
    shape: kind,
    x, y, w, h, rot: 0,
    fill: solid('accent1'),
    stroke: { color: 'accent1:-0.35', width: 1, dash: 'solid' },
    text: textBody({ vAlign: 'middle', align: 'center', color: '#ffffff', autofit: 'none' }),
  };
}

export function newTextBox(x: number, y: number, w: number, theme: Theme, html = ''): ShapeEl {
  void theme;
  return {
    id: uid(),
    type: 'shape',
    shape: 'rect',
    textbox: true,
    x, y, w, h: 32, rot: 0,
    fill: { type: 'none' },
    stroke: null,
    text: textBody({ html, autofit: 'resize', fontSize: 18 }),
  };
}

export function newLine(x1: number, y1: number, x2: number, y2: number, theme: Theme, arrow = false): LineEl {
  void theme;
  return {
    id: uid(),
    type: 'line',
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    w: Math.abs(x2 - x1),
    h: Math.abs(y2 - y1),
    flipH: x2 < x1,
    flipV: y2 < y1,
    rot: 0,
    stroke: { color: 'accent1', width: 1.5, dash: 'solid' },
    startArrow: 'none',
    endArrow: arrow ? 'triangle' : 'none',
  };
}

/* ------------------------------------------------------------------ 레이아웃 */

export const LAYOUTS: { id: LayoutId; name: string }[] = [
  { id: 'title', name: '제목 슬라이드' },
  { id: 'titleContent', name: '제목 및 내용' },
  { id: 'section', name: '구역 머리글' },
  { id: 'twoContent', name: '콘텐츠 2개' },
  { id: 'comparison', name: '비교' },
  { id: 'titleOnly', name: '제목만' },
  { id: 'blank', name: '빈 화면' },
  { id: 'contentCaption', name: '캡션 있는 콘텐츠' },
  { id: 'pictureCaption', name: '캡션 있는 그림' },
  { id: 'verticalTitle', name: '세로 제목 및 텍스트' },
];

const PROMPT_TITLE = '제목을 입력하려면 클릭하십시오';
const PROMPT_SUB = '부제목을 입력하려면 클릭하십시오';
const PROMPT_BODY = '텍스트를 입력하려면 클릭하십시오';

function ph(
  placeholder: ShapeEl['placeholder'],
  x: number, y: number, w: number, h: number,
  body: Partial<TextBody>,
  prompt: string,
): ShapeEl {
  return {
    id: uid(),
    type: 'shape',
    shape: 'rect',
    placeholder,
    prompt,
    x, y, w, h, rot: 0,
    fill: { type: 'none' },
    stroke: null,
    text: textBody({ autofit: 'shrink', ...body }),
  };
}

const bulletBody = (size = 24): Partial<TextBody> => ({ fontSize: size, html: '', lineHeight: 1.1, paraSpaceBefore: 8 });

/** 레이아웃에 맞는 개체 틀을 만들어요. W×H 슬라이드 크기 비율에 맞춰 배치 */
export function layoutElements(layout: LayoutId, W: number, H: number): SlideElement[] {
  const mx = W * 0.07;
  const cw = W - mx * 2;
  const titleH = H * 0.18;
  const titleY = H * 0.055;
  const bodyY = titleY + titleH + H * 0.03;
  const bodyH = H - bodyY - H * 0.08;
  const title = (extra: Partial<TextBody> = {}) =>
    ph('title', mx, titleY, cw, titleH, { fontSize: 40, vAlign: 'middle', lineHeight: 0.95, ...extra }, PROMPT_TITLE);
  switch (layout) {
    case 'title':
      return [
        ph('title', W * 0.125, H * 0.22, W * 0.75, H * 0.32, { fontSize: 54, align: 'center', vAlign: 'bottom', lineHeight: 0.9 }, PROMPT_TITLE),
        ph('subtitle', W * 0.125, H * 0.57, W * 0.75, H * 0.2, { fontSize: 22, align: 'center', vAlign: 'top' }, PROMPT_SUB),
      ];
    case 'titleContent':
      return [title(), ph('body', mx, bodyY, cw, bodyH, bulletBody(), PROMPT_BODY)];
    case 'section':
      return [
        ph('title', mx, H * 0.28, cw * 0.86, H * 0.4, { fontSize: 54, vAlign: 'bottom', lineHeight: 0.9 }, PROMPT_TITLE),
        ph('body', mx, H * 0.7, cw * 0.86, H * 0.17, { fontSize: 22, color: '#7f7f7f' }, PROMPT_BODY),
      ];
    case 'twoContent': {
      const gw = (cw - W * 0.03) / 2;
      return [
        title(),
        ph('body', mx, bodyY, gw, bodyH, bulletBody(), PROMPT_BODY),
        ph('body', mx + gw + W * 0.03, bodyY, gw, bodyH, bulletBody(), PROMPT_BODY),
      ];
    }
    case 'comparison': {
      const gw = (cw - W * 0.03) / 2;
      const hy = bodyY;
      const hh = H * 0.09;
      const by = hy + hh + H * 0.01;
      const bh = H - by - H * 0.08;
      return [
        title(),
        ph('body', mx, hy, gw, hh, { fontSize: 24, bold: true, vAlign: 'bottom' }, PROMPT_BODY),
        ph('body', mx, by, gw, bh, bulletBody(20), PROMPT_BODY),
        ph('body', mx + gw + W * 0.03, hy, gw, hh, { fontSize: 24, bold: true, vAlign: 'bottom' }, PROMPT_BODY),
        ph('body', mx + gw + W * 0.03, by, gw, bh, bulletBody(20), PROMPT_BODY),
      ];
    }
    case 'titleOnly':
      return [title()];
    case 'contentCaption':
      return [
        ph('title', mx, H * 0.1, cw * 0.36, H * 0.22, { fontSize: 32, vAlign: 'bottom' }, PROMPT_TITLE),
        ph('body', mx + cw * 0.4, H * 0.1, cw * 0.6, H * 0.78, bulletBody(), PROMPT_BODY),
        ph('body', mx, H * 0.34, cw * 0.36, H * 0.54, { fontSize: 16 }, PROMPT_BODY),
      ];
    case 'pictureCaption':
      return [
        ph('title', mx, H * 0.1, cw * 0.36, H * 0.22, { fontSize: 32, vAlign: 'bottom' }, PROMPT_TITLE),
        ph('body', mx + cw * 0.4, H * 0.1, cw * 0.6, H * 0.78, { fontSize: 28, align: 'center', vAlign: 'middle', color: '#9a9a9a' }, '그림을 삽입하려면 [삽입] → [그림]'),
        ph('body', mx, H * 0.34, cw * 0.36, H * 0.54, { fontSize: 16 }, PROMPT_BODY),
      ];
    case 'verticalTitle':
      return [
        ph('title', W - mx - W * 0.14, H * 0.08, W * 0.14, H * 0.82, { fontSize: 40, direction: 'vertical', vAlign: 'top' }, PROMPT_TITLE),
        ph('body', mx, H * 0.08, cw - W * 0.17, H * 0.82, bulletBody(), PROMPT_BODY),
      ];
    case 'blank':
    default:
      return [];
  }
}

export function newSlide(layout: LayoutId, W: number, H: number): Slide {
  return {
    id: uid('s'),
    layout,
    elements: layoutElements(layout, W, H),
    notes: '',
    transition: defaultTransition(),
    animations: [],
  };
}

export function newPresentation(themeId = 'office', size: { w: number; h: number } = SLIDE_SIZES.wide): Presentation {
  const now = Date.now();
  return {
    version: 1,
    id: uid('p'),
    title: '프레젠테이션1',
    width: size.w,
    height: size.h,
    theme: structuredClone(themeById(themeId)),
    slides: [newSlide('title', size.w, size.h)],
    footer: { text: '', showNumber: false, showDate: false, hideOnTitle: true },
    created: now,
    modified: now,
  };
}

/* ------------------------------------------------------------------ 색 도우미 */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const rgbToHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** amount -1(검정)~1(흰색) 만큼 밝기 변경 */
export function shade(hex: string, amount: number): string {
  if (!hex.startsWith('#')) return hex;
  const [r, g, b] = hexToRgb(hex);
  const t = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  return rgbToHex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
}

/** CSS 색 문자열 → #rrggbb (rgba 의 알파는 버림) */
export function toHex(color: string): string {
  if (!color) return '#000000';
  if (color.startsWith('#')) return color.length === 4 ? '#' + color.slice(1).split('').map((c) => c + c).join('') : color.slice(0, 7);
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(',').map((v) => parseFloat(v));
    return rgbToHex(r, g, b);
  }
  return '#000000';
}

export function colorAlpha(color: string): number {
  const m = color.match(/rgba\(([^)]+)\)/);
  if (m) return parseFloat(m[1].split(',')[3] ?? '1');
  return 1;
}

export function withAlpha(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(toHex(hex));
  return a >= 1 ? rgbToHex(r, g, b) : `rgba(${r},${g},${b},${a})`;
}

/** 배경색 위에서 읽기 좋은 글자색 */
export function contrastText(bg: string): string {
  const [r, g, b] = hexToRgb(toHex(bg));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#000000' : '#ffffff';
}

export function fillMainColor(fill: Fill | undefined): string {
  if (!fill) return '#ffffff';
  if (fill.type === 'solid') return fill.color;
  if (fill.type === 'gradient') return fill.stops[0]?.color ?? '#ffffff';
  return '#ffffff';
}

/** 테마 색 이름 해석: 'accent1' 또는 'accent1:-0.35'(35% 어둡게) → #rrggbb */
export function resolveThemeColor(c: string, theme: Theme): string {
  if (!c || c.charCodeAt(0) === 35 || c.startsWith('rgb')) return c;
  const colors = theme.colors as unknown as Record<string, string>;
  if (c in colors) return colors[c];
  const m = c.match(/^(\w+):(-?[\d.]+)$/);
  if (m && m[1] in colors) return shade(colors[m[1]], parseFloat(m[2]));
  return c;
}
