import { useSyncExternalStore } from 'react';
import { produce, type Draft } from 'immer';
import type { Presentation, Slide, SlideElement, ShapeKind, GroupEl } from './types';
import { newPresentation } from './defaults';

export type ToolKind = ShapeKind | 'line' | 'arrowLine' | 'doubleArrowLine' | 'elbow' | 'curve' | 'textbox' | 'verticalTextbox';

export type ViewMode = 'normal' | 'sorter' | 'reading' | 'notesPage' | 'outline';
export type PaneKind = null | 'format' | 'animation' | 'selection' | 'fonts';

export interface EditorState {
  pres: Presentation;
  cur: number;
  sel: string[];
  selSlides: string[];
  /** 텍스트 편집 중인 요소 id (표 셀은 `id:r:c`) */
  editing: string | null;
  tool: ToolKind | null;
  /** 도형 그리기 잠금 모드 (여러 개 연속 그리기) */
  toolLock: boolean;
  zoom: number; // 1 = 100%
  fit: boolean;
  view: ViewMode;
  tab: string;
  pane: PaneKind;
  ruler: boolean;
  grid: boolean;
  guides: boolean;
  notes: boolean;
  snap: boolean;
  show: null | { start: number; presenter: boolean; rehearse?: boolean; reading?: boolean };
  dirty: boolean;
  fileName: string;
  /** 텍스트 편집 중 서식 상태 갱신용 카운터 */
  selTick: number;
  dialog: null | { kind: string; data?: unknown };
  painter: null | { style: unknown; sticky: boolean };
  /** 선택한 표 셀 범위 */
  cellSel: null | { id: string; r0: number; c0: number; r1: number; c1: number };
}

const listeners = new Set<() => void>();
let state: EditorState = {
  pres: newPresentation(),
  cur: 0,
  sel: [],
  selSlides: [],
  editing: null,
  tool: null,
  toolLock: false,
  zoom: 1,
  fit: true,
  view: 'normal',
  tab: 'home',
  pane: null,
  ruler: false,
  grid: false,
  guides: false,
  notes: true,
  snap: true,
  show: null,
  dirty: false,
  fileName: '프레젠테이션1',
  selTick: 0,
  dialog: null,
  painter: null,
  cellSel: null,
};

const past: Presentation[] = [];
const future: Presentation[] = [];
let txBase: Presentation | null = null;
let lastMergeKey = '';
let lastMergeTime = 0;

function emit() {
  listeners.forEach((l) => l());
}

export const getState = () => state;

