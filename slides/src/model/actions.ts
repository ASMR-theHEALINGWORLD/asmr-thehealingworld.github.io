import type { Draft } from 'immer';
import type {
  ChartEl,
  ChartType,
  GroupEl,
  ImageEl,
  LayoutId,
  MediaEl,
  Presentation,
  ShapeEl,
  Slide,
  SlideElement,
  TableEl,
} from './types';
import {
  commit,
  curSlide,
  findEl,
  getState,
  goSlide,
  locate,
  select,
  selectedEls,
  setState,
  toast,
  topLevelOf,
  updateEls,
} from './store';
import { layoutElements, newLine, newShape, newSlide, newTextBox, uid, shade } from './defaults';
import { boxOf, moveEl, rotatePoint, unionBox, setBox, type Box } from './geom';
import type { ToolKind } from './store';

/* ------------------------------------------------------------ 복제/아이디 */

export function cloneWithNewIds<T extends SlideElement>(el: T): T {
  const c = structuredClone(el) as T;
  const walk = (e: SlideElement) => {
    e.id = uid();
    if (e.type === 'group') e.children.forEach(walk);
  };
  walk(c);
  return c;
}

export function cloneSlide(s: Slide): Slide {
  const map = new Map<string, string>();
  const c = structuredClone(s);
  c.id = uid('s');
  const walk = (e: SlideElement) => {
    const nid = uid();
    map.set(e.id, nid);
    e.id = nid;
    if (e.type === 'group') e.children.forEach(walk);
  };
  c.elements.forEach(walk);
  c.animations = c.animations.filter((a) => map.has(a.elId)).map((a) => ({ ...a, id: uid('a'), elId: map.get(a.elId)! }));
  return c;
}

/* ------------------------------------------------------------ 선택 */

export function selectAll() {
  const s = curSlide();
  select(s.elements.filter((e) => !e.locked).map((e) => e.id));
}

export function deleteSelection() {
  const st = getState();
  if (!st.sel.length) return;
  const ids = new Set(st.sel);
  commit((d) => {
    const slide = d.slides[st.cur];
    const strip = (els: Draft<SlideElement>[]): Draft<SlideElement>[] =>
      els
        .filter((e) => !ids.has(e.id) || e.locked)
        .map((e) => {
          if (e.type === 'group') e.children = strip(e.children);
          return e;
        })
        .filter((e) => e.type !== 'group' || e.children.length > 0);
    slide.elements = strip(slide.elements);
    // 자식이 하나만 남은 그룹은 풀기
    slide.elements = slide.elements.flatMap((e) => (e.type === 'group' && e.children.length === 1 ? [e.children[0]] : [e]));
    slide.animations = slide.animations.filter((a) => !ids.has(a.elId));
  });
  select([]);
}

/* ------------------------------------------------------------ 클립보드 */

interface ClipData {
  kind: 'elements' | 'slides';
  elements?: SlideElement[];
  slides?: Slide[];
  from?: string; // 슬라이드 id
  pasteCount?: number;
}

let clip: ClipData | null = null;
const CLIP_MARK = 'WEBSLIDES-CLIP:';

export function copySelection(e?: ClipboardEvent): boolean {
  const els = selectedEls();
  if (!els.length) return false;
  const top = curSlide().elements.filter((x) => els.some((s) => s.id === x.id));
  const ordered = top.length === els.length ? top : els;
  clip = { kind: 'elements', elements: structuredClone(ordered), from: curSlide().id, pasteCount: 0 };
  writeClip(e);
  return true;
}

export function copySlides(ids: string[], e?: ClipboardEvent) {
  const p = getState().pres;
  const slides = p.slides.filter((s) => ids.includes(s.id));
  if (!slides.length) return;
  clip = { kind: 'slides', slides: structuredClone(slides) };
  writeClip(e);
}

function writeClip(e?: ClipboardEvent) {
  const text = CLIP_MARK + JSON.stringify(clip);
  if (e?.clipboardData) {
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
  } else {
    navigator.clipboard?.writeText(text).catch(() => undefined);
  }
}

export function cutSelection(e?: ClipboardEvent) {
  if (copySelection(e)) deleteSelection();
}

