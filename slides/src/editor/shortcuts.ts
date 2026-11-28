/**
 * PowerPoint 와 같은 단축키.
 * (슬라이드 쇼 안의 단축키는 show/SlideShow.tsx)
 */
import { flushSync } from 'react-dom';
import { curSlide, findEl, getState, goSlide, redo, select, setState, undo, toast } from '../model/store';
import {
  addSlide,
  alignSel,
  copyFormat,
  copySelection,
  copySlides,
  cutSelection,
  deleteSelection,
  deleteSlides,
  duplicateSelection,
  duplicateSlides,
  groupSel,
  insertImageFiles,
  moveSlides,
  nudge,
  parseClipText,
  pasteClip,
  pasteFormat,
  reorder,
  resizeSel,
  rotateSel,
  selectAll,
  ungroupSel,
  addElements,
} from '../model/actions';
import { newTextBox } from '../model/defaults';
import {
  changeCase,
  clearFormatting,
  growFont,
  indent,
  isEditingText,
  sanitizeHtml,
  setAlign,
  toggleStyle,
  escapeHtml,
} from './textCommands';
import { endEdit, startEdit } from './Canvas';
import { newDocument, pickAndOpen, printSlides, save } from '../io/files';

export type Area = 'canvas' | 'slides' | 'notes' | 'other';
let area: Area = 'canvas';
export const setArea = (a: Area) => {
  area = a;
};
export const getArea = () => area;

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function startShow(fromCurrent: boolean, presenter = false) {
  const st = getState();
  if (st.editing) endEdit();
  setState({ show: { start: fromCurrent ? st.cur : 0, presenter } });
}

function inFormField(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}

