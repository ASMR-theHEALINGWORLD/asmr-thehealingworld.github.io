import { useEffect, useRef, useState } from 'react';
import { Presentation as PresIcon, LayoutGrid, BookOpen, StickyNote, Minus, Plus, Maximize, NotebookPen } from 'lucide-react';
import { getState, setState, updateSlide, useEditor, commit } from '../model/store';
import { SlideList, Thumb } from './SlidePanel';
import { htmlToText } from '../render/TextContent';
import { escapeHtml } from '../editor/textCommands';
import { setArea, startShow } from '../editor/shortcuts';
import type { ShapeEl } from '../model/types';

/** 슬라이드 노트 */
export function NotesPane() {
  const cur = useEditor((s) => s.cur);
  const notes = useEditor((s) => s.pres.slides[s.cur]?.notes ?? '');
  const [h, setH] = useState(() => {
    try {
      return Number(localStorage.getItem('wp.notesH')) || 90;
    } catch {
      return 90;
    }
  });
  const drag = useRef<{ y: number; h: number } | null>(null);
  return (
    <div className="notes-pane" style={{ height: h }} data-area="notes" onPointerDown={() => setArea('notes')}>
      <div
        className="notes-resize"
        onPointerDown={(e) => {
          drag.current = { y: e.clientY, h };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const nh = Math.max(40, Math.min(400, drag.current.h - (e.clientY - drag.current.y)));
          setH(nh);
        }}
        onPointerUp={() => {
          drag.current = null;
          try {
            localStorage.setItem('wp.notesH', String(h));
          } catch {
            /* 무시 */
          }
        }}
      />
      <textarea
        key={cur}
        placeholder="슬라이드 노트를 입력하려면 클릭하세요"
        value={notes}
        onChange={(e) => updateSlide((s) => { s.notes = e.target.value; }, 'notes')}
      />
    </div>
  );
}

/** 상태 표시줄 */
export function StatusBar() {
  const n = useEditor((s) => s.pres.slides.length);
  const cur = useEditor((s) => s.cur);
  const zoom = useEditor((s) => s.zoom);
  const view = useEditor((s) => s.view);
  const notes = useEditor((s) => s.notes);
  const dirty = useEditor((s) => s.dirty);
  const theme = useEditor((s) => s.pres.theme.name);
  const setZoom = (z: number) => setState({ zoom: Math.max(0.1, Math.min(4, z)), fit: false });
  return (
    <footer className="statusbar">
      <span>
        슬라이드 {cur + 1}/{n}
      </span>
      <span className="sb-sep" />
      <span>{theme}</span>
      <span className="sb-sep" />
      <span>한국어</span>
      <span className="sb-sep" />
      <span className="muted">{dirty ? '변경됨 · 이 브라우저에 자동 저장됨' : '저장됨'}</span>
      <span className="sb-flex" />
      <button type="button" className={`sb-btn ${notes ? 'on' : ''}`} onClick={() => setState({ notes: !notes })} title="노트">
        <StickyNote size={14} /> 노트
      </button>
      <button type="button" className={`sb-btn ${view === 'normal' ? 'on' : ''}`} title="기본" onClick={() => setState({ view: 'normal' })}>
        <PresIcon size={14} />
      </button>
      <button type="button" className={`sb-btn ${view === 'sorter' ? 'on' : ''}`} title="여러 슬라이드" onClick={() => setState({ view: 'sorter' })}>
        <LayoutGrid size={14} />
      </button>
      <button type="button" className={`sb-btn ${view === 'notesPage' ? 'on' : ''}`} title="슬라이드 노트" onClick={() => setState({ view: 'notesPage' })}>
        <NotebookPen size={14} />
      </button>
      <button type="button" className="sb-btn" title="읽기용 보기" onClick={() => setState({ show: { start: getState().cur, presenter: false, reading: true } })}>
        <BookOpen size={14} />
      </button>
      <button type="button" className="sb-btn" title="슬라이드 쇼 (Shift+F5)" onClick={() => startShow(true)}>
        ▶
      </button>
      <span className="sb-sep" />
      <button type="button" className="sb-btn" onClick={() => setZoom(zoom - 0.1)} title="축소">
        <Minus size={13} />
      </button>
      <input className="zoom-slider" type="range" min={10} max={400} value={Math.round(zoom * 100)} onChange={(e) => setZoom(+e.target.value / 100)} />
      <button type="button" className="sb-btn" onClick={() => setZoom(zoom + 0.1)} title="확대">
        <Plus size={13} />
      </button>
      <span className="zoom-val">{Math.round(zoom * 100)}%</span>
      <button type="button" className="sb-btn" title="현재 창 크기에 맞춤" onClick={() => setState({ fit: true })}>
        <Maximize size={13} />
      </button>
    </footer>
  );
}