export function pasteClip(data?: ClipData | null) {
  const c = data ?? clip;
  if (!c) return false;
  if (c.kind === 'slides' && c.slides) {
    const st = getState();
    const copies = c.slides.map(cloneSlide);
    commit((d) => {
      d.slides.splice(st.cur + 1, 0, ...(copies as Draft<Slide>[]));
    });
    goSlide(st.cur + copies.length);
    return true;
  }
  if (c.kind === 'elements' && c.elements) {
    const same = c.from === curSlide().id;
    c.pasteCount = (c.pasteCount ?? 0) + 1;
    const off = same ? 12 * c.pasteCount : 0;
    const copies = c.elements.map((e) => {
      const n = cloneWithNewIds(e);
      moveEl(n as Draft<SlideElement>, off, off);
      return n;
    });
    addElements(copies);
    return true;
  }
  return false;
}

/** 시스템 클립보드 텍스트가 우리 데이터인지 */
export function parseClipText(text: string): ClipData | null {
  if (!text.startsWith(CLIP_MARK)) return null;
  try {
    return JSON.parse(text.slice(CLIP_MARK.length)) as ClipData;
  } catch {
    return null;
  }
}

export function duplicateSelection() {
  const els = selectedEls();
  if (!els.length) return;
  const copies = els.map((e) => {
    const n = cloneWithNewIds(e);
    moveEl(n as Draft<SlideElement>, 12, 12);
    return n;
  });
  addElements(copies);
}

/* ------------------------------------------------------------ 추가 */

export function addElements(els: SlideElement[], selectThem = true) {
  const idx = getState().cur;
  commit((d) => {
    d.slides[idx].elements.push(...(els as Draft<SlideElement>[]));
  });
  if (selectThem) select(els.map((e) => e.id));
}

export function addShapeFromTool(tool: ToolKind, b: Box, shift = false): SlideElement {
  const theme = getState().pres.theme;
  let el: SlideElement;
  if (tool === 'line' || tool === 'arrowLine' || tool === 'doubleArrowLine' || tool === 'elbow' || tool === 'curve') {
    el = newLine(b.x, b.y, b.x + b.w, b.y + b.h, theme, tool !== 'line');
    if (tool === 'doubleArrowLine') el.startArrow = 'triangle';
    if (tool === 'elbow') el.connector = 'elbow';
    if (tool === 'curve') el.connector = 'curved';
  } else if (tool === 'textbox' || tool === 'verticalTextbox') {
    el = newTextBox(b.x, b.y, Math.max(b.w, 20), theme);
    if (tool === 'verticalTextbox') {
      el.text.direction = 'vertical';
      el.text.autofit = 'none';
      el.h = Math.max(b.h, 120);
      el.w = Math.max(b.w, 36);
    }
    if (b.w > 20 && tool === 'textbox') el.text.wrap = true;
    else if (tool === 'textbox') {
      el.text.wrap = false;
      el.w = 120;
    }
  } else {
    el = newShape(tool, b.x, b.y, b.w, b.h, theme);
  }
  void shift;
  addElements([el]);
  return el;
}

export function readFileAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function imageSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 400, h: img.naturalHeight || 300 });
    img.onerror = () => resolve({ w: 400, h: 300 });
    img.src = src;
  });
}

/** 너무 큰 그림은 줄여서 저장 (파일 크기 절약) */
async function downscale(src: string, w: number, h: number, max = 2400): Promise<{ src: string; w: number; h: number }> {
  if (Math.max(w, h) <= max || src.startsWith('data:image/svg') || src.startsWith('data:image/gif')) return { src, w, h };
  const k = max / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const img = new Image();
  img.src = src;
  await img.decode().catch(() => undefined);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const isPng = src.startsWith('data:image/png');
  return { src: c.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.9), w: c.width, h: c.height };
}

