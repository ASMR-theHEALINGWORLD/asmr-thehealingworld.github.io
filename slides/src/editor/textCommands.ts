/**
 * 글자 서식 명령.
 * - 텍스트 편집 중이면: 선택한 글자에만 (contentEditable + execCommand)
 * - 도형만 선택한 상태면: 도형 안의 모든 글자에 (숨은 편집 영역에서 같은 명령 실행)
 */
import type { Draft } from 'immer';
import type { ShapeEl, SlideElement, TableEl, TextBody } from '../model/types';
import { commit, curSlide, findEl, getState, setState, updateEls } from '../model/store';
import { nextFontSize, pushRecentFont } from '../model/fonts';

let activeEditor: HTMLElement | null = null;
export const setActiveEditor = (el: HTMLElement | null) => {
  activeEditor = el;
  if (!el) savedRange = null;
};
export const getActiveEditor = () => activeEditor;

export function isEditingText() {
  return !!getState().editing && !!activeEditor && document.contains(activeEditor);
}

/** 편집 영역에서 마지막으로 선택한 범위 (리본의 입력칸을 눌러도 기억) */
let savedRange: Range | null = null;
if (typeof document !== 'undefined') {
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (activeEditor && sel && sel.rangeCount && activeEditor.contains(sel.anchorNode)) savedRange = sel.getRangeAt(0).cloneRange();
  });
}

/** 편집 영역에 실제 선택이 있는지 (없으면 기억한 범위를 되살림) */
function hasRangeIn(el: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return false;
  if (sel.rangeCount && el.contains(sel.anchorNode)) return true;
  if (savedRange && el.contains(savedRange.startContainer)) {
    el.focus({ preventScroll: true });
    sel.removeAllRanges();
    sel.addRange(savedRange);
    return true;
  }
  return false;
}

function exec(cmd: string, value?: string) {
  document.execCommand('styleWithCSS', false, 'true');
  document.execCommand(cmd, false, value);
}