export function handleKeyDown(e: KeyboardEvent) {
  const st = getState();
  if (st.show) return; // 쇼 화면이 처리
  const mod = isMac ? e.metaKey : e.ctrlKey;
  const k = e.key;
  const lower = k.length === 1 ? k.toLowerCase() : k;
  const editing = isEditingText();
  const field = inFormField(e.target);

  // 대화 상자가 열려 있으면 Esc 만
  if (st.dialog && st.dialog.kind !== 'busy') {
    if (k === 'Escape') setState({ dialog: null });
    return;
  }

  /* ---------------- 어디서나 */
  if (k === 'F5' && !mod) {
    e.preventDefault();
    if (e.altKey) startShow(true, true);
    else startShow(e.shiftKey);
    return;
  }
  if (mod && !e.shiftKey && lower === 's') {
    e.preventDefault();
    save();
    return;
  }
  if (k === 'F12' || (mod && e.shiftKey && lower === 's')) {
    e.preventDefault();
    setState({ dialog: { kind: 'saveAs' } });
    return;
  }
  if (mod && !e.shiftKey && lower === 'o') {
    e.preventDefault();
    pickAndOpen();
    return;
  }
  if (mod && !e.shiftKey && lower === 'n') {
    e.preventDefault();
    newDocument(getState().pres.theme.id);
    return;
  }
  if (mod && !e.shiftKey && lower === 'p' && !editing) {
    e.preventDefault();
    setState({ dialog: { kind: 'print' } });
    return;
  }
  if (k === 'F1') {
    e.preventDefault();
    setState({ dialog: { kind: 'shortcuts' } });
    return;
  }
  if (mod && k === 'F1') {
    e.preventDefault();
    window.dispatchEvent(new Event('ws-toggle-ribbon'));
    return;
  }
  if (mod && !e.shiftKey && (lower === 'f' || lower === 'h') && !field) {
    e.preventDefault();
    setState({ dialog: { kind: 'find', data: lower === 'h' ? 'replace' : 'find' } });
    return;
  }
  if (e.altKey && k === 'F10') {
    e.preventDefault();
    setState({ pane: st.pane === 'selection' ? null : 'selection' });
    return;
  }
  if (e.altKey && k === 'F9') {
    e.preventDefault();
    setState({ guides: !st.guides });
    return;
  }
  if (e.shiftKey && k === 'F9') {
    e.preventDefault();
    setState({ grid: !st.grid });
    return;
  }
  // Alt+글자 → 리본 탭
  if (e.altKey && !mod && !e.shiftKey && k.length === 1) {
    const tabs: Record<string, string> = { f: 'file', h: 'home', n: 'insert', p: 'draw', g: 'design', k: 'transitions', a: 'animations', s: 'slideshow', r: 'review', w: 'view' };
    const code = e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : lower;
    if (tabs[code]) {
      e.preventDefault();
      setState({ tab: tabs[code] });
      return;
    }
  }

  if (field) return;

  /* ---------------- 텍스트 편집 중 */
  if (editing) {
    if (k === 'Escape') {
      e.preventDefault();
      const id = st.editing!.split(':')[0];
      endEdit();
      select([id]);
      return;
    }
    if (k === 'F2') {
      e.preventDefault();
      const id = st.editing!.split(':')[0];
      endEdit();
      select([id]);
      return;
    }
    if (k === 'Tab' && st.editing!.includes(':')) {
      // 표: 다음/이전 셀
      e.preventDefault();
      const [id, r, c] = st.editing!.split(':');
      const t = findEl(curSlide().elements, id);
      if (t?.type !== 'table') return;
      const cols = t.colW.length;
      let n = +r * cols + +c + (e.shiftKey ? -1 : 1);
      n = Math.max(0, Math.min(t.rows.length * cols - 1, n));
      endEdit();
      startEdit(`${id}:${Math.floor(n / cols)}:${n % cols}`, { selectAll: true });
      return;
    }
    if (k === 'Tab') {
      // 목록 수준 올리기/내리기
      e.preventDefault();
      indent(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.altKey && e.shiftKey && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      e.preventDefault();
      indent(k === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (mod) {
      if (handleTextMod(e, lower)) return;
      if (lower === 'z' || lower === 'y') return; // 브라우저 기본 실행 취소
      if (lower === 'a') return; // 글자 전체 선택
    }
    if (e.shiftKey && k === 'F3') {
      e.preventDefault();
      changeCase('cycle');
      return;
    }
    return;
  }

  /* ---------------- 편집 중 아님 */
  if (mod && (lower === 'z' || (lower === 'y' && !e.shiftKey) || (isMac && e.shiftKey && lower === 'z'))) {
    e.preventDefault();
    if (lower === 'y' || (isMac && e.shiftKey)) redo();
    else undo();
    return;
  }

  if (mod && !e.shiftKey && lower === 'm') {
    e.preventDefault();
    addSlide();
    return;
  }

  // 슬라이드 패널에 초점
  if (area === 'slides') {
    if (handleSlidesArea(e, mod, lower)) return;
  }

  if (mod && !e.shiftKey && lower === 'a') {
    e.preventDefault();
    if (area === 'slides') setState({ selSlides: st.pres.slides.map((s) => s.id) });
    else selectAll();
    return;
  }
  if (mod && !e.shiftKey && lower === 'd') {
    e.preventDefault();
    if (st.sel.length) duplicateSelection();
    else duplicateSlides();
    return;
  }
  if (mod && !e.shiftKey && lower === 'g') {
    e.preventDefault();
    groupSel();
    return;
  }
  if (mod && e.shiftKey && lower === 'g') {
    e.preventDefault();
    ungroupSel();
    return;
  }
  if (mod && e.shiftKey && lower === 'c') {
    e.preventDefault();
    copyFormat();
    return;
  }
  if (mod && e.shiftKey && lower === 'v') {
    e.preventDefault();
    pasteFormat();
    return;
  }
  if (mod && !e.shiftKey && lower === 'k' && st.sel.length) {
    e.preventDefault();
    setState({ dialog: { kind: 'link' } });
    return;
  }
  if (mod && e.shiftKey && (k === '}' || k === ']' || e.code === 'BracketRight')) {
    e.preventDefault();
    reorder('front');
    return;
  }
  if (mod && e.shiftKey && (k === '{' || k === '[' || e.code === 'BracketLeft')) {
    e.preventDefault();
    reorder('back');
    return;
  }

  if (st.sel.length) {
    if (mod && handleTextMod(e, lower)) return;
    if (k === 'Delete' || k === 'Backspace') {
      e.preventDefault();
      deleteSelection();
      return;
    }
    if (k === 'Escape') {
      e.preventDefault();
      // 그룹 안 요소 선택 중이면 그룹으로
      const s = curSlide();
      const top = s.elements.find((t) => t.type === 'group' && st.sel.some((id) => id !== t.id && findEl(t.children, id)));
      select(top ? [top.id] : []);
      return;
    }
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      const dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0;
      const dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
      if (e.altKey && dx) {
        rotateSel(dx * 15);
        return;
      }
      if (e.shiftKey) {
        const step = mod ? 1 : 6;
        resizeSel(dx * step, -dy * step);
        return;
      }
      const step = mod ? 1 : 6;
      nudge(dx * step, dy * step);
      return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      const els = curSlide().elements;
      if (!els.length) return;
      const i = els.findIndex((x) => x.id === st.sel[st.sel.length - 1]);
      const n = (i + (e.shiftKey ? -1 : 1) + els.length) % els.length;
      select([els[n].id]);
      return;
    }
    if (k === 'Enter' || k === 'F2') {
      const el = findEl(curSlide().elements, st.sel[0]);
      if (st.sel.length === 1 && el && el.type === 'shape') {
        e.preventDefault();
        startEdit(el.id, { selectAll: k === 'Enter' && !!el.text.html });
        return;
      }
      if (el?.type === 'table') {
        e.preventDefault();
        startEdit(`${el.id}:0:0`, { selectAll: true });
        return;
      }
    }
    if (e.shiftKey && k === 'F3') {
      e.preventDefault();
      changeCase('cycle');
      return;
    }
    // 글자 입력 → 선택한 도형에 바로 쓰기
    if (!mod && !e.altKey && k.length === 1 && st.sel.length === 1) {
      const el = findEl(curSlide().elements, st.sel[0]);
      if (el && el.type === 'shape' && !el.locked) {
        startEdit(el.id, { sync: true, selectAll: !!el.text.html && !el.textbox && !el.placeholder });
        return; // 기본 동작으로 글자가 들어감
      }
    }
  } else {
    // 아무것도 선택 안 함
    if (k === 'PageDown' || ((k === 'ArrowDown' || k === 'ArrowRight') && area === 'canvas')) {
      e.preventDefault();
      goSlide(st.cur + 1);
      return;
    }
    if (k === 'PageUp' || ((k === 'ArrowUp' || k === 'ArrowLeft') && area === 'canvas')) {
      e.preventDefault();
      goSlide(st.cur - 1);
      return;
    }
    if (k === 'Home') {
      e.preventDefault();
      goSlide(0);
      return;
    }
    if (k === 'End') {
      e.preventDefault();
      goSlide(st.pres.slides.length - 1);
      return;
    }
    if (k === 'Tab') {
      e.preventDefault();
      const els = curSlide().elements;
      if (els.length) select([els[e.shiftKey ? els.length - 1 : 0].id]);
      return;
    }
    if (k === 'Escape') {
      setState({ tool: null, painter: null, cellSel: null });
      return;
    }
    if ((k === 'Delete' || k === 'Backspace') && area === 'slides') {
      e.preventDefault();
      deleteSlides();
      return;
    }
  }
  if (k === 'Escape') setState({ tool: null, painter: null });
}

/** 글자 서식 단축키 (편집 중 또는 도형 선택 시) */
function handleTextMod(e: KeyboardEvent, lower: string): boolean {
  const code = e.code;
  const run = (fn: () => void) => {
    e.preventDefault();
    fn();
    return true;
  };
  if (!e.shiftKey && lower === 'b') return run(() => toggleStyle('bold'));
  if (!e.shiftKey && lower === 'i') return run(() => toggleStyle('italic'));
  if (!e.shiftKey && lower === 'u') return run(() => toggleStyle('underline'));
  if (!e.shiftKey && lower === 'e') return run(() => setAlign('center'));
  if (!e.shiftKey && lower === 'l') return run(() => setAlign('left'));
  if (!e.shiftKey && lower === 'r') return run(() => setAlign('right'));
  if (!e.shiftKey && lower === 'j') return run(() => setAlign('justify'));
  if (!e.shiftKey && lower === 't') return run(() => setState({ pane: 'format' }));
  if (e.shiftKey && (e.key === '>' || code === 'Period')) return run(() => growFont(1));
  if (e.shiftKey && (e.key === '<' || code === 'Comma')) return run(() => growFont(-1));
  if (!e.shiftKey && code === 'BracketRight') return run(() => growFont(1));
  if (!e.shiftKey && code === 'BracketLeft') return run(() => growFont(-1));
  if (code === 'Equal' && e.shiftKey) return run(() => toggleStyle('superscript'));
  if (code === 'Equal' && !e.shiftKey) return run(() => toggleStyle('subscript'));
  if (code === 'Space' || e.key === ' ') return run(() => clearFormatting());
  if (e.shiftKey && lower === 'f') return run(() => focusRibbonField('font-family'));
  if (e.shiftKey && lower === 'p') return run(() => focusRibbonField('font-size'));
  if (!e.shiftKey && lower === 'k' && isEditingText()) return run(() => setState({ dialog: { kind: 'link' } }));
  if (e.shiftKey && code === 'Digit5') return run(() => toggleStyle('strikeThrough'));
  return false;
}

function focusRibbonField(id: string) {
  setState({ tab: 'home' });
  requestAnimationFrame(() => {
    const el = document.getElementById(id) as HTMLInputElement | null;
    el?.focus();
    el?.select();
  });
}

function handleSlidesArea(e: KeyboardEvent, mod: boolean, lower: string): boolean {
  const st = getState();
  const k = e.key;
  const run = (fn: () => void) => {
    e.preventDefault();
    fn();
    return true;
  };
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    const dir = k === 'ArrowDown' ? 1 : -1;
    if (mod) {
      const ids = st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id];
      const idxs = ids.map((id) => st.pres.slides.findIndex((s) => s.id === id)).sort((a, b) => a - b);
      let to = dir > 0 ? idxs[idxs.length - 1] + 2 : idxs[0] - 1;
      if (e.shiftKey) to = dir > 0 ? st.pres.slides.length : 0;
      return run(() => moveSlides(ids, Math.max(0, Math.min(st.pres.slides.length, to))));
    }
    if (e.shiftKey) {
      const n = Math.max(0, Math.min(st.pres.slides.length - 1, st.cur + dir));
      const id = st.pres.slides[n].id;
      return run(() => setState({ cur: n, sel: [], selSlides: [...new Set([...st.selSlides, id])] }));
    }
    return run(() => goSlide(st.cur + dir));
  }
  if (k === 'Home') return run(() => goSlide(0));
  if (k === 'End') return run(() => goSlide(st.pres.slides.length - 1));
  if (k === 'Enter') return run(() => addSlide());
  if (k === 'Delete' || k === 'Backspace') return run(() => deleteSlides());
  if (mod && lower === 'd') return run(() => duplicateSlides());
  return false;
}