export async function insertImageFiles(files: File[] | FileList, at?: { x: number; y: number }) {
  const st = getState();
  const W = st.pres.width, H = st.pres.height;
  const els: SlideElement[] = [];
  let i = 0;
  for (const f of Array.from(files)) {
    if (f.type.startsWith('video/') || f.type.startsWith('audio/')) {
      els.push(await mediaFromFile(f));
      continue;
    }
    if (!f.type.startsWith('image/')) continue;
    const raw = await readFileAsDataURL(f);
    const sz = await imageSize(raw);
    const { src, w: nw, h: nh } = await downscale(raw, sz.w, sz.h);
    const k = Math.min(1, (W * 0.8) / nw, (H * 0.8) / nh, 1);
    const w = Math.max(20, nw * k * (nw > W ? 1 : 0.75));
    const h = w * (nh / nw);
    const img: ImageEl = {
      id: uid(),
      type: 'image',
      src,
      x: (at?.x ?? W / 2) - w / 2 + i * 16,
      y: (at?.y ?? H / 2) - h / 2 + i * 16,
      w,
      h,
      rot: 0,
      stroke: null,
      naturalW: sz.w,
      naturalH: sz.h,
      name: f.name,
    };
    // 빈 '그림' 개체 틀이 있으면 그 자리에 넣기
    const slide = curSlide();
    const phEl = !at && i === 0 ? slide.elements.find((e) => e.type === 'shape' && e.placeholder === 'body' && !e.text.html && e.prompt?.includes('그림')) : undefined;
    if (phEl) {
      const k2 = Math.min(phEl.w / w, phEl.h / h);
      img.w = w * k2;
      img.h = h * k2;
      img.x = phEl.x + (phEl.w - img.w) / 2;
      img.y = phEl.y + (phEl.h - img.h) / 2;
    }
    els.push(img);
    i++;
  }
  if (els.length) addElements(els);
}

async function mediaFromFile(f: File): Promise<MediaEl> {
  const st = getState();
  const src = await readFileAsDataURL(f);
  const isAudio = f.type.startsWith('audio/');
  const w = isAudio ? 48 : st.pres.width * 0.6;
  const h = isAudio ? 48 : w * (9 / 16);
  if (f.size > 40 * 1024 * 1024) toast('파일이 커서 저장이 느릴 수 있어요');
  return { id: uid(), type: 'media', kind: isAudio ? 'audio' : 'video', src, x: (st.pres.width - w) / 2, y: (st.pres.height - h) / 2, w, h, rot: 0, name: f.name };
}

export function insertYouTube(url: string) {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  const id = m?.[1] ?? (url.length === 11 ? url : null);
  if (!id) {
    toast('YouTube 주소를 확인해 주세요');
    return;
  }
  const st = getState();
  const w = st.pres.width * 0.6, h = w * (9 / 16);
  addElements([{ id: uid(), type: 'media', kind: 'youtube', src: id, x: (st.pres.width - w) / 2, y: (st.pres.height - h) / 2, w, h, rot: 0 }]);
}

export function insertTable(rows: number, cols: number) {
  const st = getState();
  const W = st.pres.width;
  const w = Math.min(W * 0.86, cols * 140);
  const rh = 30;
  const t: TableEl = {
    id: uid(),
    type: 'table',
    x: (W - w) / 2,
    y: st.pres.height * 0.28,
    w,
    h: rows * rh,
    rot: 0,
    rows: Array.from({ length: rows }, () => Array.from({ length: cols }, () => ({ html: '' }))),
    colW: Array.from({ length: cols }, () => w / cols),
    rowH: Array.from({ length: rows }, () => rh),
    headerRow: true,
    bandedRows: true,
    firstCol: false,
    styleColor: 'accent1',
    borderColor: '#ffffff',
    borderWidth: 1,
    fontSize: 16,
    fontFamily: '',
  };
  // 본문 개체 틀 자리에 넣기
  const ph = curSlide().elements.find((e) => e.type === 'shape' && e.placeholder === 'body' && !e.text.html);
  if (ph) {
    t.x = ph.x;
    t.y = ph.y;
    t.w = ph.w;
    t.colW = t.colW.map(() => ph.w / cols);
    removeElementSilently(ph.id);
  }
  addElements([t]);
}

function removeElementSilently(id: string) {
  const idx = getState().cur;
  commit((d) => {
    d.slides[idx].elements = d.slides[idx].elements.filter((e) => e.id !== id);
  });
}