/** 선택 영역의 글자에 style 속성 적용 (execCommand 의 표식 트릭) */
function applySpanStyle(prop: 'fontFamily' | 'fontSize' | 'color' | 'backgroundColor' | 'letterSpacing', value: string) {
  const root = activeEditor;
  if (!root) return;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  if (sel.isCollapsed) {
    // 커서만 있으면 빈 span 을 넣고 그 안에 커서
    const span = document.createElement('span');
    (span.style as unknown as Record<string, string>)[prop] = value;
    span.appendChild(document.createTextNode('​'));
    const r = sel.getRangeAt(0);
    r.insertNode(span);
    const nr = document.createRange();
    nr.setStart(span.firstChild!, 1);
    nr.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nr);
    root.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const MARK = 'wpmark';
  document.execCommand('styleWithCSS', false, 'false');
  document.execCommand('fontName', false, MARK);
  const fonts = root.querySelectorAll(`font[face="${MARK}"]`);
  fonts.forEach((f) => {
    const span = document.createElement('span');
    (span.style as unknown as Record<string, string>)[prop] = value;
    // 안쪽에 같은 속성이 있으면 지움 (바깥 값이 이기도록)
    f.querySelectorAll('span,font').forEach((inner) => {
      const st = (inner as HTMLElement).style as unknown as Record<string, string>;
      if (st && st[prop]) st[prop] = '';
      if (prop === 'fontFamily' && inner.tagName === 'FONT') inner.removeAttribute('face');
      if (prop === 'color' && inner.tagName === 'FONT') inner.removeAttribute('color');
    });
    while (f.firstChild) span.appendChild(f.firstChild);
    f.replaceWith(span);
  });
  // 혹시 span 으로 들어간 경우
  root.querySelectorAll('span').forEach((s) => {
    if (s.style.fontFamily.replace(/["']/g, '') === MARK) {
      s.style.fontFamily = '';
      (s.style as unknown as Record<string, string>)[prop] = value;
    }
  });
  cleanupEmptySpans(root);
  root.dispatchEvent(new Event('input', { bubbles: true }));
}

function cleanupEmptySpans(root: HTMLElement) {
  root.querySelectorAll('span').forEach((s) => {
    if (!s.getAttribute('style')) {
      s.replaceWith(...Array.from(s.childNodes));
    }
  });
}

/* ------------------------------------------------------------ 숨은 편집 영역 */

let hidden: HTMLDivElement | null = null;
function hiddenEditor(): HTMLDivElement {
  if (!hidden) {
    hidden = document.createElement('div');
    hidden.contentEditable = 'true';
    hidden.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;opacity:0;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(hidden);
  }
  return hidden;
}

/** 요소 전체 글자에 명령 실행 */
function execOnHtml(html: string, base: Partial<TextBody>, fn: (root: HTMLDivElement) => void): string {
  const h = hiddenEditor();
  h.innerHTML = html || '';
  h.style.fontWeight = base.bold ? '700' : '400';
  h.style.fontStyle = base.italic ? 'italic' : 'normal';
  const prevActive = document.activeElement as HTMLElement | null;
  h.focus();
  const r = document.createRange();
  r.selectNodeContents(h);
  const sel = window.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(r);
  const prev = activeEditor;
  activeEditor = h;
  fn(h);
  activeEditor = prev;
  const out = h.innerHTML;
  sel.removeAllRanges();
  prevActive?.focus?.({ preventScroll: true });
  return out;
}

/* ------------------------------------------------------------ 대상 */

type TextTarget = { el: ShapeEl } | { table: TableEl; cells: [number, number][] };

function targets(): TextTarget[] {
  const st = getState();
  const slide = curSlide();
  const out: TextTarget[] = [];
  const walk = (e: SlideElement) => {
    if (e.type === 'shape') out.push({ el: e });
    else if (e.type === 'group') e.children.forEach(walk);
    else if (e.type === 'table') {
      const cs = st.cellSel && st.cellSel.id === e.id ? st.cellSel : null;
      const cells: [number, number][] = [];
      e.rows.forEach((row, r) =>
        row.forEach((_, c) => {
          if (!cs || (r >= Math.min(cs.r0, cs.r1) && r <= Math.max(cs.r0, cs.r1) && c >= Math.min(cs.c0, cs.c1) && c <= Math.max(cs.c0, cs.c1)))
            cells.push([r, c]);
        }),
      );
      out.push({ table: e, cells });
    }
  };
  st.sel.forEach((id) => {
    const e = findEl(slide.elements, id);
    if (e) walk(e);
  });
  return out;
}

/** 요소 전체 대상으로 HTML 변환 */
function transformAll(fn: (html: string, base: Partial<TextBody>) => string, bodyPatch?: (t: Draft<TextBody>) => void) {
  const st = getState();
  const slideIdx = st.cur;
  const ts = targets();
  if (!ts.length) return;
  commit((d) => {
    const slide = d.slides[slideIdx];
    for (const t of ts) {
      if ('el' in t) {
        const e = findEl(slide.elements as SlideElement[], t.el.id) as Draft<ShapeEl> | null;
        if (!e) continue;
        e.text.html = fn(e.text.html, e.text);
        bodyPatch?.(e.text);
      } else {
        const e = findEl(slide.elements as SlideElement[], t.table.id) as Draft<TableEl> | null;
        if (!e) continue;
        for (const [r, c] of t.cells) {
          const cell = e.rows[r][c];
          cell.html = fn(cell.html, { bold: cell.bold });
        }
      }
    }
  });
}

/* ------------------------------------------------------------ 공개 명령 */

export type ToggleCmd = 'bold' | 'italic' | 'underline' | 'strikeThrough' | 'superscript' | 'subscript';

export function toggleStyle(cmd: ToggleCmd) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    exec(cmd);
    activeEditor!.dispatchEvent(new Event('input', { bubbles: true }));
    bump();
    return;
  }
  if (cmd === 'bold' || cmd === 'italic') {
    // 요소 전체: 인라인 지정을 지우고 기본 서식을 켜고/끔
    const ts = targets();
    const allOn = ts.every((t) =>
      'el' in t ? !!t.el.text[cmd] : t.cells.every(([r, c]) => (cmd === 'bold' ? t.table.rows[r][c].bold : false)),
    );
    transformAll(
      (html) => stripInline(html, cmd === 'bold' ? ['font-weight'] : ['font-style'], cmd === 'bold' ? ['B', 'STRONG'] : ['I', 'EM']),
      (t) => {
        t[cmd] = !allOn;
      },
    );
    if (cmd === 'bold') {
      const st = getState();
      const tables = ts.filter((t): t is { table: TableEl; cells: [number, number][] } => 'table' in t);
      if (tables.length)
        commit((d) => {
          for (const t of tables) {
            const e = findEl(d.slides[st.cur].elements as SlideElement[], t.table.id) as Draft<TableEl> | null;
            if (e) for (const [r, c] of t.cells) e.rows[r][c].bold = !allOn;
          }
        });
    }
    return;
  }
  transformAll((html, base) =>
    execOnHtml(html, base, () => {
      exec(cmd);
    }),
  );
}

