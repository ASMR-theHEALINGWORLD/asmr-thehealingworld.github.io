import type { Draft } from 'immer';
import type { TableEl, TableCell } from './types';
import { getState, setState, updateEls } from './store';
import { endEdit } from '../editor/Canvas';

function target(): { id: string; r0: number; c0: number; r1: number; c1: number } | null {
  const st = getState();
  if (st.cellSel) {
    const c = st.cellSel;
    return { id: c.id, r0: Math.min(c.r0, c.r1), c0: Math.min(c.c0, c.c1), r1: Math.max(c.r0, c.r1), c1: Math.max(c.c0, c.c1) };
  }
  if (st.editing && st.editing.split(':').length === 3) {
    const [id, r, c] = st.editing.split(':');
    return { id, r0: +r, c0: +c, r1: +r, c1: +c };
  }
  const id = st.sel[0];
  return id ? { id, r0: 0, c0: 0, r1: 0, c1: 0 } : null;
}

function edit(fn: (t: Draft<TableEl>, sel: NonNullable<ReturnType<typeof target>>) => void) {
  const sel = target();
  if (!sel) return;
  if (getState().editing) endEdit();
  updateEls([sel.id], (e) => {
    if (e.type === 'table') fn(e, sel);
  });
}

const emptyCell = (): TableCell => ({ html: '' });

export function insertRow(below: boolean) {
  edit((t, s) => {
    const at = below ? s.r1 + 1 : s.r0;
    const cols = t.colW.length;
    t.rows.splice(at, 0, Array.from({ length: cols }, emptyCell));
    t.rowH.splice(at, 0, t.rowH[Math.min(t.rowH.length - 1, s.r0)] ?? 30);
    t.h = t.rowH.reduce((a, b) => a + b, 0);
  });
}

export function insertCol(right: boolean) {
  edit((t, s) => {
    const at = right ? s.c1 + 1 : s.c0;
    const w = t.colW[Math.min(t.colW.length - 1, s.c0)] ?? 100;
    t.rows.forEach((row) => row.splice(at, 0, emptyCell()));
    t.colW.splice(at, 0, w);
    // 전체 너비 유지
    const total = t.colW.reduce((a, b) => a + b, 0);
    const k = t.w / total;
    t.colW = t.colW.map((v) => v * k);
  });
}

export function deleteRows() {
  edit((t, s) => {
    if (s.r1 - s.r0 + 1 >= t.rows.length) return;
    t.rows.splice(s.r0, s.r1 - s.r0 + 1);
    t.rowH.splice(s.r0, s.r1 - s.r0 + 1);
    t.h = t.rowH.reduce((a, b) => a + b, 0);
  });
  setState({ cellSel: null });
}

export function deleteCols() {
  edit((t, s) => {
    if (s.c1 - s.c0 + 1 >= t.colW.length) return;
    t.rows.forEach((row) => row.splice(s.c0, s.c1 - s.c0 + 1));
    t.colW.splice(s.c0, s.c1 - s.c0 + 1);
    t.w = t.colW.reduce((a, b) => a + b, 0);
  });
  setState({ cellSel: null });
}

export function mergeCells() {
  edit((t, s) => {
    if (s.r0 === s.r1 && s.c0 === s.c1) return;
    const first = t.rows[s.r0][s.c0];
    const htmls: string[] = [];
    for (let r = s.r0; r <= s.r1; r++)
      for (let c = s.c0; c <= s.c1; c++) {
        const cell = t.rows[r][c];
        if (cell.html && !(r === s.r0 && c === s.c0)) htmls.push(cell.html);
        if (!(r === s.r0 && c === s.c0)) {
          cell.merged = true;
          cell.html = '';
        }
      }
    first.colspan = s.c1 - s.c0 + 1;
    first.rowspan = s.r1 - s.r0 + 1;
    if (htmls.length) first.html = [first.html, ...htmls].filter(Boolean).join('<br>');
  });
  setState({ cellSel: null });
}

export function splitCells() {
  edit((t, s) => {
    for (let r = s.r0; r <= s.r1; r++)
      for (let c = s.c0; c <= s.c1; c++) {
        const cell = t.rows[r][c];
        const cs = cell.colspan ?? 1, rs = cell.rowspan ?? 1;
        if (cs > 1 || rs > 1) {
          for (let rr = r; rr < r + rs; rr++) for (let cc = c; cc < c + cs; cc++) if (t.rows[rr]?.[cc]) t.rows[rr][cc].merged = false;
          delete cell.colspan;
          delete cell.rowspan;
        }
      }
  });
}

export function distribute(axis: 'rows' | 'cols') {
  edit((t) => {
    if (axis === 'cols') {
      const w = t.w / t.colW.length;
      t.colW = t.colW.map(() => w);
    } else {
      const h = t.rowH.reduce((a, b) => a + b, 0) / t.rowH.length;
      t.rowH = t.rowH.map(() => h);
    }
  });
}

export function cellFill(color: string) {
  edit((t, s) => {
    const whole = !getState().cellSel && !getState().editing;
    for (let r = whole ? 0 : s.r0; r <= (whole ? t.rows.length - 1 : s.r1); r++)
      for (let c = whole ? 0 : s.c0; c <= (whole ? t.colW.length - 1 : s.c1); c++) {
        const cell = t.rows[r][c];
        if (color === 'none') cell.fill = 'transparent';
        else if (color === 'auto') delete cell.fill;
        else cell.fill = color;
      }
  });
}

export function selectTablePart(part: 'table' | 'row' | 'col') {
  const s = target();
  if (!s) return;
  const st = getState();
  const t = st.pres.slides[st.cur].elements.find((e) => e.id === s.id) as TableEl | undefined;
  if (!t) return;
  if (getState().editing) endEdit();
  if (part === 'table') setState({ cellSel: { id: s.id, r0: 0, c0: 0, r1: t.rows.length - 1, c1: t.colW.length - 1 }, sel: [s.id] });
  if (part === 'row') setState({ cellSel: { id: s.id, r0: s.r0, c0: 0, r1: s.r1, c1: t.colW.length - 1 }, sel: [s.id] });
  if (part === 'col') setState({ cellSel: { id: s.id, r0: 0, c0: s.c0, r1: t.rows.length - 1, c1: s.c1 }, sel: [s.id] });
}