export function insertChart(type: ChartType) {
  const st = getState();
  const W = st.pres.width, H = st.pres.height;
  const isPie = type === 'pie' || type === 'doughnut';
  const c: ChartEl = {
    id: uid(),
    type: 'chart',
    chartType: type,
    title: '차트 제목',
    x: W * 0.15,
    y: H * 0.2,
    w: W * 0.7,
    h: H * 0.68,
    rot: 0,
    categories: isPie ? ['1분기', '2분기', '3분기', '4분기'] : ['항목 1', '항목 2', '항목 3', '항목 4'],
    series: isPie
      ? [{ name: '판매', color: 'accent1', values: [8.2, 3.2, 1.4, 1.2] }]
      : [
          { name: '계열 1', color: 'accent1', values: [4.3, 2.5, 3.5, 4.5] },
          { name: '계열 2', color: 'accent2', values: [2.4, 4.4, 1.8, 2.8] },
          { name: '계열 3', color: 'accent3', values: [2, 2, 3, 5] },
        ],
    legend: 'bottom',
    dataLabels: isPie,
    gridlines: true,
    fontFamily: '',
    fontSize: 13,
    textColor: '',
  };
  const ph = curSlide().elements.find((e) => e.type === 'shape' && e.placeholder === 'body' && !e.text.html);
  if (ph) {
    c.x = ph.x;
    c.y = ph.y;
    c.w = ph.w;
    c.h = ph.h;
    removeElementSilently(ph.id);
  }
  addElements([c]);
  setState({ dialog: { kind: 'chartData', data: c.id } });
}

export function insertSymbolOrText(text: string) {
  const theme = getState().pres.theme;
  const st = getState();
  const el = newTextBox(st.pres.width / 2 - 100, st.pres.height / 2 - 20, 200, theme, `<div>${text}</div>`);
  el.text.align = 'center';
  addElements([el]);
}

/** 워드아트 비슷한 큰 글씨 */
export function insertWordArt(style: { color: string; outline?: string; shadow?: boolean; gradient?: [string, string] }) {
  const st = getState();
  const theme = st.pres.theme;
  const el = newTextBox(st.pres.width * 0.2, st.pres.height * 0.4, st.pres.width * 0.6, theme, '<div>여기에 텍스트 입력</div>');
  el.text.fontSize = 54;
  el.text.bold = true;
  el.text.align = 'center';
  el.text.color = style.color;
  el.text.wrap = true;
  el.name = 'WordArt';
  const css: string[] = [];
  if (style.outline) css.push(`-webkit-text-stroke: 1.5px ${style.outline}`);
  if (style.shadow) css.push('text-shadow: 3px 3px 4px rgba(0,0,0,.35)');
  if (style.gradient) css.push(`background: linear-gradient(90deg, ${style.gradient[0]}, ${style.gradient[1]}); -webkit-background-clip: text; background-clip: text; color: transparent`);
  el.text.html = css.length ? `<div><span style="${css.join('; ')}">여기에 텍스트 입력</span></div>` : '<div>여기에 텍스트 입력</div>';
  addElements([el]);
}

/* ------------------------------------------------------------ 정렬·순서 */

export type Order = 'front' | 'back' | 'forward' | 'backward';

export function reorder(order: Order) {
  const st = getState();
  if (!st.sel.length) return;
  commit((d) => {
    const slide = d.slides[st.cur];
    for (const id of st.sel) {
      const loc = locate(slide.elements as SlideElement[], id);
      if (!loc) continue;
      const list = loc.parent ? (findEl(slide.elements as SlideElement[], loc.parent.id) as Draft<GroupEl>).children : slide.elements;
      const i = list.findIndex((e) => e.id === id);
      if (i < 0) continue;
      const [el] = list.splice(i, 1);
      let j = i;
      if (order === 'front') j = list.length;
      else if (order === 'back') j = 0;
      else if (order === 'forward') j = Math.min(list.length, i + 1);
      else j = Math.max(0, i - 1);
      list.splice(j, 0, el);
    }
  });
}

export type AlignKind = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