/** 인라인 서식(태그/스타일) 제거 */
function stripInline(html: string, props: string[], tags: string[]): string {
  const d = document.createElement('div');
  d.innerHTML = html;
  d.querySelectorAll('*').forEach((n) => {
    const el = n as HTMLElement;
    props.forEach((p) => el.style?.removeProperty(p));
    if (el.getAttribute('style') === '') el.removeAttribute('style');
  });
  tags.forEach((t) =>
    d.querySelectorAll(t).forEach((n) => {
      n.replaceWith(...Array.from(n.childNodes));
    }),
  );
  d.querySelectorAll('span').forEach((s) => {
    if (!s.getAttribute('style')) s.replaceWith(...Array.from(s.childNodes));
  });
  return d.innerHTML;
}

export function setFontFamily(name: string) {
  pushRecentFont(name);
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    applySpanStyle('fontFamily', `"${name}"`);
    bump();
    return;
  }
  transformAll(
    (html) => stripInline(html, ['font-family'], []).replace(/ face="[^"]*"/g, ''),
    (t) => {
      t.fontFamily = name;
    },
  );
  setTableProp((t) => {
    if (!getState().cellSel) t.fontFamily = name;
  });
}

export function setFontSize(size: number) {
  if (!(size > 0)) return;
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    applySpanStyle('fontSize', `${size}px`);
    bump();
    return;
  }
  transformAll(
    (html) => stripInline(html, ['font-size'], []),
    (t) => {
      t.fontSize = size;
      if (t.autofit === 'shrink') t.autofit = 'shrink';
    },
  );
  setTableProp((t) => {
    if (!getState().cellSel) t.fontSize = size;
  });
}

function setTableProp(fn: (t: Draft<TableEl>) => void) {
  const st = getState();
  const slide = curSlide();
  const tables = st.sel.map((id) => findEl(slide.elements, id)).filter((e) => e?.type === 'table').map((e) => e!.id);
  if (tables.length) updateEls(tables, (e) => e.type === 'table' && fn(e));
}

/** 현재 선택 위치의 글자 크기 */
export function currentFontSize(): number {
  if (isEditingText()) {
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const el = node ? (node.nodeType === 1 ? (node as HTMLElement) : node.parentElement) : null;
    if (el && activeEditor!.contains(el)) return Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
  }
  const t = targets()[0];
  if (t && 'el' in t) return t.el.text.fontSize;
  if (t && 'table' in t) return t.table.fontSize;
  return 18;
}

export function growFont(dir: 1 | -1) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    const cur = currentFontSize();
    applySpanStyle('fontSize', `${nextFontSize(cur, dir)}px`);
    bump();
    return;
  }
  // 요소 전체: 기본 크기와 인라인 크기를 모두 한 단계씩
  transformAll(
    (html) => html.replace(/font-size:\s*([\d.]+)px/g, (_, v) => `font-size: ${nextFontSize(parseFloat(v), dir)}px`),
    (t) => {
      t.fontSize = nextFontSize(t.fontSize, dir);
    },
  );
  setTableProp((t) => {
    t.fontSize = nextFontSize(t.fontSize, dir);
  });
}

export function setTextColor(color: string) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    applySpanStyle('color', color);
    bump();
    return;
  }
  transformAll(
    (html) => stripInline(html, ['color'], []).replace(/ color="[^"]*"/g, ''),
    (t) => {
      t.color = color;
    },
  );
  const st = getState();
  if (st.cellSel) {
    commit((d) => {
      const t = findEl(d.slides[st.cur].elements as SlideElement[], st.cellSel!.id) as Draft<TableEl> | null;
      if (!t) return;
      forCells(t, st.cellSel!, (c) => {
        c.color = color;
      });
    });
  }
}

export function setHighlight(color: string) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    applySpanStyle('backgroundColor', color === 'none' ? 'transparent' : color);
    bump();
    return;
  }
  transformAll((html, base) =>
    execOnHtml(html, base, () => {
      applySpanStyle('backgroundColor', color === 'none' ? 'transparent' : color);
    }),
  );
}

export function setLetterSpacing(pt: number) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    applySpanStyle('letterSpacing', `${pt}px`);
    return;
  }
  transformAll((h) => stripInline(h, ['letter-spacing'], []), (t) => {
    t.letterSpacing = pt;
  });
}