export function setState(patch: Partial<EditorState> | ((s: EditorState) => Partial<EditorState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  emit();
}

export function useEditor<T>(sel: (s: EditorState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/* ------------------------------------------------------------ 문서 수정 */

/**
 * 문서를 수정하고 실행 취소 기록에 남겨요.
 * merge: 같은 키로 연속(1.2초 이내) 수정하면 하나의 실행 취소 단계로 합침 (타이핑 등)
 */
export function commit(fn: (d: Draft<Presentation>) => void, opts: { merge?: string } = {}) {
  const prev = state.pres;
  const next = produce(prev, (d) => {
    fn(d);
  });
  if (next === prev) return;
  const now = Date.now();
  if (!txBase) {
    const merging = opts.merge && opts.merge === lastMergeKey && now - lastMergeTime < 1200;
    if (!merging) {
      past.push(prev);
      if (past.length > 200) past.shift();
    }
    future.length = 0;
  }
  lastMergeKey = opts.merge ?? '';
  lastMergeTime = now;
  state = { ...state, pres: { ...next, modified: now }, dirty: true };
  emit();
}

/** 드래그처럼 여러 번 바뀌는 동작을 하나의 실행 취소 단계로 */
export function beginTx() {
  if (!txBase) txBase = state.pres;
}
export function endTx() {
  if (txBase && txBase !== state.pres) {
    past.push(txBase);
    if (past.length > 200) past.shift();
    future.length = 0;
  }
  txBase = null;
}
export function cancelTx() {
  if (txBase) {
    state = { ...state, pres: txBase };
    txBase = null;
    emit();
  }
}

function fixSel(s: EditorState): Partial<EditorState> {
  const cur = Math.min(s.cur, s.pres.slides.length - 1);
  const slide = s.pres.slides[cur];
  const ids = new Set(slide ? allIds(slide.elements) : []);
  return { cur: Math.max(0, cur), sel: s.sel.filter((id) => ids.has(id)), editing: null };
}

export function undo() {
  if (state.editing) return; // 편집 중에는 브라우저 기본 실행 취소
  const prev = past.pop();
  if (!prev) return;
  future.push(state.pres);
  state = { ...state, pres: prev, dirty: true };
  state = { ...state, ...fixSel(state) };
  lastMergeKey = '';
  emit();
}

export function redo() {
  if (state.editing) return;
  const next = future.pop();
  if (!next) return;
  past.push(state.pres);
  state = { ...state, pres: next, dirty: true };
  state = { ...state, ...fixSel(state) };
  lastMergeKey = '';
  emit();
}

export const canUndo = () => past.length > 0;
export const canRedo = () => future.length > 0;

export function loadPresentation(p: Presentation, fileName?: string) {
  past.length = 0;
  future.length = 0;
  txBase = null;
  state = {
    ...state,
    pres: p,
    cur: 0,
    sel: [],
    selSlides: [],
    editing: null,
    tool: null,
    dirty: false,
    fileName: fileName ?? p.title ?? '프레젠테이션',
    cellSel: null,
  };
  emit();
}

/* ------------------------------------------------------------ 도우미 */

export function allIds(els: SlideElement[]): string[] {
  const out: string[] = [];
  for (const e of els) {
    out.push(e.id);
    if (e.type === 'group') out.push(...allIds(e.children));
  }
  return out;
}

export function findEl(els: SlideElement[], id: string): SlideElement | null {
  for (const e of els) {
    if (e.id === id) return e;
    if (e.type === 'group') {
      const f = findEl(e.children, id);
      if (f) return f;
    }
  }
  return null;
}

/** 요소가 들어 있는 배열과 위치 */
export function locate<T extends SlideElement>(els: T[], id: string): { list: T[]; index: number; parent: GroupEl | null } | null {
  for (let i = 0; i < els.length; i++) {
    const e = els[i];
    if (e.id === id) return { list: els, index: i, parent: null };
    if (e.type === 'group') {
      const f = locate(e.children as T[], id);
      if (f) return { ...f, parent: f.parent ?? (e as GroupEl) };
    }
  }
  return null;
}

/** 최상위에서 이 id 를 포함하는 요소 */
export function topLevelOf(els: SlideElement[], id: string): SlideElement | null {
  for (const e of els) {
    if (e.id === id) return e;
    if (e.type === 'group' && findEl(e.children, id)) return e;
  }
  return null;
}

export const curSlide = (s: EditorState = state): Slide => s.pres.slides[s.cur] ?? s.pres.slides[0];

export function selectedEls(s: EditorState = state): SlideElement[] {
  const slide = curSlide(s);
  if (!slide) return [];
  return s.sel.map((id) => findEl(slide.elements, id)).filter(Boolean) as SlideElement[];
}

/** 현재 슬라이드의 요소들을 수정 */
export function updateEls(ids: string[], fn: (el: Draft<SlideElement>) => void, merge?: string) {
  const idx = state.cur;
  commit(
    (d) => {
      const slide = d.slides[idx];
      if (!slide) return;
      for (const id of ids) {
        const el = findEl(slide.elements as SlideElement[], id) as Draft<SlideElement> | null;
        if (el) fn(el);
      }
    },
    { merge },
  );
}

export function updateSlide(fn: (s: Draft<Slide>) => void, merge?: string, index = state.cur) {
  commit((d) => {
    const slide = d.slides[index];
    if (slide) fn(slide);
  }, { merge });
}

export function select(ids: string[]) {
  setState({ sel: ids, editing: null, cellSel: null });
}

export function goSlide(i: number) {
  const n = state.pres.slides.length;
  const cur = Math.max(0, Math.min(n - 1, i));
  setState({ cur, sel: [], editing: null, selSlides: [state.pres.slides[cur]?.id].filter(Boolean) as string[], cellSel: null });
}

/* ------------------------------------------------------------ 알림 */

type Toast = { id: number; text: string };
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
export function toast(text: string) {
  const id = Date.now() + Math.random();
  toasts = [...toasts, { id, text }];
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    toastListeners.forEach((l) => l());
  }, 2600);
}
export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      toastListeners.add(l);
      return () => toastListeners.delete(l);
    },
    () => toasts,
  );
}

/** 실행 취소 기록 없이 문서 수정 (자동 크기 맞춤 같은 파생 값) */
export function patchPres(fn: (d: Draft<Presentation>) => void) {
  const next = produce(state.pres, (d) => {
    fn(d);
  });
  if (next === state.pres) return;
  state = { ...state, pres: next };
  emit();
}