export function alignSel(kind: AlignKind, toSlide?: boolean) {
  const st = getState();
  const els = selectedEls();
  if (!els.length) return;
  const useSlide = toSlide ?? els.length === 1;
  const ref: Box = useSlide ? { x: 0, y: 0, w: st.pres.width, h: st.pres.height } : unionBox(els.map(boxOf));
  updateEls(st.sel, (e) => {
    let dx = 0, dy = 0;
    if (kind === 'left') dx = ref.x - e.x;
    if (kind === 'center') dx = ref.x + ref.w / 2 - (e.x + e.w / 2);
    if (kind === 'right') dx = ref.x + ref.w - (e.x + e.w);
    if (kind === 'top') dy = ref.y - e.y;
    if (kind === 'middle') dy = ref.y + ref.h / 2 - (e.y + e.h / 2);
    if (kind === 'bottom') dy = ref.y + ref.h - (e.y + e.h);
    moveEl(e, dx, dy);
  });
}

export function distributeSel(axis: 'h' | 'v') {
  const st = getState();
  const els = selectedEls();
  if (els.length < 3) {
    if (els.length >= 1) {
      // 슬라이드 기준으로 배분
      const ref = { x: 0, y: 0, w: st.pres.width, h: st.pres.height };
      const sorted = [...els].sort((a, b) => (axis === 'h' ? a.x - b.x : a.y - b.y));
      const total = sorted.reduce((s, e) => s + (axis === 'h' ? e.w : e.h), 0);
      const gap = ((axis === 'h' ? ref.w : ref.h) - total) / (sorted.length + 1);
      let pos = gap;
      const target = new Map<string, number>();
      for (const e of sorted) {
        target.set(e.id, pos);
        pos += (axis === 'h' ? e.w : e.h) + gap;
      }
      updateEls(st.sel, (e) => {
        const t = target.get(e.id)!;
        if (axis === 'h') moveEl(e, t - e.x, 0);
        else moveEl(e, 0, t - e.y);
      });
    }
    return;
  }
  const sorted = [...els].sort((a, b) => (axis === 'h' ? a.x - b.x : a.y - b.y));
  const first = sorted[0], last = sorted[sorted.length - 1];
  const span = axis === 'h' ? last.x + last.w - first.x : last.y + last.h - first.y;
  const total = sorted.reduce((s, e) => s + (axis === 'h' ? e.w : e.h), 0);
  const gap = (span - total) / (sorted.length - 1);
  let pos = axis === 'h' ? first.x : first.y;
  const target = new Map<string, number>();
  for (const e of sorted) {
    target.set(e.id, pos);
    pos += (axis === 'h' ? e.w : e.h) + gap;
  }
  updateEls(st.sel, (e) => {
    const t = target.get(e.id)!;
    if (axis === 'h') moveEl(e, t - e.x, 0);
    else moveEl(e, 0, t - e.y);
  });
}

export function rotateSel(deg: number, absolute = false) {
  const st = getState();
  updateEls(st.sel, (e) => {
    if (e.type === 'line' && !absolute && Math.abs(deg) === 90) {
      // 선은 상자를 돌려서 표현
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      const w = e.h, h = e.w;
      const fh = e.flipH, fv = e.flipV;
      e.w = w;
      e.h = h;
      e.x = cx - w / 2;
      e.y = cy - h / 2;
      if (deg > 0) {
        e.flipH = !fv;
        e.flipV = fh;
      } else {
        e.flipH = fv;
        e.flipV = !fh;
      }
      return;
    }
    e.rot = ((((absolute ? deg : e.rot + deg) % 360) + 360) % 360);
  });
}

export function flipSel(axis: 'h' | 'v') {
  updateEls(getState().sel, (e) => {
    if (axis === 'h') e.flipH = !e.flipH;
    else e.flipV = !e.flipV;
    if (e.type === 'group') {
      const g = e;
      for (const c of g.children) {
        if (axis === 'h') {
          c.x = g.x + g.w - (c.x - g.x) - c.w;
          c.flipH = !c.flipH;
        } else {
          c.y = g.y + g.h - (c.y - g.y) - c.h;
          c.flipV = !c.flipV;
        }
      }
      if (axis === 'h') g.flipH = false;
      else g.flipV = false;
    }
  });
}