export function forCells(t: Draft<TableEl>, cs: { r0: number; c0: number; r1: number; c1: number }, fn: (c: Draft<TableEl['rows'][0][0]>, r: number, col: number) => void) {
  for (let r = Math.min(cs.r0, cs.r1); r <= Math.max(cs.r0, cs.r1); r++)
    for (let c = Math.min(cs.c0, cs.c1); c <= Math.max(cs.c0, cs.c1); c++) {
      const cell = t.rows[r]?.[c];
      if (cell) fn(cell, r, c);
    }
}

export function setAlign(align: TextBody['align']) {
  const cmd = { left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull' }[align];
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    exec(cmd);
    activeEditor!.dispatchEvent(new Event('input', { bubbles: true }));
    bump();
    return;
  }
  transformAll(
    (html) => stripInline(html, ['text-align'], []),
    (t) => {
      t.align = align;
    },
  );
  const st = getState();
  const slide = curSlide();
  const tables = st.sel.map((id) => findEl(slide.elements, id)).filter((e) => e?.type === 'table') as TableEl[];
  if (tables.length) {
    commit((d) => {
      for (const tb of tables) {
        const t = findEl(d.slides[st.cur].elements as SlideElement[], tb.id) as Draft<TableEl>;
        const cs = st.cellSel?.id === tb.id ? st.cellSel : { r0: 0, c0: 0, r1: t.rows.length - 1, c1: t.colW.length - 1 };
        forCells(t, cs, (c) => {
          c.align = align;
        });
      }
    });
  }
}

export function setVAlign(v: TextBody['vAlign']) {
  const st = getState();
  updateEls(st.sel, (e) => {
    if (e.type === 'shape') e.text.vAlign = v;
    if (e.type === 'table') {
      const cs = st.cellSel?.id === e.id ? st.cellSel : { r0: 0, c0: 0, r1: e.rows.length - 1, c1: e.colW.length - 1 };
      forCells(e, cs, (c) => {
        c.vAlign = v;
      });
    }
  });
}

export function setBodyProp(fn: (t: Draft<TextBody>) => void) {
  const st = getState();
  const ids = st.sel.length ? st.sel : st.editing ? [st.editing] : [];
  updateEls(ids, (e) => {
    if (e.type === 'shape') fn(e.text);
    if (e.type === 'group')
      e.children.forEach((c) => {
        if (c.type === 'shape') fn(c.text);
      });
  });
}

export function toggleList(kind: 'ul' | 'ol', style?: string) {
  const cmd = kind === 'ul' ? 'insertUnorderedList' : 'insertOrderedList';
  const applyStyle = (root: HTMLElement) => {
    if (!style) return;
    root.querySelectorAll(kind).forEach((l) => {
      (l as HTMLElement).style.listStyleType = style;
    });
  };
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    exec(cmd);
    applyStyle(activeEditor!);
    activeEditor!.dispatchEvent(new Event('input', { bubbles: true }));
    bump();
    return;
  }
  transformAll((html, base) =>
    execOnHtml(html || '<div><br></div>', base, (root) => {
      const has = root.querySelector(kind);
      if (style && has) {
        applyStyle(root);
        return;
      }
      exec(cmd);
      applyStyle(root);
    }),
  );
}

export function indent(dir: 1 | -1) {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    exec(dir > 0 ? 'indent' : 'outdent');
    activeEditor!.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  transformAll((html, base) => execOnHtml(html, base, () => exec(dir > 0 ? 'indent' : 'outdent')));
}

export function clearFormatting() {
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    exec('removeFormat');
    activeEditor!.dispatchEvent(new Event('input', { bubbles: true }));
    bump();
    return;
  }
  transformAll(
    (html) => stripInline(html, ['font-family', 'font-size', 'color', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'letter-spacing'], ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'FONT', 'SUP', 'SUB']),
    (t) => {
      t.bold = false;
      t.italic = false;
    },
  );
}