/** 여러 슬라이드 보기 */
export function SorterView() {
  const [w, setW] = useState(220);
  return (
    <div className="sorter" onWheel={(e) => { if (e.ctrlKey) { e.preventDefault(); setW((x) => Math.max(100, Math.min(480, x - e.deltaY * 0.3))); } }}>
      <SlideList width={w} grid />
    </div>
  );
}

/** 개요 보기: 슬라이드 제목/본문을 글로 편집 */
export function OutlineView() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  return (
    <div className="outline-view" data-area="notes">
      {pres.slides.map((s, i) => {
        const title = s.elements.find((e) => e.type === 'shape' && e.placeholder === 'title') as ShapeEl | undefined;
        const bodies = s.elements.filter((e) => e.type === 'shape' && e.placeholder && e.placeholder !== 'title') as ShapeEl[];
        return (
          <div key={s.id} className={`ol-slide ${i === cur ? 'cur' : ''}`} onClick={() => setState({ cur: i })}>
            <div className="ol-num">
              {i + 1}
              <span className="ol-mini">
                <Thumb slide={s} index={i} width={60} />
              </span>
            </div>
            <div className="ol-content">
              <input
                className="ol-title"
                placeholder="(제목 없음)"
                value={title ? htmlToText(title.text.html) : ''}
                onChange={(e) => {
                  const v = e.target.value;
                  commit((d) => {
                    const t = d.slides[i].elements.find((x) => x.type === 'shape' && x.placeholder === 'title');
                    if (t && t.type === 'shape') t.text.html = v ? `<div>${escapeHtml(v)}</div>` : '';
                  }, { merge: 'ol-title' + i });
                }}
                disabled={!title}
              />
              {bodies.map((b) => (
                <textarea
                  key={b.id}
                  className="ol-body"
                  value={htmlToText(b.text.html)}
                  rows={Math.max(1, htmlToText(b.text.html).split('\n').length)}
                  onChange={(e) => {
                    const lines = e.target.value.split('\n');
                    const isList = b.text.html.includes('<li') || (b.placeholder === 'body' && !b.text.html);
                    const html = isList
                      ? `<ul>${lines.map((l) => `<li>${escapeHtml(l) || '<br>'}</li>`).join('')}</ul>`
                      : lines.map((l) => `<div>${escapeHtml(l) || '<br>'}</div>`).join('');
                    commit((d) => {
                      const t = d.slides[i].elements.find((x) => x.id === b.id);
                      if (t && t.type === 'shape') t.text.html = e.target.value ? html : '';
                    }, { merge: 'ol-body' + b.id });
                  }}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** 슬라이드 노트 보기 (위: 슬라이드, 아래: 노트) */
export function NotesPageView() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const slide = pres.slides[cur];
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const ro = new ResizeObserver(() => setW(Math.min(720, (ref.current?.clientWidth ?? 640) - 80)));
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="notes-page-wrap" ref={ref}>
      <div className="notes-page" style={{ width: w + 60 }}>
        <Thumb slide={slide} index={cur} width={w} />
        <textarea
          key={cur}
          placeholder="텍스트를 입력하려면 클릭하십시오"
          value={slide.notes}
          onChange={(e) => updateSlide((s) => { s.notes = e.target.value; }, 'notes')}
        />
      </div>
    </div>
  );
}
