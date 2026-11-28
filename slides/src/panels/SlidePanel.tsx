import { memo, useEffect, useRef, useState } from 'react';
import { getState, goSlide, setState, useEditor } from '../model/store';
import { SlideThumb } from '../render/SlideView';
import type { Presentation, Slide } from '../model/types';
import { moveSlides, addSlide } from '../model/actions';
import { openContextMenu } from './ContextMenu';
import { setArea } from '../editor/shortcuts';

/** 테마·크기·바닥글이 같으면 다시 그리지 않음 (슬라이드가 많아도 빠르게) */
export const Thumb = memo(function Thumb({ slide, index, width }: { slide: Slide; index: number; width: number }) {
  const theme = useEditor((s) => s.pres.theme);
  const w = useEditor((s) => s.pres.width);
  const h = useEditor((s) => s.pres.height);
  const footer = useEditor((s) => s.pres.footer);
  const pres = { theme, width: w, height: h, footer } as Presentation;
  return <SlideThumb pres={pres} slide={slide} index={index} width={width} />;
});

export function SlideList({ width, grid }: { width: number; grid?: boolean }) {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const selSlides = useEditor((s) => s.selSlides);
  const [drop, setDrop] = useState<number | null>(null);
  const dragIds = useRef<string[] | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-slide-index="${cur}"]`);
    (el as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
  }, [cur]);

  function click(e: React.MouseEvent, i: number) {
    const id = pres.slides[i].id;
    if (e.shiftKey) {
      const a = Math.min(cur, i), b = Math.max(cur, i);
      setState({ selSlides: pres.slides.slice(a, b + 1).map((s) => s.id), cur: i, sel: [], editing: null });
    } else if (e.ctrlKey || e.metaKey) {
      const has = selSlides.includes(id);
      setState({ selSlides: has ? selSlides.filter((x) => x !== id) : [...selSlides, id], cur: i, sel: [], editing: null });
    } else {
      goSlide(i);
    }
  }

  let sectionShown = '';
  return (
    <div
      ref={listRef}
      className={`slide-list ${grid ? 'grid' : ''}`}
      data-area="slides"
      tabIndex={0}
      onPointerDown={() => setArea('slides')}
      onContextMenu={(e) => {
        e.preventDefault();
        openContextMenu(e.clientX, e.clientY, 'slide');
      }}
      onDragOver={(e) => {
        if (!dragIds.current) return;
        e.preventDefault();
        const items = Array.from(listRef.current!.querySelectorAll('[data-slide-index]')) as HTMLElement[];
        let idx = items.length;
        for (let i = 0; i < items.length; i++) {
          const r = items[i].getBoundingClientRect();
          const before = grid ? e.clientY < r.bottom && e.clientX < r.left + r.width / 2 && e.clientY > r.top : e.clientY < r.top + r.height / 2;
          if (before) {
            idx = i;
            break;
          }
        }
        setDrop(idx);
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (dragIds.current && drop != null) moveSlides(dragIds.current, drop);
        dragIds.current = null;
        setDrop(null);
      }}
      onDragEnd={() => {
        dragIds.current = null;
        setDrop(null);
      }}
      onDoubleClick={(e) => {
        if (grid && (e.target as HTMLElement).closest('[data-slide-index]')) setState({ view: 'normal' });
      }}
    >
      {pres.slides.map((s, i) => {
        const selected = i === cur || selSlides.includes(s.id);
        const showSection = s.section && s.section !== sectionShown;
        if (s.section) sectionShown = s.section;
        return (
          <div key={s.id} className="slide-item-wrap">
            {showSection && <div className="section-label">▾ {s.section}</div>}
            {drop === i && <div className="drop-line" />}
            <div
              className={`slide-item ${selected ? 'sel' : ''} ${i === cur ? 'cur' : ''} ${s.hidden ? 'hidden-slide' : ''}`}
              data-slide-index={i}
              draggable
              onDragStart={(e) => {
                const st = getState();
                dragIds.current = st.selSlides.includes(s.id) && st.selSlides.length > 1 ? st.selSlides : [s.id];
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', 'slide');
              }}
              onClick={(e) => click(e, i)}
              onContextMenu={() => {
                if (!selSlides.includes(s.id)) goSlide(i);
              }}
            >
              <div className="slide-num">
                {i + 1}
                {s.hidden && <span className="hid">⊘</span>}
                {(s.transition.type !== 'none' || s.animations.length > 0) && <span className="star" title="전환/애니메이션 있음">★</span>}
              </div>
              <div className="slide-thumb">
                <Thumb slide={s} index={i} width={width} />
              </div>
            </div>
          </div>
        );
      })}
      {drop === pres.slides.length && <div className="drop-line" />}
      {!grid && (
        <button type="button" className="add-slide" onClick={() => addSlide()} title="새 슬라이드 (Ctrl+M)">
          + 새 슬라이드
        </button>
      )}
    </div>
  );
}

export function SlidePanel() {
  return (
    <aside className="slide-panel">
      <SlideList width={168} />
    </aside>
  );
}
