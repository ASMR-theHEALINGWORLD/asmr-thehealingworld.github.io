/** 파일 열기/저장/내보내기 + 자동 저장 */
import type { Presentation } from '../model/types';
import { getState, loadPresentation, setState, subscribe, toast } from '../model/store';
import { newPresentation } from '../model/defaults';
import { idbDel, idbGet, idbSet } from './idb';

export const NATIVE_EXT = '.wslides';

type Handle = { name: string; kind: 'pptx' | 'native'; handle?: FileSystemFileHandleLike };
interface FileSystemFileHandleLike {
  name: string;
  createWritable: () => Promise<{ write: (d: Blob) => Promise<void>; close: () => Promise<void> }>;
  getFile?: () => Promise<File>;
}
let current: Handle | null = null;

const hasFS = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window;

/* ------------------------------------------------------------ 열기 */

export async function openFileFromDrop(file: File) {
  await openFile(file);
}

export async function openFile(file: File, handle?: FileSystemFileHandleLike) {
  try {
    setState({ dialog: { kind: 'busy', data: '파일을 여는 중…' } });
    let pres: Presentation;
    const name = file.name.replace(/\.(pptx|wslides|json)$/i, '');
    if (/\.pptx$/i.test(file.name)) {
      const { importPptx } = await import('./pptxImport');
      pres = await importPptx(await file.arrayBuffer());
      current = { name: file.name, kind: 'pptx', handle };
    } else {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.slides)) throw new Error('형식 오류');
      pres = data as Presentation;
      current = { name: file.name, kind: 'native', handle };
    }
    if (!pres.title || pres.title === '프레젠테이션1') pres.title = name;
    loadPresentation(pres, name);
    setState({ dialog: null, view: 'normal' });
    rememberRecent(pres);
    toast(`'${file.name}' 을(를) 열었어요`);
  } catch (e) {
    console.error(e);
    setState({ dialog: null });
    toast('파일을 열 수 없어요. 손상되었거나 지원하지 않는 형식이에요');
  }
}

