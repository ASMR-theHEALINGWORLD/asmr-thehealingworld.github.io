import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import type { Draft } from 'immer';
import type { LineEl, ShapeEl, SlideElement, TableEl } from '../model/types';
import {
  beginTx,
  commit,
  curSlide,
  endTx,
  findEl,
  getState,
  patchPres,
  select,
  setState,
  topLevelOf,
  useEditor,
  type ToolKind,
} from '../model/store';
import { SlideView } from '../render/SlideView';
import type { RenderCtx } from '../render/ElementView';
import { linePoints } from '../render/ElementView';
import { boxOf, moveEl, rotatePoint, setBox, unionBox, type Box } from '../model/geom';
import { addShapeFromTool, cloneWithNewIds, insertImageFiles, pasteFormat, refitGroups } from '../model/actions';
import { isEmptyHtml } from '../render/TextContent';
import { setActiveEditor, writeEditingHtml } from './textCommands';
import { DEFAULT_ADJ } from '../model/shapes';
import { openContextMenu } from '../panels/ContextMenu';
import { openFileFromDrop } from '../io/files';

type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const HV: Record<Handle, [number, number]> = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };

type Drag =
  | { kind: 'move'; start: [number, number]; ids: string[]; orig: Map<string, SlideElement>; moved: boolean; dup: boolean; clickId: string | null; wasSelected: boolean; client: [number, number] }
  | { kind: 'resize'; handle: Handle; ids: string[]; orig: Map<string, SlideElement>; box0: Box; rot: number; shift: boolean }
  | { kind: 'rotate'; ids: string[]; orig: Map<string, SlideElement>; center: [number, number]; a0: number }
  | { kind: 'line'; id: string; end: 1 | 2; orig: LineEl }
  | { kind: 'adj'; id: string; orig: ShapeEl }
  | { kind: 'marquee'; start: [number, number]; cur: [number, number]; add: boolean; base: string[] }
  | { kind: 'draw'; tool: ToolKind; start: [number, number]; cur: [number, number] }
  | { kind: 'cells'; id: string; r0: number; c0: number; moved: boolean; client: [number, number] };

const MARGIN = 40;