export function nudge(dx: number, dy: number) {
  const st = getState();
  if (!st.sel.length) return;
  updateEls(st.sel, (e) => {
    if (!e.locked) moveEl(e, dx, dy);
  }, 'nudge');
}

export function resizeSel(dw: number, dh: number) {
  updateEls(getState().sel, (e) => {
    if (e.locked) return;
    setBox(e, { x: e.x, y: e.y, w: Math.max(1, e.w + dw), h: Math.max(1, e.h + dh) });
  }, 'resizeKey');
}

/* ------------------------------------------------------------ 그룹 */

export function groupSel() {
  const st = getState();
  const slide = curSlide();
  const top = slide.elements.filter((e) => st.sel.includes(e.id));
  if (top.length < 2) return;
  const g: GroupEl = {
    id: uid(),
    type: 'group',
    ...unionBox(top.map(boxOf)),
    rot: 0,
    children: structuredClone(top),
  };
  commit((d) => {
    const s = d.slides[st.cur];
    const firstIdx = s.elements.findIndex((e) => st.sel.includes(e.id));
    s.elements = s.elements.filter((e) => !st.sel.includes(e.id));
    s.elements.splice(Math.min(firstIdx, s.elements.length), 0, g as Draft<GroupEl>);
  });
  select([g.id]);
}

export function ungroupSel() {
  const st = getState();
  const slide = curSlide();
  const groups = slide.elements.filter((e) => st.sel.includes(e.id) && e.type === 'group') as GroupEl[];
  if (!groups.length) return;
  const newSel: string[] = [];
  commit((d) => {
    const s = d.slides[st.cur];
    for (const g of groups) {
      const i = s.elements.findIndex((e) => e.id === g.id);
      if (i < 0) continue;
      const kids = structuredClone(g.children);
      if (g.rot) {
        const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
        for (const k of kids) {
          const [nx, ny] = rotatePoint(k.x + k.w / 2, k.y + k.h / 2, cx, cy, g.rot);
          moveEl(k as Draft<SlideElement>, nx - (k.x + k.w / 2), ny - (k.y + k.h / 2));
          k.rot = (k.rot + g.rot) % 360;
        }
      }
      if (g.opacity != null && g.opacity !== 1) kids.forEach((k) => (k.opacity = (k.opacity ?? 1) * g.opacity!));
      s.elements.splice(i, 1, ...(kids as Draft<SlideElement>[]));
      newSel.push(...kids.map((k) => k.id));
    }
  });
  select(newSel);
}

/** 그룹 안 요소가 바뀌면 그룹 상자를 다시 계산 */
export function refitGroups(slide: Draft<Slide>) {
  const fit = (g: Draft<GroupEl>) => {
    g.children.forEach((c) => c.type === 'group' && fit(c));
    const b = unionBox(g.children.map(boxOf));
    g.x = b.x;
    g.y = b.y;
    g.w = b.w;
    g.h = b.h;
  };
  slide.elements.forEach((e) => e.type === 'group' && fit(e));
}

/* ------------------------------------------------------------ 슬라이드 */

export function addSlide(layout?: LayoutId) {
  const st = getState();
  const p = st.pres;
  const cur = p.slides[st.cur];
  // 제목 슬라이드 다음에는 '제목 및 내용', 그 외에는 현재 레이아웃
  const lay = layout ?? (cur ? (cur.layout === 'title' ? 'titleContent' : cur.layout) : 'titleContent');
  const s = newSlide(lay, p.width, p.height);
  if (cur?.transition) s.transition = { ...cur.transition };
  commit((d) => {
    d.slides.splice(st.cur + 1, 0, s as Draft<Slide>);
  });
  goSlide(st.cur + 1);
}

export function duplicateSlides(ids?: string[]) {
  const st = getState();
  const targets = ids?.length ? ids : st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id];
  const slides = st.pres.slides.filter((s) => targets.includes(s.id));
  const lastIdx = Math.max(...slides.map((s) => st.pres.slides.indexOf(s)));
  const copies = slides.map(cloneSlide);
  commit((d) => {
    d.slides.splice(lastIdx + 1, 0, ...(copies as Draft<Slide>[]));
  });
  goSlide(lastIdx + copies.length);
}