export async function pickAndOpen() {
  if ('showOpenFilePicker' in window) {
    try {
      const [h] = await (window as unknown as { showOpenFilePicker: (o: unknown) => Promise<(FileSystemFileHandleLike & { getFile: () => Promise<File> })[]> }).showOpenFilePicker({
        types: [
          { description: '프레젠테이션', accept: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'], 'application/json': [NATIVE_EXT, '.json'] } },
        ],
      });
      const f = await h.getFile();
      await openFile(f, h);
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = `.pptx,${NATIVE_EXT},.json`;
  input.onchange = () => input.files?.[0] && openFile(input.files[0]);
  input.click();
}

export function newDocument(themeId?: string, size?: { w: number; h: number }) {
  current = null;
  const p = newPresentation(themeId, size);
  loadPresentation(p, p.title);
  setState({ view: 'normal' });
}

/* ------------------------------------------------------------ 저장 */

export type ExportKind = 'pptx' | 'native' | 'pdf' | 'png' | 'jpg' | 'pngAll' | 'outline';

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function blobFor(kind: 'pptx' | 'native', pres: Presentation): Promise<Blob> {
  if (kind === 'pptx') {
    const { exportPptx } = await import('./pptxExport');
    return exportPptx(pres);
  }
  return new Blob([JSON.stringify(pres)], { type: 'application/json' });
}

/** Ctrl+S */
export async function save() {
  if (current?.handle) {
    try {
      await writeTo(current.handle, current.kind);
      return;
    } catch {
      /* 권한 문제 등 → 다른 이름으로 */
    }
  }
  setState({ dialog: { kind: 'saveAs' } });
}

async function writeTo(h: FileSystemFileHandleLike, kind: 'pptx' | 'native') {
  const st = getState();
  setState({ dialog: { kind: 'busy', data: '저장하는 중…' } });
  try {
    const blob = await blobFor(kind, st.pres);
    const w = await h.createWritable();
    await w.write(blob);
    await w.close();
    setState({ dirty: false, fileName: h.name.replace(/\.(pptx|wslides|json)$/i, '') });
    toast(`'${h.name}' 에 저장했어요`);
  } finally {
    setState({ dialog: null });
  }
}

export async function saveAs(kind: ExportKind, baseName?: string) {
  const st = getState();
  const name = (baseName || st.fileName || st.pres.title || '프레젠테이션').replace(/[\\/:*?"<>|]/g, '_');
  if (kind === 'pptx' || kind === 'native') {
    const ext = kind === 'pptx' ? '.pptx' : NATIVE_EXT;
    if (hasFS()) {
      try {
        const h = await (window as unknown as { showSaveFilePicker: (o: unknown) => Promise<FileSystemFileHandleLike> }).showSaveFilePicker({
          suggestedName: name + ext,
          types:
            kind === 'pptx'
              ? [{ description: 'PowerPoint 프레젠테이션', accept: { 'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'] } }]
              : [{ description: '웹 슬라이드 (모든 기능 보존)', accept: { 'application/json': [NATIVE_EXT] } }],
        });
        current = { name: h.name, kind, handle: h };
        await writeTo(h, kind);
        rememberRecent(getState().pres);
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    setState({ dialog: { kind: 'busy', data: '저장하는 중…' } });
    try {
      const blob = await blobFor(kind, st.pres);
      download(blob, name + ext);
      current = { name: name + ext, kind };
      setState({ dirty: false, fileName: name });
      rememberRecent(getState().pres);
    } catch (e) {
      console.error(e);
      toast('저장하지 못했어요');
    } finally {
      setState({ dialog: null });
    }
    return;
  }
  if (kind === 'pdf') {
    printSlides();
    return;
  }
  if (kind === 'outline') {
    const { htmlToText } = await import('../render/TextContent');
    const text = st.pres.slides
      .map((s, i) => {
        const lines = s.elements.flatMap((e) => (e.type === 'shape' && e.text.html ? [htmlToText(e.text.html)] : []));
        return `${i + 1}. ${lines.join('\n   ')}`;
      })
      .join('\n\n');
    download(new Blob([text], { type: 'text/plain;charset=utf-8' }), name + '.txt');
    return;
  }
  // 그림으로 내보내기
  setState({ dialog: { kind: 'busy', data: '그림을 만드는 중…' } });
  try {
    const { renderSlideImage } = await import('./imageExport');
    if (kind === 'pngAll') {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      for (let i = 0; i < st.pres.slides.length; i++) {
        const b = await renderSlideImage(st.pres, i, 'png');
        zip.file(`슬라이드${i + 1}.png`, b);
      }
      download(await zip.generateAsync({ type: 'blob' }), name + '.zip');
    } else {
      const b = await renderSlideImage(st.pres, st.cur, kind === 'jpg' ? 'jpg' : 'png');
      download(b, `${name}_슬라이드${st.cur + 1}.${kind}`);
    }
  } catch (e) {
    console.error(e);
    toast('그림을 만들지 못했어요');
  } finally {
    setState({ dialog: null });
  }
}

/** 인쇄 / PDF 로 저장 (브라우저 인쇄 창에서 'PDF로 저장') */
export function printSlides(opts: { notes?: boolean; perPage?: 1 | 2 | 3 | 6 } = {}) {
  setState({ dialog: null });
  window.dispatchEvent(new CustomEvent('ws-print', { detail: opts }));
}

/* ------------------------------------------------------------ 자동 저장 */

const AUTO_KEY = 'autosave';
const RECENT_KEY = 'wp.recentDocs';

export interface RecentDoc {
  id: string;
  title: string;
  modified: number;
  slides: number;
}

export function recentDocs(): RecentDoc[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
}

function rememberRecent(p: Presentation) {
  const list = recentDocs().filter((r) => r.id !== p.id);
  list.unshift({ id: p.id, title: getState().fileName || p.title, modified: Date.now(), slides: p.slides.length });
  const trimmed = list.slice(0, 12);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(trimmed));
  } catch {
    /* 무시 */
  }
  idbSet('doc:' + p.id, p).catch(() => undefined);
  // 오래된 문서 정리
  list.slice(12).forEach((r) => idbDel('doc:' + r.id).catch(() => undefined));
}

export async function openRecent(id: string) {
  const p = await idbGet<Presentation>('doc:' + id);
  if (!p) {
    toast('이 문서를 찾을 수 없어요');
    return;
  }
  current = null;
  const meta = recentDocs().find((r) => r.id === id);
  loadPresentation(p, meta?.title ?? p.title);
  setState({ view: 'normal' });
}

export async function removeRecent(id: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentDocs().filter((r) => r.id !== id)));
  } catch {
    /* 무시 */
  }
  await idbDel('doc:' + id).catch(() => undefined);
}

let timer: ReturnType<typeof setTimeout> | null = null;
let lastSaved: Presentation | null = null;

export function startAutosave() {
  subscribe(() => {
    const p = getState().pres;
    if (p === lastSaved) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      lastSaved = p;
      idbSet(AUTO_KEY, { pres: p, fileName: getState().fileName }).catch(() => undefined);
      if (getState().dirty) rememberRecent(p);
    }, 900);
  });
  window.addEventListener('beforeunload', (e) => {
    if (timer) {
      idbSet(AUTO_KEY, { pres: getState().pres, fileName: getState().fileName }).catch(() => undefined);
    }
    if (getState().dirty && current?.handle) {
      e.preventDefault();
    }
  });
}

export async function restoreAutosave(): Promise<boolean> {
  try {
    const rec = await idbGet<{ pres: Presentation; fileName: string }>(AUTO_KEY);
    if (rec?.pres?.slides?.length) {
      lastSaved = rec.pres;
      loadPresentation(rec.pres, rec.fileName);
      return true;
    }
  } catch {
    /* 무시 */
  }
  return false;
}

export const currentFileKind = () => current?.kind ?? null;