/** 클릭 위치에 커서 놓기 */
function placeCaret(root: HTMLElement, clientX?: number, clientY?: number, selectAll = false) {
  root.focus({ preventScroll: true });
  const sel = window.getSelection();
  if (!sel) return;
  if (selectAll) {
    const r = document.createRange();
    r.selectNodeContents(root);
    sel.removeAllRanges();
    sel.addRange(r);
    return;
  }
  let range: Range | null = null;
  if (clientX != null && clientY != null) {
    const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    if (d.caretPositionFromPoint) {
      const p = d.caretPositionFromPoint(clientX, clientY);
      if (p && root.contains(p.offsetNode)) {
        range = document.createRange();
        range.setStart(p.offsetNode, p.offset);
      }
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(clientX, clientY);
      if (r && root.contains(r.startContainer)) range = r;
    }
  }
  if (!range) {
    range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
  }
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

let editorRoot: HTMLDivElement | null = null;

/** 텍스트 편집 시작 */
export function startEdit(id: string, opts: { x?: number; y?: number; selectAll?: boolean; sync?: boolean } = {}) {
  const st = getState();
  const slide = curSlide(st);
  const baseId = id.split(':')[0];
  const el = findEl(slide.elements, baseId);
  if (!el || el.locked) return;
  if (el.type === 'shape' && el.placeholder === 'body' && isEmptyHtml(el.text.html) && !el.prompt?.includes('그림')) {
    const inGroup = el.text.fontSize >= 20 && slide.layout !== 'section' && slide.layout !== 'contentCaption' && slide.layout !== 'pictureCaption';
    if (inGroup && !el.text.bold) {
      patchPres((d) => {
        const e = findEl(d.slides[st.cur].elements as SlideElement[], baseId) as Draft<ShapeEl> | null;
        if (e) e.text.html = '<ul><li><br></li></ul>';
      });
    }
  }
  const apply = () => setState({ editing: id, sel: [baseId], cellSel: null });
  if (opts.sync) flushSync(apply);
  else apply();
  const focus = () => {
    if (editorRoot) placeCaret(editorRoot, opts.x, opts.y, opts.selectAll);
  };
  if (opts.sync) focus();
  else requestAnimationFrame(focus);
}

/** 텍스트 편집 끝내기 (빈 텍스트 상자는 지움) */
export function endEdit() {
  const st = getState();
  if (!st.editing) return;
  const id = st.editing.split(':')[0];
  const el = findEl(curSlide(st).elements, id);
  setActiveEditor(null);
  window.getSelection()?.removeAllRanges();
  if (el?.type === 'shape') {
    const empty = isEmptyHtml(el.text.html);
    if (empty && el.textbox && !el.placeholder) {
      commit((d) => {
        d.slides[st.cur].elements = d.slides[st.cur].elements.filter((e) => e.id !== id);
      });
      setState({ editing: null, sel: [] });
      return;
    }
    if (empty && el.text.html) {
      patchPres((d) => {
        const e = findEl(d.slides[st.cur].elements as SlideElement[], id) as Draft<ShapeEl> | null;
        if (e) e.text.html = '';
      });
    }
  }
  setState({ editing: null });
}

export function Canvas() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const sel = useEditor((s) => s.sel);
  const editing = useEditor((s) => s.editing);
  const tool = useEditor((s) => s.tool);
  const zoom = useEditor((s) => s.zoom);
  const fit = useEditor((s) => s.fit);
  const grid = useEditor((s) => s.grid);
  const guides = useEditor((s) => s.guides);
  const ruler = useEditor((s) => s.ruler);
  const painter = useEditor((s) => s.painter);
  const cellSel = useEditor((s) => s.cellSel);
  const slide = pres.slides[cur] ?? pres.slides[0];
  const W = pres.width, H = pres.height;

  const wrapRef = useRef<HTMLDivElement>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const drag = useRef<Drag | null>(null);
  const [, force] = useState(0);
  const [snap, setSnap] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const fitScale = Math.max(0.05, Math.min((size.w - MARGIN * 2) / W, (size.h - MARGIN * 2) / H));
  const scale = fit ? fitScale : zoom;
  useEffect(() => {
    if (fit && Math.abs(getState().zoom - fitScale) > 0.001) setState({ zoom: fitScale });
  }, [fit, fitScale]);

  const stageW = Math.max(size.w, W * scale + MARGIN * 2);
  const stageH = Math.max(size.h, H * scale + MARGIN * 2);
  const offX = (stageW - W * scale) / 2;
  const offY = (stageH - H * scale) / 2;

  /** 화면 좌표 → 슬라이드 좌표 */
  const toSlide = useCallback(
    (cx: number, cy: number): [number, number] => {
      const r = holderRef.current!.getBoundingClientRect();
      return [(cx - r.left) / scale, (cy - r.top) / scale];
    },
    [scale],
  );

  /* ------------------------------------------------ 렌더 컨텍스트 */
  const ctx = useMemo<Omit<RenderCtx, 'theme' | 'fields'>>(
    () => ({
      mode: 'edit',
      editing,
      cellSel,
      editRef: (el) => {
        editorRoot = el;
        setActiveEditor(el);
      },
      onTextInput: (key, html) => writeEditingHtml(key, html),
      onAutoSize: (id, h, w) => {
        const st = getState();
        const e = findEl(curSlide(st).elements, id);
        if (!e) return;
        const needH = Math.abs(e.h - h) > 0.5;
        const needW = w != null && Math.abs(e.w - w) > 0.5;
        if (!needH && !needW) return;
        patchPres((d) => {
          const el = findEl(d.slides[st.cur].elements as SlideElement[], id);
          if (!el) return;
          if (needH) {
            if (el.type === 'shape' && el.text.vAlign === 'bottom') el.y -= h - el.h;
            el.h = h;
          }
          if (needW && w != null) el.w = w;
          refitGroups(d.slides[st.cur]);
        });
      },
    }),
    [editing, cellSel],
  );

  /* ------------------------------------------------ 스냅 */
  const snapTargets = useMemo(() => {
    const xs = [0, W / 2, W];
    const ys = [0, H / 2, H];
    return { xs, ys };
  }, [W, H]);

  function computeSnap(b: Box, ignore: Set<string>, thr: number) {
    const xs = [...snapTargets.xs];
    const ys = [...snapTargets.ys];
    for (const e of curSlide().elements) {
      if (ignore.has(e.id) || e.hidden) continue;
      xs.push(e.x, e.x + e.w / 2, e.x + e.w);
      ys.push(e.y, e.y + e.h / 2, e.y + e.h);
    }
    const bx = [b.x, b.x + b.w / 2, b.x + b.w];
    const by = [b.y, b.y + b.h / 2, b.y + b.h];
    let dx = 0, dy = 0, bestX = thr, bestY = thr;
    for (const v of bx) for (const t of xs) if (Math.abs(t - v) < bestX) { bestX = Math.abs(t - v); dx = t - v; }
    for (const v of by) for (const t of ys) if (Math.abs(t - v) < bestY) { bestY = Math.abs(t - v); dy = t - v; }
    const lx: number[] = [], ly: number[] = [];
    if (bestX < thr) bx.forEach((v) => xs.forEach((t) => Math.abs(t - (v + dx)) < 0.01 && lx.push(t)));
    if (bestY < thr) by.forEach((v) => ys.forEach((t) => Math.abs(t - (v + dy)) < 0.01 && ly.push(t)));
    return { dx: bestX < thr ? dx : 0, dy: bestY < thr ? dy : 0, lx: [...new Set(lx)], ly: [...new Set(ly)] };
  }

  /* ------------------------------------------------ 포인터 */

  function origMap(ids: string[]) {
    const m = new Map<string, SlideElement>();
    const s = curSlide();
    ids.forEach((id) => {
      const e = findEl(s.elements, id);
      if (e) m.set(id, structuredClone(e));
    });
    return m;
  }

  /** 클릭한 DOM 에서 선택할 요소 id */
  function pickId(target: HTMLElement): string | null {
    const node = target.closest('[data-id]') as HTMLElement | null;
    if (!node || !holderRef.current?.contains(node)) return null;
    const id = node.dataset.id!;
    const s = curSlide();
    const top = topLevelOf(s.elements, id);
    if (!top) return null;
    const st = getState();
    if (top.type === 'group' && top.id !== id) {
      // 그룹을 이미 선택했거나 그룹 안 요소를 선택 중이면 안쪽 요소
      const inside = st.sel.some((sid) => sid !== top.id && findEl(top.children, sid));
      if (st.sel.includes(top.id) || inside) {
        // 가장 바깥 자식부터
        const childTop = top.children.find((c) => c.id === id || (c.type === 'group' && findEl(c.children, id)));
        return childTop?.id ?? id;
      }
      return top.id;
    }
    return top.id;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    const st = getState();
    // 편집 중인 글자 영역 안 클릭은 브라우저에 맡김
    if (st.editing && target.closest('[contenteditable="true"]')) return;
    if (target.closest('.no-canvas')) return;
    const p = toSlide(e.clientX, e.clientY);

    const handle = (target.closest('[data-handle]') as HTMLElement | null)?.dataset.handle;
    if (handle) {
      e.preventDefault();
      if (st.editing) endEdit();
      const ids = st.sel.filter((id) => !findEl(curSlide().elements, id)?.locked);
      if (!ids.length) return;
      const orig = origMap(ids);
      if (handle === 'rot') {
        const b = ids.length === 1 ? boxOf(orig.get(ids[0])!) : unionBox([...orig.values()].map(boxOf));
        const c: [number, number] = [b.x + b.w / 2, b.y + b.h / 2];
        drag.current = { kind: 'rotate', ids, orig, center: c, a0: Math.atan2(p[1] - c[1], p[0] - c[0]) };
      } else if (handle === 'p1' || handle === 'p2') {
        drag.current = { kind: 'line', id: ids[0], end: handle === 'p1' ? 1 : 2, orig: orig.get(ids[0]) as LineEl };
      } else if (handle === 'adj') {
        drag.current = { kind: 'adj', id: ids[0], orig: orig.get(ids[0]) as ShapeEl };
      } else {
        const single = ids.length === 1 ? orig.get(ids[0])! : null;
        drag.current = {
          kind: 'resize',
          handle: handle as Handle,
          ids,
          orig,
          box0: single ? boxOf(single) : unionBox([...orig.values()].map(boxOf)),
          rot: single ? single.rot : 0,
          shift: false,
        };
      }
      beginTx();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (st.tool) {
      e.preventDefault();
      if (st.editing) endEdit();
      drag.current = { kind: 'draw', tool: st.tool, start: p, cur: p };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      force((n) => n + 1);
      return;
    }

    if (st.editing) endEdit();
    const id = pickId(target);

    if (id) {
      const s = curSlide();
      const el = findEl(s.elements, id)!;
      if (st.painter) {
        pasteFormat([id]);
        select([id]);
        return;
      }
      // 표 셀
      const td = target.closest('td[data-cell]') as HTMLElement | null;
      if (el.type === 'table' && td && st.sel.includes(id) && !e.shiftKey) {
        const [r, c] = td.dataset.cell!.split(':').map(Number);
        drag.current = { kind: 'cells', id, r0: r, c0: c, moved: false, client: [e.clientX, e.clientY] };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        return;
      }
      const wasSelected = st.sel.includes(id) && st.sel.length === 1;
      let ids = st.sel;
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (st.sel.includes(id) && !(e.ctrlKey && !e.shiftKey)) {
          select(st.sel.filter((x) => x !== id));
          return;
        }
        if (!st.sel.includes(id)) ids = [...st.sel.filter((x) => topLevelOf(s.elements, x)?.id !== id), id];
      } else if (!st.sel.includes(id)) {
        ids = [id];
      }
      if (ids !== st.sel) select(ids);
      const movable = ids.filter((x) => !findEl(s.elements, x)?.locked);
      drag.current = {
        kind: 'move',
        start: p,
        ids: movable,
        orig: origMap(movable),
        moved: false,
        dup: e.ctrlKey || e.metaKey,
        clickId: id,
        wasSelected,
        client: [e.clientX, e.clientY],
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }

    // 빈 곳: 영역 선택
    e.preventDefault();
    const add = e.shiftKey || e.ctrlKey;
    if (!add) select([]);
    drag.current = { kind: 'marquee', start: p, cur: p, add, base: add ? st.sel : [] };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    force((n) => n + 1);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = toSlide(e.clientX, e.clientY);
    const st = getState();
    const idx = st.cur;
    const thr = 6 / scale;

    if (d.kind === 'move') {
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.client[0], e.clientY - d.client[1]) < 3) return;
        d.moved = true;
        beginTx();
        if (d.dup && d.ids.length) {
          // Ctrl+끌기: 복사본을 끌기
          const copies = d.ids.map((id) => cloneWithNewIds(d.orig.get(id)!));
          commit((dd) => {
            dd.slides[idx].elements.push(...(copies as Draft<SlideElement>[]));
          });
          d.ids = copies.map((c) => c.id);
          d.orig = new Map(copies.map((c) => [c.id, structuredClone(c)]));
          setState({ sel: d.ids });
        }
      }
      let dx = p[0] - d.start[0], dy = p[1] - d.start[1];
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      let lines = { lx: [] as number[], ly: [] as number[] };
      if (st.snap && !e.altKey && d.ids.length) {
        const b = unionBox([...d.orig.values()].map(boxOf));
        const s = computeSnap({ ...b, x: b.x + dx, y: b.y + dy }, new Set(d.ids), thr);
        dx += s.dx;
        dy += s.dy;
        lines = s;
      }
      setSnap({ x: lines.lx, y: lines.ly });
      commit((dd) => {
        const slide = dd.slides[idx];
        for (const id of d.ids) {
          const el = findEl(slide.elements as SlideElement[], id) as Draft<SlideElement> | null;
          const o = d.orig.get(id);
          if (!el || !o) continue;
          moveEl(el, o.x + dx - el.x, o.y + dy - el.y);
        }
        refitGroups(slide);
      });
      return;
    }

    if (d.kind === 'resize') {
      const [hx, hy] = HV[d.handle];
      const b = d.box0;
      const c0: [number, number] = [b.x + b.w / 2, b.y + b.h / 2];
      const [lx, ly] = rotatePoint(p[0], p[1], c0[0], c0[1], -d.rot).map((v, i) => v - c0[i]);
      const fromCenter = e.ctrlKey || e.metaKey;
      const firstEl = d.orig.get(d.ids[0])!;
      const lockAspect = e.shiftKey !== (d.ids.length === 1 && firstEl.type === 'image' && hx !== 0 && hy !== 0);
      const ax = fromCenter ? 0 : -hx * b.w / 2;
      const ay = fromCenter ? 0 : -hy * b.h / 2;
      let nw = hx === 0 ? b.w : fromCenter ? Math.abs(lx) * 2 : hx * (lx - ax);
      let nh = hy === 0 ? b.h : fromCenter ? Math.abs(ly) * 2 : hy * (ly - ay);
      const minS = 1;
      nw = Math.max(minS, nw);
      nh = Math.max(minS, nh);
      if (lockAspect && b.w > 0 && b.h > 0) {
        if (hx !== 0 && hy !== 0) {
          const k = Math.max(nw / b.w, nh / b.h);
          nw = b.w * k;
          nh = b.h * k;
        } else if (hx !== 0) nh = (b.h * nw) / b.w;
        else nw = (b.w * nh) / b.h;
      }
      const clx = fromCenter ? 0 : ax + hx * nw / 2 * (hx === 0 ? 0 : 1);
      const cly = fromCenter ? 0 : ay + hy * nh / 2 * (hy === 0 ? 0 : 1);
      const [gcx, gcy] = rotatePoint(c0[0] + (hx === 0 ? 0 : clx), c0[1] + (hy === 0 ? 0 : cly), c0[0], c0[1], d.rot);
      const nb: Box = { x: gcx - nw / 2, y: gcy - nh / 2, w: nw, h: nh };
      commit((dd) => {
        const slide = dd.slides[idx];
        for (const id of d.ids) {
          const el = findEl(slide.elements as SlideElement[], id) as Draft<SlideElement> | null;
          const o = d.orig.get(id);
          if (!el || !o) continue;
          // 원래 상태에서 다시 계산
          Object.assign(el, structuredClone(o));
          if (d.ids.length === 1) {
            setBox(el, nb);
          } else {
            const sx = nb.w / (b.w || 1), sy = nb.h / (b.h || 1);
            setBox(el, { x: nb.x + (o.x - b.x) * sx, y: nb.y + (o.y - b.y) * sy, w: o.w * sx, h: o.h * sy });
          }
          if (el.type === 'shape' && el.textbox && hx !== 0 && !el.text.wrap) el.text.wrap = true;
          if (el.type === 'shape' && el.text.autofit === 'resize' && hy !== 0 && hx === 0) el.text.autofit = 'none';
        }
        refitGroups(slide);
      });
      return;
    }

    if (d.kind === 'rotate') {
      const a = Math.atan2(p[1] - d.center[1], p[0] - d.center[0]);
      let delta = ((a - d.a0) * 180) / Math.PI;
      commit((dd) => {
        const slide = dd.slides[idx];
        for (const id of d.ids) {
          const el = findEl(slide.elements as SlideElement[], id) as Draft<SlideElement> | null;
          const o = d.orig.get(id);
          if (!el || !o) continue;
          let r = o.rot + delta;
          if (e.shiftKey) r = Math.round(r / 15) * 15;
          else if (Math.abs(((r % 90) + 90) % 90) < 2 || Math.abs(((r % 90) + 90) % 90) > 88) r = Math.round(r / 90) * 90;
          el.rot = ((r % 360) + 360) % 360;
          if (d.ids.length > 1) {
            const [nx, ny] = rotatePoint(o.x + o.w / 2, o.y + o.h / 2, d.center[0], d.center[1], delta);
            moveEl(el, nx - o.w / 2 - el.x, ny - o.h / 2 - el.y);
          }
        }
      });
      delta = 0;
      return;
    }

    if (d.kind === 'line') {
      const o = d.orig;
      const pts = linePoints(o);
      let x1 = o.x + pts.x1, y1 = o.y + pts.y1, x2 = o.x + pts.x2, y2 = o.y + pts.y2;
      let [px, py] = p;
      const [fx, fy] = d.end === 1 ? [x2, y2] : [x1, y1];
      if (e.shiftKey) {
        const ang = Math.atan2(py - fy, px - fx);
        const len = Math.hypot(px - fx, py - fy);
        const sa = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
        px = fx + Math.cos(sa) * len;
        py = fy + Math.sin(sa) * len;
      } else if (st.snap && !e.altKey) {
        const s = computeSnap({ x: px, y: py, w: 0, h: 0 }, new Set([o.id]), thr);
        px += s.dx;
        py += s.dy;
      }
      if (d.end === 1) {
        x1 = px;
        y1 = py;
      } else {
        x2 = px;
        y2 = py;
      }
      commit((dd) => {
        const el = findEl(dd.slides[idx].elements as SlideElement[], o.id) as Draft<LineEl> | null;
        if (!el) return;
        el.x = Math.min(x1, x2);
        el.y = Math.min(y1, y2);
        el.w = Math.abs(x2 - x1);
        el.h = Math.abs(y2 - y1);
        el.flipH = x2 < x1;
        el.flipV = y2 < y1;
        refitGroups(dd.slides[idx]);
      });
      return;
    }

    if (d.kind === 'adj') {
      const o = d.orig;
      const [lx, ly] = rotatePoint(p[0], p[1], o.x + o.w / 2, o.y + o.h / 2, -o.rot).map((v, i) => v - (i === 0 ? o.x : o.y));
      const a = adjFromPoint(o, lx, ly);
      commit((dd) => {
        const el = findEl(dd.slides[idx].elements as SlideElement[], o.id) as Draft<ShapeEl> | null;
        if (el) el.adj = [a];
      });
      return;
    }

    if (d.kind === 'marquee' || d.kind === 'draw') {
      d.cur = p;
      force((n) => n + 1);
      return;
    }

    if (d.kind === 'cells') {
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('td[data-cell]') as HTMLElement | null;
      if (!under) return;
      const [r, c] = under.dataset.cell!.split(':').map(Number);
      if (!d.moved && (r !== d.r0 || c !== d.c0)) d.moved = true;
      if (d.moved) setState({ cellSel: { id: d.id, r0: d.r0, c0: d.c0, r1: r, c1: c }, editing: null });
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    setSnap({ x: [], y: [] });
    if (!d) return;
    const st = getState();
    if (d.kind === 'move') {
      if (d.moved) endTx();
      else if (d.clickId && d.wasSelected && !e.shiftKey && !e.ctrlKey) {
        // 이미 선택한 텍스트 도형을 다시 클릭 → 글자 편집
        const el = findEl(curSlide().elements, d.clickId);
        if (el && el.type === 'shape' && (el.text.html || el.textbox || el.placeholder)) {
          startEdit(el.id, { x: e.clientX, y: e.clientY, sync: true });
        }
      }
      return;
    }
    if (d.kind === 'resize' || d.kind === 'rotate' || d.kind === 'line' || d.kind === 'adj') {
      endTx();
      return;
    }
    if (d.kind === 'marquee') {
      const b = normBox(d.start, d.cur);
      if (b.w > 2 || b.h > 2) {
        const inside = curSlide()
          .elements.filter((el) => !el.locked || true)
          .filter((el) => el.x >= b.x && el.y >= b.y && el.x + el.w <= b.x + b.w && el.y + el.h <= b.y + b.h)
          .map((el) => el.id);
        select([...new Set([...d.base, ...inside])]);
      }
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'draw') {
      let b = normBox(d.start, d.cur);
      const isLine = ['line', 'arrowLine', 'doubleArrowLine', 'elbow', 'curve'].includes(d.tool);
      const small = b.w < 4 && b.h < 4;
      let created: SlideElement;
      if (isLine) {
        let [x2, y2] = small ? [d.start[0] + 96, d.start[1]] : d.cur;
        if (e.shiftKey && !small) {
          const ang = Math.atan2(y2 - d.start[1], x2 - d.start[0]);
          const len = Math.hypot(x2 - d.start[0], y2 - d.start[1]);
          const sa = Math.round(ang / (Math.PI / 4)) * (Math.PI / 4);
          x2 = d.start[0] + Math.cos(sa) * len;
          y2 = d.start[1] + Math.sin(sa) * len;
        }
        created = addShapeFromTool(d.tool, { x: d.start[0], y: d.start[1], w: x2 - d.start[0], h: y2 - d.start[1] });
      } else {
        if (small) {
          b = d.tool === 'textbox' ? { x: d.start[0], y: d.start[1], w: 0, h: 0 } : { x: d.start[0] - 48, y: d.start[1] - 48, w: 96, h: 96 };
        } else if (e.shiftKey) {
          const m = Math.max(b.w, b.h);
          b = { x: d.cur[0] < d.start[0] ? d.start[0] - m : d.start[0], y: d.cur[1] < d.start[1] ? d.start[1] - m : d.start[1], w: m, h: m };
        }
        created = addShapeFromTool(d.tool, b);
      }
      if (!st.toolLock) setState({ tool: null });
      if (created.type === 'shape' && created.textbox) startEdit(created.id, { sync: true });
      force((n) => n + 1);
      return;
    }
    if (d.kind === 'cells') {
      if (!d.moved) {
        setState({ cellSel: null });
        startEdit(`${d.id}:${d.r0}:${d.c0}`, { x: e.clientX, y: e.clientY, sync: true });
      }
    }
  }

  function onDoubleClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.closest('[contenteditable="true"]')) return;
    const node = target.closest('[data-id]') as HTMLElement | null;
    if (!node) return;
    const s = curSlide();
    const id = node.dataset.id!;
    const el = findEl(s.elements, id);
    if (!el) return;
    const top = topLevelOf(s.elements, id)!;
    if (el.type === 'shape') {
      void top;
      startEdit(el.id, { x: e.clientX, y: e.clientY, sync: true });
    } else if (el.type === 'table') {
      const td = target.closest('td[data-cell]') as HTMLElement | null;
      if (td) startEdit(`${el.id}:${td.dataset.cell}`, { x: e.clientX, y: e.clientY, sync: true });
    } else if (el.type === 'chart') {
      setState({ dialog: { kind: 'chartData', data: el.id } });
    } else if (el.type === 'image' || el.type === 'line') {
      setState({ pane: 'format', sel: [el.id] });
    }
  }

  function onContextMenu(e: React.MouseEvent) {
    e.preventDefault();
    const target = e.target as HTMLElement;
    if (target.closest('[contenteditable="true"]')) {
      openContextMenu(e.clientX, e.clientY, 'text');
      return;
    }
    const id = pickId(target);
    if (id) {
      if (!getState().sel.includes(id)) select([id]);
      openContextMenu(e.clientX, e.clientY, 'element');
    } else {
      select([]);
      openContextMenu(e.clientX, e.clientY, 'canvas');
    }
  }

  function onWheel(e: React.WheelEvent) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const z = getState().zoom;
      const nz = Math.max(0.1, Math.min(4, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
      setState({ zoom: nz, fit: false });
    }
  }

  // ctrl+휠 기본 확대 막기 (passive 아님)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const h = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (!files.length) return;
    const office = files.find((f) => /\.(pptx|wslides|json)$/i.test(f.name));
    if (office) {
      openFileFromDrop(office);
      return;
    }
    const [x, y] = toSlide(e.clientX, e.clientY);
    insertImageFiles(files, { x, y });
  }

  /* ------------------------------------------------ 오버레이 */
  const d = drag.current;
  const selEls = sel.map((id) => findEl(slide.elements, id)).filter(Boolean) as SlideElement[];
  const multi = selEls.length > 1;
  const S = (v: number) => v * scale;

  const placeholders = slide.elements.filter(
    (el) => (el.type === 'shape' && (el.placeholder || el.textbox) && isEmptyHtml(el.text.html) && !sel.includes(el.id)),
  );

  return (
    <div
      ref={wrapRef}
      className={`workspace ${tool ? 'drawing' : ''} ${painter ? 'painting' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      onWheel={onWheel}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      tabIndex={-1}
      data-area="canvas"
    >
      <div className="stage" style={{ width: stageW, height: stageH }}>
        {ruler && <Rulers W={W} H={H} scale={scale} offX={offX} offY={offY} />}
        <div ref={holderRef} className="slide-holder" style={{ left: offX, top: offY, width: W * scale, height: H * scale }}>
          <SlideView pres={pres} slide={slide} index={cur} ctx={ctx} scale={scale} style={{ overflow: 'visible', boxShadow: 'var(--slide-shadow)' }} />
          <div className="slide-clip-bg" style={{ width: W * scale, height: H * scale }} />
          {/* 오버레이 */}
          <div className="overlay" style={{ width: W * scale, height: H * scale }}>
            {grid && <div className="grid-lines" style={{ backgroundSize: `${S(W / 24)}px ${S(W / 24)}px` }} />}
            {guides && (
              <>
                <div className="guide v" style={{ left: S(W / 2) }} />
                <div className="guide h" style={{ top: S(H / 2) }} />
              </>
            )}
            {placeholders.map((el) => (
              <div key={el.id} className="ph-outline" style={boxStyle(el, scale)} />
            ))}
            {editing && (() => {
              const el = findEl(slide.elements, editing.split(':')[0]);
              return el ? <div className="edit-outline" style={boxStyle(el, scale)} /> : null;
            })()}
            {selEls.map((el) =>
              el.type === 'line' ? (
                <LineHandles key={el.id} el={el} scale={scale} />
              ) : (
                <SelBox key={el.id} el={el} scale={scale} handles={!multi && !el.locked && !editing} locked={!!el.locked} dim={!!editing} />
              ),
            )}
            {multi && (() => {
              const b = unionBox(selEls.map(boxOf));
              return <SelBox el={{ ...b, rot: 0 } as SlideElement} scale={scale} handles={!editing} group locked={false} dim={false} />;
            })()}
            {snap.x.map((x, i) => (
              <div key={`sx${i}`} className="snap v" style={{ left: S(x) }} />
            ))}
            {snap.y.map((y, i) => (
              <div key={`sy${i}`} className="snap h" style={{ top: S(y) }} />
            ))}
            {d?.kind === 'marquee' && (() => {
              const b = normBox(d.start, d.cur);
              return <div className="marquee" style={{ left: S(b.x), top: S(b.y), width: S(b.w), height: S(b.h) }} />;
            })()}
            {d?.kind === 'draw' && <DrawPreview d={d} scale={scale} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function normBox(a: [number, number], b: [number, number]): Box {
  return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
}

function boxStyle(el: { x: number; y: number; w: number; h: number; rot: number }, scale: number): CSSProperties {
  return {
    left: el.x * scale,
    top: el.y * scale,
    width: el.w * scale,
    height: el.h * scale,
    transform: el.rot ? `rotate(${el.rot}deg)` : undefined,
  };
}

function SelBox({ el, scale, handles, group, locked, dim }: { el: SlideElement; scale: number; handles: boolean; group?: boolean; locked: boolean; dim: boolean }) {
  const adj = !group && el.type === 'shape' ? adjHandle(el) : null;
  return (
    <div className={`sel-box ${group ? 'group' : ''} ${locked ? 'locked' : ''} ${dim ? 'dim' : ''}`} style={boxStyle(el, scale)}>
      {handles && (
        <>
          {HANDLES.map((h) => (
            <div key={h} className={`handle h-${h}`} data-handle={h} />
          ))}
          <div className="rot-stem" />
          <div className="handle rot" data-handle="rot" title="회전" />
          {adj && <div className="handle adj" data-handle="adj" style={{ left: adj[0] * scale, top: adj[1] * scale }} />}
        </>
      )}
      {locked && <div className="lock-badge">🔒</div>}
    </div>
  );
}

function LineHandles({ el, scale }: { el: LineEl; scale: number }) {
  const p = linePoints(el);
  return (
    <>
      <div className="handle line-end" data-handle="p1" style={{ left: (el.x + p.x1) * scale, top: (el.y + p.y1) * scale }} />
      <div className="handle line-end" data-handle="p2" style={{ left: (el.x + p.x2) * scale, top: (el.y + p.y2) * scale }} />
    </>
  );
}

function DrawPreview({ d, scale }: { d: Extract<Drag, { kind: 'draw' }>; scale: number }) {
  const isLine = ['line', 'arrowLine', 'doubleArrowLine', 'elbow', 'curve'].includes(d.tool);
  if (isLine) {
    return (
      <svg className="draw-preview" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }} width={1} height={1}>
        <line x1={d.start[0] * scale} y1={d.start[1] * scale} x2={d.cur[0] * scale} y2={d.cur[1] * scale} stroke="#3879d9" strokeWidth={1.5} strokeDasharray="4 3" />
      </svg>
    );
  }
  const b = normBox(d.start, d.cur);
  return <div className="marquee draw" style={{ left: b.x * scale, top: b.y * scale, width: b.w * scale, height: b.h * scale }} />;
}

/* ------------------------------------------------ 조정 핸들 */

function adjHandle(el: SlideElement): [number, number] | null {
  if (el.type !== 'shape') return null;
  const a = el.adj?.[0] ?? DEFAULT_ADJ[el.shape];
  if (a == null) return null;
  const m = Math.min(el.w, el.h);
  switch (el.shape) {
    case 'roundRect':
      return [a * m, 0];
    case 'snipRect':
      return [el.w - a * m, 0];
    case 'parallelogram':
    case 'trapezoid':
      return [a * el.w, 0];
    case 'donut':
    case 'frame':
    case 'blockArc':
      return [a * m, el.h / 2];
    case 'chevron':
    case 'homePlate':
      return [el.w - Math.min(el.w, el.h * a), 0];
    case 'rightArrow':
      return [el.w - Math.min(el.w, el.h * a * 2), 0];
    case 'leftArrow':
      return [Math.min(el.w, el.h * a * 2), 0];
    case 'can':
    case 'cube':
      return [el.w / 2, (a * m) / 2];
    case 'plus':
      return [a * el.w, 0];
    case 'star5':
      return [el.w / 2, el.h / 2 - (a * el.h) / 2];
    default:
      return null;
  }
}

function adjFromPoint(el: ShapeEl, lx: number, ly: number): number {
  const m = Math.min(el.w, el.h) || 1;
  const c = (v: number, max = 1) => Math.max(0, Math.min(max, v));
  switch (el.shape) {
    case 'roundRect':
      return c(lx / m, 0.5);
    case 'snipRect':
      return c((el.w - lx) / m, 0.5);
    case 'parallelogram':
    case 'trapezoid':
    case 'plus':
      return c(lx / (el.w || 1), 0.5);
    case 'donut':
    case 'frame':
    case 'blockArc':
      return c(lx / m, 0.5);
    case 'chevron':
    case 'homePlate':
      return c((el.w - lx) / (el.h || 1), 2);
    case 'rightArrow':
      return c((el.w - lx) / (el.h * 2 || 1), 1);
    case 'leftArrow':
      return c(lx / (el.h * 2 || 1), 1);
    case 'can':
    case 'cube':
      return c((ly * 2) / m, 1);
    case 'star5':
      return c(((el.h / 2 - ly) * 2) / (el.h || 1), 1);
    default:
      return 0.25;
  }
}

/* ------------------------------------------------ 눈금자 */

function Rulers({ W, H, scale, offX, offY }: { W: number; H: number; scale: number; offX: number; offY: number }) {
  // 1cm = 28.35pt
  const cm = 28.3465;
  const ticksX = Math.floor(W / cm / 2);
  const ticksY = Math.floor(H / cm / 2);
  return (
    <>
      <div className="ruler rx" style={{ left: offX, width: W * scale }}>
        {Array.from({ length: ticksX * 2 + 1 }, (_, i) => {
          const v = i - ticksX;
          return (
            <span key={i} style={{ left: (W / 2 + v * cm) * scale }}>
              {Math.abs(v)}
            </span>
          );
        })}
      </div>
      <div className="ruler ry" style={{ top: offY, height: H * scale }}>
        {Array.from({ length: ticksY * 2 + 1 }, (_, i) => {
          const v = i - ticksY;
          return (
            <span key={i} style={{ top: (H / 2 + v * cm) * scale }}>
              {Math.abs(v)}
            </span>
          );
        })}
      </div>
    </>
  );
}

export type { TableEl };