export function deleteSlides(ids?: string[]) {
  const st = getState();
  const targets = ids?.length ? ids : st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id];
  if (targets.length >= st.pres.slides.length) {
    // 모두 지우면 빈 슬라이드 하나 남김
    const s = newSlide('blank', st.pres.width, st.pres.height);
    commit((d) => {
      d.slides = [s as Draft<Slide>];
    });
    goSlide(0);
    return;
  }
  const firstIdx = st.pres.slides.findIndex((s) => targets.includes(s.id));
  commit((d) => {
    d.slides = d.slides.filter((s) => !targets.includes(s.id));
  });
  goSlide(Math.max(0, Math.min(firstIdx, getState().pres.slides.length - 1)));
}

export function moveSlides(ids: string[], toIndex: number) {
  const st = getState();
  const moving = st.pres.slides.filter((s) => ids.includes(s.id));
  if (!moving.length) return;
  const curId = st.pres.slides[st.cur]?.id;
  commit((d) => {
    const rest = d.slides.filter((s) => !ids.includes(s.id));
    const before = d.slides.slice(0, toIndex).filter((s) => !ids.includes(s.id)).length;
    rest.splice(before, 0, ...d.slides.filter((s) => ids.includes(s.id)));
    d.slides = rest;
  });
  const ni = getState().pres.slides.findIndex((s) => s.id === curId);
  setState({ cur: Math.max(0, ni) });
}

export function toggleHideSlides(ids?: string[]) {
  const st = getState();
  const targets = ids?.length ? ids : st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id];
  commit((d) => {
    const hide = !d.slides.find((s) => s.id === targets[0])?.hidden;
    d.slides.forEach((s) => {
      if (targets.includes(s.id)) s.hidden = hide;
    });
  });
}

/** 레이아웃 바꾸기: 기존 개체 틀 내용은 같은 종류의 새 개체 틀로 옮김 */
export function changeLayout(layout: LayoutId, slideIds?: string[]) {
  const st = getState();
  const targets = slideIds ?? (st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id]);
  commit((d) => {
    for (const s of d.slides) {
      if (!targets.includes(s.id)) continue;
      const fresh = layoutElements(layout, d.width, d.height) as Draft<ShapeEl>[];
      const oldPh = s.elements.filter((e) => e.type === 'shape' && e.placeholder) as Draft<ShapeEl>[];
      const others = s.elements.filter((e) => !(e.type === 'shape' && e.placeholder));
      const used = new Set<string>();
      for (const f of fresh) {
        const match = oldPh.find((o) => !used.has(o.id) && (o.placeholder === f.placeholder || (f.placeholder === 'body' && o.placeholder === 'subtitle') || (f.placeholder === 'subtitle' && o.placeholder === 'body')));
        if (match) {
          used.add(match.id);
          f.text.html = match.text.html;
          f.id = match.id;
        }
      }
      // 짝이 없는 기존 개체 틀 중 내용 있는 것은 그대로 둠
      const leftovers = oldPh.filter((o) => !used.has(o.id) && o.text.html);
      s.elements = [...(fresh as Draft<SlideElement>[]), ...leftovers, ...others];
      s.layout = layout;
    }
  });
  setState({ sel: [] });
}

export function resetSlide() {
  const st = getState();
  changeLayout(st.pres.slides[st.cur].layout);
}

/* ------------------------------------------------------------ 테마/크기 */

export function applyTheme(theme: Presentation['theme']) {
  commit((d) => {
    d.theme = structuredClone(theme) as Draft<Presentation['theme']>;
  });
}