/* ------------------------------------------------------------ 복사/붙여넣기 이벤트 */

export function handleCopy(e: ClipboardEvent) {
  if (getState().show || inFormField(e.target) || isEditingText()) return;
  const st = getState();
  if (area === 'slides' && !st.sel.length) {
    copySlides(st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id], e);
    return;
  }
  copySelection(e);
}

export function handleCut(e: ClipboardEvent) {
  if (getState().show || inFormField(e.target) || isEditingText()) return;
  const st = getState();
  if (area === 'slides' && !st.sel.length) {
    copySlides(st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id], e);
    deleteSlides();
    return;
  }
  cutSelection(e);
}

export function handlePaste(e: ClipboardEvent) {
  const st = getState();
  if (st.show || inFormField(e.target)) return;
  const dt = e.clipboardData;
  if (!dt) return;
  if (isEditingText()) {
    // 글자 편집 중: 서식 정리해서 붙여넣기
    const html = dt.getData('text/html');
    const text = dt.getData('text/plain');
    if (text.startsWith('WEBSLIDES-CLIP:')) {
      e.preventDefault();
      return;
    }
    e.preventDefault();
    if (html) document.execCommand('insertHTML', false, sanitizeHtml(html));
    else document.execCommand('insertText', false, text);
    return;
  }
  const files = Array.from(dt.files).filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/') || f.type.startsWith('audio/'));
  const text = dt.getData('text/plain');
  const ours = parseClipText(text);
  e.preventDefault();
  if (ours) {
    pasteClip(ours);
    return;
  }
  if (files.length) {
    insertImageFiles(files);
    return;
  }
  if (pasteClip()) return;
  const html = dt.getData('text/html');
  if (text || html) {
    // 일반 글자 → 새 텍스트 상자
    const theme = st.pres.theme;
    const body = html ? sanitizeHtml(html) : text.split(/\r?\n/).map((l) => `<div>${escapeHtml(l) || '<br>'}</div>`).join('');
    const tb = newTextBox(st.pres.width * 0.15, st.pres.height * 0.3, st.pres.width * 0.7, theme, body);
    tb.text.wrap = true;
    addElements([tb]);
    return;
  }
  toast('붙여 넣을 내용이 없어요');
}

export const _internal = { flushSync, alignSel, printSlides };