/** 대/소문자 바꾸기 (Shift+F3) */
export function changeCase(mode: 'upper' | 'lower' | 'title' | 'sentence' | 'toggle' | 'cycle') {
  const conv = (s: string, m: string) => {
    if (m === 'upper') return s.toUpperCase();
    if (m === 'lower') return s.toLowerCase();
    if (m === 'title') return s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    if (m === 'sentence') return s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
    return s.replace(/\p{L}/gu, (ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()));
  };
  const pick = (text: string) => {
    if (mode !== 'cycle') return mode;
    if (text === text.toUpperCase()) return 'lower';
    if (text === text.toLowerCase()) return 'title';
    return 'upper';
  };
  const walkText = (root: Node, m: string) => {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    while ((n = w.nextNode())) n.nodeValue = conv(n.nodeValue ?? '', m);
  };
  if (isEditingText() && hasRangeIn(activeEditor!)) {
    const sel = window.getSelection()!;
    const text = sel.toString();
    if (!text) return;
    document.execCommand('insertText', false, conv(text, pick(text)));
    return;
  }
  transformAll((html) => {
    const d = document.createElement('div');
    d.innerHTML = html;
    walkText(d, pick(d.textContent ?? ''));
    return d.innerHTML;
  });
}

export function insertLink(url: string, text?: string) {
  if (isEditingText()) {
    const sel = window.getSelection();
    if (sel && sel.isCollapsed) {
      document.execCommand('insertHTML', false, `<a href="${escapeAttr(url)}">${escapeHtml(text || url)}</a>`);
    } else {
      document.execCommand('createLink', false, url);
    }
    activeEditor?.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  updateEls(getState().sel, (e) => {
    e.link = url || undefined;
  });
}

export function insertTextAtCursor(text: string) {
  if (isEditingText()) {
    document.execCommand('insertText', false, text);
    return true;
  }
  return false;
}

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escapeAttr = (s: string) => escapeHtml(s).replace(/"/g, '&quot;');

function bump() {
  setState((s) => ({ selTick: s.selTick + 1 }));
}

/** 붙여 넣은 HTML 정리 (워드·웹페이지에서 온 군더더기 제거) */
export function sanitizeHtml(html: string): string {
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<!--[\s\S]*?-->/g, '');
  d.querySelectorAll('script,style,meta,link,title,iframe,object,embed,svg,img,video,audio,canvas,input,button,select,textarea,form').forEach((n) => n.remove());
  const allowed = new Set(['DIV', 'P', 'SPAN', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUP', 'SUB', 'BR', 'UL', 'OL', 'LI', 'A', 'FONT']);
  const keepStyle = ['font-weight', 'font-style', 'text-decoration', 'color', 'font-family', 'font-size', 'text-align', 'background-color'];
  const walk = (n: Element) => {
    Array.from(n.children).forEach((c) => {
      walk(c);
      const el = c as HTMLElement;
      if (!allowed.has(el.tagName)) {
        if (/^(H\d|TABLE|TR|TD|TH|BLOCKQUOTE|PRE|SECTION|ARTICLE)$/.test(el.tagName)) {
          const div = document.createElement('div');
          while (el.firstChild) div.appendChild(el.firstChild);
          el.replaceWith(div);
        } else el.replaceWith(...Array.from(el.childNodes));
        return;
      }
      const st = el.style;
      const kept: string[] = [];
      keepStyle.forEach((p) => {
        let v = st.getPropertyValue(p);
        if (!v) return;
        if (p === 'font-size' && v.endsWith('pt')) v = `${parseFloat(v)}px`;
        if (p === 'font-size' && !v.endsWith('px')) return;
        kept.push(`${p}: ${v}`);
      });
      Array.from(el.attributes).forEach((a) => {
        if (a.name === 'href' && el.tagName === 'A' && /^(https?:|mailto:|#)/.test(a.value)) return;
        if (el.tagName === 'FONT' && (a.name === 'color' || a.name === 'face')) return;
        el.removeAttribute(a.name);
      });
      if (kept.length) el.setAttribute('style', kept.join('; '));
    });
  };
  walk(d);
  return d.innerHTML.replace(/[\n\r\t]+/g, ' ');
}

/** 셀 또는 도형의 HTML 을 업데이트 (편집 중 입력) */
export function writeEditingHtml(key: string, html: string) {
  const st = getState();
  const parts = key.split(':');
  const id = parts[0];
  const idx = st.cur;
  commit(
    (d) => {
      const el = findEl(d.slides[idx].elements as SlideElement[], id) as Draft<SlideElement> | null;
      if (!el) return;
      if (el.type === 'shape') el.text.html = html;
      else if (el.type === 'table' && parts.length === 3) {
        const cell = el.rows[+parts[1]]?.[+parts[2]];
        if (cell) cell.html = html;
      }
    },
    { merge: 'text:' + key },
  );
}