export function changeSlideSize(w: number, h: number, mode: 'scale' | 'fit') {
  const st = getState();
  const sx = w / st.pres.width, sy = h / st.pres.height;
  const k = mode === 'scale' ? Math.min(sx, sy) : Math.max(sx, sy);
  const ox = (w - st.pres.width * k) / 2, oy = (h - st.pres.height * k) / 2;
  commit((d) => {
    d.width = w;
    d.height = h;
    for (const s of d.slides) {
      const walk = (e: Draft<SlideElement>) => {
        e.x = e.x * k + ox;
        e.y = e.y * k + oy;
        e.w *= k;
        e.h *= k;
        if (e.type === 'shape') {
          e.text.fontSize = Math.round(e.text.fontSize * k * 10) / 10;
          e.text.html = scaleHtmlFont(e.text.html, k);
        }
        if (e.type === 'table') {
          e.colW = e.colW.map((v) => v * k);
          e.rowH = e.rowH.map((v) => v * k);
          e.fontSize *= k;
        }
        if (e.type === 'group') e.children.forEach(walk);
      };
      s.elements.forEach(walk);
    }
  });
}

export function scaleHtmlFont(html: string, k: number): string {
  if (!html.includes('font-size')) return html;
  return html.replace(/font-size:\s*([\d.]+)px/g, (_, v) => `font-size: ${Math.round(parseFloat(v) * k * 10) / 10}px`);
}

/* ------------------------------------------------------------ 서식 복사 */

export function copyFormat(sticky = false) {
  const el = selectedEls()[0];
  if (!el) return;
  let style: unknown = null;
  if (el.type === 'shape') style = { kind: 'shape', fill: el.fill, stroke: el.stroke, shadow: el.shadow, text: { ...el.text, html: undefined } };
  else if (el.type === 'line') style = { kind: 'line', stroke: el.stroke, startArrow: el.startArrow, endArrow: el.endArrow };
  else if (el.type === 'image') style = { kind: 'image', stroke: el.stroke, shadow: el.shadow, radius: el.radius, filters: el.filters };
  setState({ painter: { style, sticky } });
  toast('서식을 복사했어요. 적용할 개체를 클릭하세요');
}

export function pasteFormat(ids?: string[]) {
  const st = getState();
  const p = st.painter?.style as Record<string, unknown> | undefined;
  if (!p) return;
  updateEls(ids ?? st.sel, (e) => {
    if (p.kind === 'shape' && e.type === 'shape') {
      e.fill = structuredClone(p.fill) as ShapeEl['fill'];
      e.stroke = structuredClone(p.stroke) as ShapeEl['stroke'];
      e.shadow = structuredClone(p.shadow) as ShapeEl['shadow'];
      const t = p.text as Partial<ShapeEl['text']>;
      const html = e.text.html;
      Object.assign(e.text, structuredClone({ ...t }), { html, autofit: e.text.autofit });
    } else if (p.kind === 'shape' && e.type === 'image') {
      e.stroke = structuredClone(p.stroke) as ImageEl['stroke'];
      e.shadow = structuredClone(p.shadow) as ImageEl['shadow'];
    } else if (p.kind === 'line' && e.type === 'line') {
      Object.assign(e, structuredClone({ stroke: p.stroke, startArrow: p.startArrow, endArrow: p.endArrow }));
    } else if (p.kind === 'image' && e.type === 'image') {
      Object.assign(e, structuredClone({ stroke: p.stroke, shadow: p.shadow, radius: p.radius, filters: p.filters }));
    } else if (p.kind === 'line' && e.type === 'shape') {
      e.stroke = structuredClone(p.stroke) as ShapeEl['stroke'];
    }
  });
  if (!st.painter?.sticky) setState({ painter: null });
}

/* ------------------------------------------------------------ 기타 */

export function topLevelSelection(): SlideElement[] {
  const slide = curSlide();
  return getState().sel.map((id) => topLevelOf(slide.elements, id)).filter(Boolean) as SlideElement[];
}

export function lockSel() {
  const els = selectedEls();
  const lock = !els.every((e) => e.locked);
  updateEls(getState().sel, (e) => {
    e.locked = lock;
  });
}

export const QUICK_STYLES = (accent: string) => [
  { fill: accent, stroke: shade(accent, -0.35), text: '#ffffff' },
  { fill: '#ffffff', stroke: accent, text: accent },
  { fill: shade(accent, 0.75), stroke: null, text: shade(accent, -0.5) },
  { fill: shade(accent, -0.3), stroke: null, text: '#ffffff' },
];
