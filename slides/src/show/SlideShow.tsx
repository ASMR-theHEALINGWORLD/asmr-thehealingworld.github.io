import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, PenTool, LayoutGrid, Search, MoreHorizontal, X, Pause, Play, RotateCcw, MonitorUp } from 'lucide-react';
import type { Presentation, Slide, SlideElement } from '../model/types';
import { commit, getState, setState, useEditor, toast } from '../model/store';
import { SlideView, SlideThumb } from '../render/SlideView';
import { finishRunning, initiallyHidden, isRunning, planSteps, playMorph, playStep, playTransition } from './engine';

type Tool = 'pointer' | 'pen' | 'highlighter' | 'eraser' | 'laser';
interface Stroke {
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  pts: [number, number][];
}
interface Layer {
  key: number;
  idx: number;
}

/* ------------------------------------------------------------ 한 장 */

const ShowLayer = memo(function ShowLayer({ pres, slide, idx, layerKey, register, onLink, top }: { pres: Presentation; slide: Slide; idx: number; layerKey: number; register: (key: number, el: HTMLElement | null) => void; onLink: (l: string) => void; top: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const hidden = useMemo(() => initiallyHidden(slide), [slide]);
  const ctx = useMemo(
    () => ({
      mode: 'show' as const,
      onLink,
      elStyle: (el: SlideElement) => (hidden.has(el.id) ? { style: { visibility: 'hidden' as const } } : undefined),
    }),
    [hidden, onLink],
  );
  useLayoutEffect(() => {
    register(layerKey, ref.current);
    return () => register(layerKey, null);
  }, [layerKey, register]);
  return (
    <div ref={ref} className="show-layer" style={{ zIndex: top ? 1 : 0 }}>
      <SlideView pres={pres} slide={slide} index={idx} ctx={ctx} />
    </div>
  );
});

/* ------------------------------------------------------------ 무대 */

function Stage({
  pres,
  layers,
  box,
  register,
  onLink,
  strokes,
  laser,
  tool,
  onPointer,
  screen,
  ended,
  zoom,
  cursorHidden,
  children,
}: {
  pres: Presentation;
  layers: Layer[];
  box: { w: number; h: number };
  register: (key: number, el: HTMLElement | null) => void;
  onLink: (l: string) => void;
  strokes: Stroke[];
  laser: [number, number] | null;
  tool: Tool;
  onPointer?: (kind: 'down' | 'move' | 'up', p: [number, number], e: React.PointerEvent) => void;
  screen: null | 'black' | 'white';
  ended: boolean;
  zoom: { k: number; ox: number; oy: number };
  cursorHidden?: boolean;
  children?: React.ReactNode;
}) {
  const W = pres.width, H = pres.height;
  const scale = Math.min(box.w / W, box.h / H);
  const left = (box.w - W * scale) / 2;
  const top = (box.h - H * scale) / 2;
  const toSlide = (e: React.PointerEvent): [number, number] => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const cursor = cursorHidden ? 'none' : tool === 'pen' || tool === 'highlighter' ? 'crosshair' : tool === 'eraser' ? 'cell' : tool === 'laser' ? 'none' : 'default';
  return (
    <div className="stage-box" style={{ width: box.w, height: box.h, cursor }}>
      <div
        className="stage-slide"
        style={{
          left,
          top,
          width: W,
          height: H,
          transform: `scale(${scale})${zoom.k !== 1 ? ` translate(${zoom.ox}px, ${zoom.oy}px) scale(${zoom.k})` : ''}`,
          transformOrigin: zoom.k !== 1 ? 'top left' : 'top left',
        }}
        onPointerDown={onPointer ? (e) => onPointer('down', toSlide(e), e) : undefined}
        onPointerMove={onPointer ? (e) => onPointer('move', toSlide(e), e) : undefined}
        onPointerUp={onPointer ? (e) => onPointer('up', toSlide(e), e) : undefined}
      >
        {layers.map((l, i) => (
          <ShowLayer key={l.key} layerKey={l.key} pres={pres} slide={pres.slides[l.idx]} idx={l.idx} register={register} onLink={onLink} top={i === layers.length - 1} />
        ))}
        <svg className="ink" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {strokes.map((s, i) => (
            <polyline
              key={i}
              points={s.pts.map((p) => p.join(',')).join(' ')}
              fill="none"
              stroke={s.color}
              strokeOpacity={s.tool === 'highlighter' ? 0.4 : 1}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {laser && (
            <>
              <circle cx={laser[0]} cy={laser[1]} r={9} fill="rgba(255,0,0,.35)" />
              <circle cx={laser[0]} cy={laser[1]} r={4.5} fill="#ff1a1a" />
            </>
          )}
        </svg>
        {children}
      </div>
      {screen && <div className="show-screen" style={{ background: screen === 'black' ? '#000' : '#fff' }} />}
      {ended && <div className="show-screen end">슬라이드 쇼 끝. 끝내려면 클릭하세요.</div>}
    </div>
  );
}

function useBox(ref: React.RefObject<HTMLElement>, deps: unknown[] = []) {
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setBox({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return box;
}

const fmtTime = (s: number) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ------------------------------------------------------------ 슬라이드 쇼 */

export function SlideShow() {
  const show = useEditor((s) => s.show)!;
  const pres = useEditor((s) => s.pres);
  const W = pres.width, H = pres.height;
  const presenter = show.presenter;
  const reading = !!show.reading;

  const visible = useMemo(() => pres.slides.map((s, i) => (!s.hidden || i === show.start ? i : -1)).filter((i) => i >= 0), [pres.slides, show.start]);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [idx, setIdx] = useState(show.start);
  const [screen, setScreen] = useState<null | 'black' | 'white'>(null);
  const [ended, setEnded] = useState(false);
  const [tool, setTool] = useState<Tool>('pointer');
  const [penColor, setPenColor] = useState(pres.show?.penColor ?? '#e81123');
  const [strokes, setStrokes] = useState<Map<number, Stroke[]>>(new Map());
  const [laser, setLaser] = useState<[number, number] | null>(null);
  const [grid, setGrid] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [zoom, setZoom] = useState({ k: 1, ox: 0, oy: 0 });
  const [cursorHidden, setCursorHidden] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [popup, setPopup] = useState<Window | null>(null);
  const [popupHost, setPopupHost] = useState<HTMLElement | null>(null);
  const [popupBox, setPopupBox] = useState({ w: 960, h: 540 });
  const [notesSize, setNotesSize] = useState(18);

  const ctl = useRef({
    key: 0,
    idx: show.start,
    stepIdx: 0,
    pending: null as null | { key: number; upto: number | 'all'; transition: boolean; prevIdx: number | null },
    roots: new Map<number, Set<HTMLElement>>(),
    numBuf: '',
    slideStart: Date.now(),
    times: new Map<number, number>(),
    autoTimer: 0 as unknown as ReturnType<typeof setTimeout>,
    drawing: null as Stroke | null,
  });

  const register = useCallback((key: number, el: HTMLElement | null) => {
    const m = ctl.current.roots;
    if (!m.has(key)) m.set(key, new Set());
    const set = m.get(key)!;
    if (el) set.add(el);
    else {
      // 해당 층의 요소 중 문서에서 빠진 것 정리
      set.forEach((x) => !x.isConnected && set.delete(x));
      if (!set.size) m.delete(key);
    }
  }, []);

  const rootsOf = (key: number) => [...(ctl.current.roots.get(key) ?? [])].filter((x) => x.isConnected);

  /* ---------------- 이동 */
  const enter = useCallback(
    (newIdx: number, opts: { upto?: number | 'all'; transition?: boolean } = {}) => {
      const c = ctl.current;
      finishRunning();
      // 예행 연습 시간 기록
      c.times.set(c.idx, (c.times.get(c.idx) ?? 0) + (Date.now() - c.slideStart) / 1000);
      c.slideStart = Date.now();
      clearTimeout(c.autoTimer);
      const prevIdx = c.idx;
      c.key += 1;
      c.idx = newIdx;
      c.stepIdx = 0;
      const tr = opts.transition && pres.slides[newIdx]?.transition.type !== 'none';
      c.pending = { key: c.key, upto: opts.upto ?? 0, transition: !!tr, prevIdx: tr ? prevIdx : null };
      setIdx(newIdx);
      setEnded(false);
      setZoom({ k: 1, ox: 0, oy: 0 });
      setLayers((ls) => (tr && ls.length ? [ls[ls.length - 1], { key: c.key, idx: newIdx }] : [{ key: c.key, idx: newIdx }]));
    },
    [pres.slides],
  );

  // 첫 슬라이드
  useEffect(() => {
    const c = ctl.current;
    c.key = 1;
    c.idx = show.start;
    c.pending = { key: 1, upto: 0, transition: false, prevIdx: null };
    setLayers([{ key: 1, idx: show.start }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 새 층이 그려지면: 전환 → 자동 단계
  useLayoutEffect(() => {
    const c = ctl.current;
    const p = c.pending;
    if (!p) return;
    c.pending = null;
    const slide = pres.slides[c.idx];
    if (!slide) return;
    const plan = planSteps(slide);
    const roots = rootsOf(p.key);
    const upto = p.upto === 'all' ? plan.steps.length : p.upto;
    for (let i = 0; i < upto; i++) playStep(roots, slide, plan.steps[i], W, H, true);
    c.stepIdx = upto;
    const afterTransition = () => {
      setLayers((ls) => ls.filter((l) => l.key === p.key));
      if (c.stepIdx === 0 && plan.auto && c.key === p.key) {
        c.stepIdx = 1;
        playStep(rootsOf(p.key), slide, plan.steps[0], W, H);
      }
      // 자동 넘김
      const t = slide.transition;
      if (t.advanceAfter != null && pres.show?.useTimings !== false && !show.rehearse && c.key === p.key) {
        c.autoTimer = setTimeout(() => {
          if (ctl.current.key === p.key) nextRef.current(true);
        }, t.advanceAfter * 1000);
      }
    };
    if (p.transition && p.prevIdx != null) {
      const prevKey = layers.find((l) => l.key !== p.key)?.key;
      const prevRoots = prevKey != null ? rootsOf(prevKey) : [];
      const jobs = roots.map((r, i) =>
        slide.transition.type === 'morph' && prevRoots[i]
          ? playMorph(r, prevRoots[i], pres.slides[p.prevIdx!], slide, slide.transition.duration)
          : playTransition(r, prevRoots[i] ?? null, slide.transition, W, H),
      );
      Promise.all(jobs).then(afterTransition);
    } else afterTransition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers]);

  const nextVisible = (from: number, dir: 1 | -1) => {
    const pos = visible.indexOf(from);
    if (pos < 0) {
      const cand = dir > 0 ? visible.find((i) => i > from) : [...visible].reverse().find((i) => i < from);
      return cand ?? -1;
    }
    return visible[pos + dir] ?? -1;
  };

  const exit = useCallback(() => {
    finishRunning();
    const c = ctl.current;
    clearTimeout(c.autoTimer);
    if (show.rehearse) {
      c.times.set(c.idx, (c.times.get(c.idx) ?? 0) + (Date.now() - c.slideStart) / 1000);
      const total = [...c.times.values()].reduce((a, b) => a + b, 0);
      if (confirm(`슬라이드 쇼에 걸린 시간은 ${fmtTime(total)} 입니다. 새 슬라이드 시간을 저장할까요?`)) {
        commit((d) => {
          c.times.forEach((t, i) => {
            if (d.slides[i]) d.slides[i].transition.advanceAfter = Math.round(t * 10) / 10;
          });
          d.show = { ...d.show, useTimings: true };
        });
      }
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    popup?.close();
    setState({ show: null, cur: Math.min(c.idx, getState().pres.slides.length - 1), sel: [] });
  }, [popup, show.rehearse]);

  const next = useCallback(
    (auto = false) => {
      const c = ctl.current;
      setMenu(null);
      if (ended) {
        exit();
        return;
      }
      if (isRunning() && !auto) {
        finishRunning();
        return;
      }
      const slide = pres.slides[c.idx];
      const plan = planSteps(slide);
      if (c.stepIdx < plan.steps.length && !auto) {
        playStep(rootsOf(c.key), slide, plan.steps[c.stepIdx], W, H);
        c.stepIdx += 1;
        return;
      }
      const n = nextVisible(c.idx, 1);
      if (n < 0) {
        if (pres.show?.loop) enter(visible[0], { transition: true });
        else if (reading) toast('마지막 슬라이드예요');
        else setEnded(true);
        return;
      }
      enter(n, { transition: true });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ended, pres, enter, exit, visible, reading],
  );
  const nextRef = useRef(next);
  nextRef.current = next;

  const prev = useCallback(() => {
    const c = ctl.current;
    setMenu(null);
    if (ended) {
      setEnded(false);
      return;
    }
    finishRunning();
    const slide = pres.slides[c.idx];
    const plan = planSteps(slide);
    const min = plan.auto ? 1 : 0;
    if (c.stepIdx > min) {
      enter(c.idx, { upto: c.stepIdx - 1 });
      return;
    }
    const p = nextVisible(c.idx, -1);
    if (p >= 0) enter(p, { upto: 'all' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended, pres, enter, visible]);

  const goto = useCallback((i: number) => {
    if (i >= 0 && i < pres.slides.length) enter(i, { transition: true });
    setGrid(false);
  }, [enter, pres.slides.length]);

  const onLink = useCallback(
    (l: string) => {
      if (l.startsWith('#slide:')) {
        const i = getState().pres.slides.findIndex((s) => s.id === l.slice(7));
        if (i >= 0) goto(i);
      } else window.open(l, '_blank', 'noopener');
    },
    [goto],
  );

  /* ---------------- 전체 화면 */
  useEffect(() => {
    if (reading) return;
    const el = document.documentElement;
    let requested = false;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().then(() => (requested = true)).catch(() => undefined);
    }
    const onFs = () => {
      if (requested && !document.fullscreenElement) exitRef.current();
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, [reading]);
  const exitRef = useRef(exit);
  exitRef.current = exit;

  /* ---------------- 타이머 */
  useEffect(() => {
    const t = setInterval(() => !paused && setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [paused]);

  /* ---------------- 포인터 숨기기 */
  const idleRef = useRef<ReturnType<typeof setTimeout>>();
  const wake = () => {
    setCursorHidden(false);
    clearTimeout(idleRef.current);
    idleRef.current = setTimeout(() => tool === 'pointer' && setCursorHidden(true), 3000);
  };

  /* ---------------- 키보드 */
  const onKey = useCallback(
    (e: KeyboardEvent) => {
      const c = ctl.current;
      const k = e.key;
      const ctrl = e.ctrlKey || e.metaKey;
      if ((e.target as HTMLElement)?.tagName === 'TEXTAREA' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      if (grid) {
        if (k === 'Escape' || k === 'g' || k === 'G') {
          stop();
          setGrid(false);
        }
        return;
      }
      if (/^\d$/.test(k) && !ctrl) {
        stop();
        c.numBuf += k;
        return;
      }
      if (k === 'Enter' && c.numBuf) {
        stop();
        goto(parseInt(c.numBuf, 10) - 1);
        c.numBuf = '';
        return;
      }
      c.numBuf = '';
      if (screen && !['b', 'B', '.', 'w', 'W', ','].includes(k)) {
        stop();
        setScreen(null);
        return;
      }
      if (ctrl) {
        const map: Record<string, Tool> = { p: 'pen', i: 'highlighter', e: 'eraser', l: 'laser', a: 'pointer' };
        const t = map[k.toLowerCase()];
        if (t) {
          stop();
          setTool((cur) => (cur === t && t !== 'pointer' ? 'pointer' : t));
          if (t !== 'laser') setLaser(null);
          return;
        }
        if (k.toLowerCase() === 'h') {
          stop();
          setCursorHidden(true);
          return;
        }
        if (k.toLowerCase() === 'm') {
          stop();
          setStrokes(new Map());
          return;
        }
        if (k.toLowerCase() === 's') {
          stop();
          setGrid(true);
          return;
        }
        return;
      }
      switch (k) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
        case 'n':
        case 'N':
          stop();
          next();
          return;
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
        case 'Backspace':
        case 'p':
        case 'P':
          stop();
          prev();
          return;
        case 'Home':
          stop();
          goto(visible[0]);
          return;
        case 'End':
          stop();
          goto(visible[visible.length - 1]);
          return;
        case 'Escape':
        case '-':
          stop();
          if (k === '-' && zoom.k > 1) {
            setZoom((z) => ({ ...z, k: Math.max(1, z.k - 1), ...(z.k - 1 <= 1 ? { ox: 0, oy: 0 } : {}) }));
            return;
          }
          if (tool !== 'pointer') {
            setTool('pointer');
            setLaser(null);
            return;
          }
          if (zoom.k > 1) {
            setZoom({ k: 1, ox: 0, oy: 0 });
            return;
          }
          exit();
          return;
        case 'b':
        case 'B':
        case '.':
          stop();
          setScreen((s) => (s === 'black' ? null : 'black'));
          return;
        case 'w':
        case 'W':
        case ',':
          stop();
          setScreen((s) => (s === 'white' ? null : 'white'));
          return;
        case 'e':
        case 'E':
          stop();
          setStrokes((m) => {
            const n = new Map(m);
            n.delete(c.idx);
            return n;
          });
          return;
        case 'g':
        case 'G':
        case '_':
          stop();
          setGrid(true);
          return;
        case '+':
        case '=':
          stop();
          setZoom((z) => ({ k: Math.min(4, z.k + 1), ox: z.k === 1 ? -W / 4 : z.ox, oy: z.k === 1 ? -H / 4 : z.oy }));
          return;
        case 's':
        case 'S':
          stop();
          setPaused((p) => !p);
          return;
        case 'F5':
          stop();
          return;
      }
    },
    [next, prev, goto, exit, grid, screen, tool, zoom.k, visible, W, H],
  );

  useEffect(() => {
    window.addEventListener('keydown', onKey, true);
    popup?.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      popup?.removeEventListener('keydown', onKey, true);
    };
  }, [onKey, popup]);

  /* ---------------- 그리기 */
  const curStrokes = strokes.get(idx) ?? [];
  const onPointer = (kind: 'down' | 'move' | 'up', p: [number, number], e: React.PointerEvent) => {
    const c = ctl.current;
    wake();
    if (tool === 'laser') {
      setLaser(kind === 'up' && e.pointerType === 'touch' ? null : p);
      return;
    }
    if (tool === 'pen' || tool === 'highlighter') {
      if (kind === 'down') {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        c.drawing = { tool, color: tool === 'highlighter' ? '#ffd400' : penColor, width: tool === 'highlighter' ? 16 : 3, pts: [p] };
        setStrokes((m) => new Map(m).set(c.idx, [...(m.get(c.idx) ?? []), c.drawing!]));
      } else if (kind === 'move' && c.drawing) {
        c.drawing.pts.push(p);
        setStrokes((m) => new Map(m).set(c.idx, [...(m.get(c.idx) ?? []).slice(0, -1), { ...c.drawing! }]));
      } else if (kind === 'up') c.drawing = null;
      return;
    }
    if (tool === 'eraser') {
      if (kind === 'down' || (kind === 'move' && e.buttons)) {
        setStrokes((m) => {
          const list = m.get(c.idx) ?? [];
          const keep = list.filter((s) => !s.pts.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 10));
          return keep.length === list.length ? m : new Map(m).set(c.idx, keep);
        });
      }
      return;
    }
  };

  const onStageClick = (e: React.MouseEvent) => {
    if (e.button !== 0 || tool !== 'pointer') return;
    const t = e.target as HTMLElement;
    if (t.closest('video,audio,iframe,a,.show-toolbar,.show-menu,button')) return;
    if (ended) {
      exit();
      return;
    }
    if (screen) {
      setScreen(null);
      return;
    }
    if (pres.slides[ctl.current.idx]?.transition.advanceOnClick === false) return;
    next();
  };

  /* ---------------- 청중 창 (발표자 보기) */
  const openAudience = () => {
    const w = window.open('', 'ws-audience', `width=${Math.round(W)},height=${Math.round(H)}`);
    if (!w) {
      toast('팝업이 차단되었어요. 주소창의 팝업 허용을 눌러 주세요');
      return;
    }
    w.document.title = '슬라이드 쇼 – 청중 화면';
    w.document.head.innerHTML = '';
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => w.document.head.appendChild(n.cloneNode(true)));
    w.document.body.innerHTML = '<div id="aud" style="position:fixed;inset:0;background:#000"></div>';
    w.document.body.style.margin = '0';
    const host = w.document.getElementById('aud')!;
    const upd = () => setPopupBox({ w: w.innerWidth, h: w.innerHeight });
    w.addEventListener('resize', upd);
    w.addEventListener('dblclick', () => w.document.documentElement.requestFullscreen?.().catch(() => undefined));
    w.addEventListener('beforeunload', () => {
      setPopup(null);
      setPopupHost(null);
    });
    upd();
    setPopup(w);
    setPopupHost(host);
    toast('청중 화면을 다른 모니터로 옮긴 뒤 두 번 클릭하면 전체 화면이 돼요');
  };
  useEffect(() => () => popup?.close(), [popup]);

  const mainRef = useRef<HTMLDivElement>(null);
  const box = useBox(mainRef, [presenter]);

  const toolbar = (
    <div className="show-toolbar" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <button type="button" title="이전" onClick={prev}><ChevronLeft size={18} /></button>
      <button type="button" title="다음" onClick={() => next()}><ChevronRight size={18} /></button>
      <button type="button" title="펜 (Ctrl+P)" className={tool === 'pen' ? 'on' : ''} onClick={() => setTool(tool === 'pen' ? 'pointer' : 'pen')}><PenTool size={16} /></button>
      <button type="button" title="레이저 포인터 (Ctrl+L)" className={tool === 'laser' ? 'on' : ''} onClick={() => setTool(tool === 'laser' ? 'pointer' : 'laser')}>●</button>
      <button type="button" title="모든 슬라이드 보기 (G)" onClick={() => setGrid(true)}><LayoutGrid size={16} /></button>
      <button type="button" title="확대 (+)" onClick={() => setZoom((z) => (z.k > 1 ? { k: 1, ox: 0, oy: 0 } : { k: 2, ox: -W / 4, oy: -H / 4 }))}><Search size={16} /></button>
      <button type="button" title="기타" onClick={(e) => setMenu({ x: e.clientX, y: e.clientY - 280 })}><MoreHorizontal size={16} /></button>
    </div>
  );

  const stageProps = {
    pres,
    layers,
    register,
    onLink,
    strokes: curStrokes,
    laser,
    tool,
    screen,
    ended,
    zoom,
  };

  const gridView = grid && (
    <div className="show-grid" onClick={(e) => e.stopPropagation()}>
      <div className="show-grid-head">
        모든 슬라이드
        <button type="button" onClick={() => setGrid(false)}><X size={18} /></button>
      </div>
      <div className="show-grid-items">
        {pres.slides.map((s, i) => (
          <button key={s.id} type="button" className={`${i === idx ? 'cur' : ''} ${s.hidden ? 'hid' : ''}`} onClick={() => goto(i)}>
            <SlideThumb pres={pres} slide={s} index={i} width={220} />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
    </div>
  );

  const menuView = menu && (
    <div className="show-menu" style={{ left: menu.x, top: Math.max(8, menu.y) }} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => next()}>다음</button>
      <button type="button" onClick={prev}>이전</button>
      <button type="button" onClick={() => { setGrid(true); setMenu(null); }}>모든 슬라이드 보기</button>
      <hr />
      <button type="button" onClick={() => { setTool('laser'); setMenu(null); }}>레이저 포인터</button>
      <button type="button" onClick={() => { setTool('pen'); setMenu(null); }}>펜</button>
      <button type="button" onClick={() => { setTool('highlighter'); setMenu(null); }}>형광펜</button>
      <button type="button" onClick={() => { setTool('eraser'); setMenu(null); }}>지우개</button>
      <button type="button" onClick={() => { setStrokes(new Map()); setMenu(null); }}>잉크 모두 지우기</button>
      <div className="pen-colors">
        {['#e81123', '#0078d7', '#107c10', '#ffb900', '#000000', '#ffffff'].map((c) => (
          <button key={c} type="button" style={{ background: c }} className={penColor === c ? 'on' : ''} onClick={() => { setPenColor(c); setTool('pen'); setMenu(null); }} />
        ))}
      </div>
      <hr />
      <button type="button" onClick={() => { setScreen('black'); setMenu(null); }}>검은 화면</button>
      <button type="button" onClick={() => { setScreen('white'); setMenu(null); }}>흰 화면</button>
      {!presenter && !reading && <button type="button" onClick={() => { setState({ show: { ...show, presenter: true } }); setMenu(null); }}>발표자 보기 표시</button>}
      <hr />
      <button type="button" onClick={exit}>쇼 마침</button>
    </div>
  );

  const nextSlideIdx = nextVisible(idx, 1);
  const plan = pres.slides[idx] ? planSteps(pres.slides[idx]) : { steps: [], auto: false };

  /* ---------------- 발표자 보기 */
  if (presenter) {
    const slide = pres.slides[idx];
    return (
      <div className="presenter" onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY }); }}>
        <div className="pv-top">
          <span className="pv-timer">
            {fmtTime(elapsed)}
            <button type="button" onClick={() => setPaused((p) => !p)} title={paused ? '계속' : '일시 중지'}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
            <button type="button" onClick={() => setElapsed(0)} title="다시 시작"><RotateCcw size={14} /></button>
          </span>
          <span className="pv-clock">{new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
          <span className="pv-flex" />
          {!popup && (
            <button type="button" className="pv-btn" onClick={openAudience}>
              <MonitorUp size={14} /> 청중 화면 열기
            </button>
          )}
          <button type="button" className="pv-btn" onClick={() => setState({ show: { ...show, presenter: false } })}>발표자 보기 숨기기</button>
          <button type="button" className="pv-btn danger" onClick={exit}>쇼 마침</button>
        </div>
        <div className="pv-main">
          <div className="pv-current" ref={mainRef} onClick={onStageClick} onPointerMove={wake}>
            <Stage {...stageProps} box={box} onPointer={onPointer} />
            {menuView}
          </div>
          <div className="pv-side">
            <div className="pv-next-label">다음 슬라이드{plan.steps.length - ctl.current.stepIdx > 0 ? ` (남은 애니메이션 ${plan.steps.length - ctl.current.stepIdx}개)` : ''}</div>
            <div className="pv-next">
              {nextSlideIdx >= 0 ? <SlideThumb pres={pres} slide={pres.slides[nextSlideIdx]} index={nextSlideIdx} width={360} /> : <div className="pv-end">프레젠테이션 끝</div>}
            </div>
            <div className="pv-notes-head">
              노트
              <button type="button" onClick={() => setNotesSize((s) => Math.min(48, s + 2))}>A+</button>
              <button type="button" onClick={() => setNotesSize((s) => Math.max(10, s - 2))}>A-</button>
            </div>
            <div className="pv-notes" style={{ fontSize: notesSize }}>{slide?.notes || <span className="muted">노트 없음</span>}</div>
          </div>
        </div>
        <div className="pv-bottom">
          <button type="button" onClick={() => setTool(tool === 'pen' ? 'pointer' : 'pen')} className={tool === 'pen' ? 'on' : ''}><PenTool size={16} /> 펜</button>
          <button type="button" onClick={() => setTool(tool === 'laser' ? 'pointer' : 'laser')} className={tool === 'laser' ? 'on' : ''}>● 레이저</button>
          <button type="button" onClick={() => setTool(tool === 'highlighter' ? 'pointer' : 'highlighter')} className={tool === 'highlighter' ? 'on' : ''}>형광펜</button>
          <button type="button" onClick={() => setGrid(true)}><LayoutGrid size={16} /> 모든 슬라이드</button>
          <button type="button" onClick={() => setScreen(screen ? null : 'black')} className={screen ? 'on' : ''}>⬛ 검은 화면</button>
          <span className="pv-flex" />
          <button type="button" onClick={prev}><ChevronLeft size={18} /></button>
          <span>슬라이드 {idx + 1} / {pres.slides.length}</span>
          <button type="button" onClick={() => next()}><ChevronRight size={18} /></button>
        </div>
        {gridView}
        {popup && popupHost && createPortal(<div className="audience" onClick={onStageClick}><Stage {...stageProps} box={popupBox} cursorHidden /></div>, popupHost)}
      </div>
    );
  }

  /* ---------------- 일반 / 읽기용 보기 */
  return (
    <div
      className={`slideshow ${reading ? 'reading' : ''}`}
      onClick={onStageClick}
      onPointerMove={wake}
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ x: e.clientX, y: e.clientY });
      }}
    >
      <div className="show-main" ref={mainRef}>
        <Stage {...stageProps} box={box} onPointer={onPointer} cursorHidden={cursorHidden} />
      </div>
      {reading ? (
        <div className="reading-bar" onClick={(e) => e.stopPropagation()}>
          <span>{pres.title}</span>
          <span className="pv-flex" />
          <button type="button" onClick={prev}><ChevronLeft size={16} /></button>
          <span>
            슬라이드 {idx + 1}/{pres.slides.length}
          </span>
          <button type="button" onClick={() => next()}><ChevronRight size={16} /></button>
          <button type="button" onClick={(e) => setMenu({ x: e.clientX - 160, y: e.clientY - 330 })}>메뉴</button>
          <button type="button" onClick={exit}>닫기 (Esc)</button>
        </div>
      ) : (
        !cursorHidden && toolbar
      )}
      {menuView}
      {gridView}
      {show.rehearse && (
        <div className="rehearse-box" onClick={(e) => e.stopPropagation()}>
          ⏱ {fmtTime(Math.floor((Date.now() - ctl.current.slideStart) / 1000))} / 전체 {fmtTime(elapsed)}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ 편집 화면 미리 보기 */

export function PreviewHost() {
  const [job, setJob] = useState<null | { kind: 'transition' | 'anim'; ids: string[] | null; n: number; rect: DOMRect }>(null);
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const roots = useRef(new Map<number, HTMLElement>());

  useEffect(() => {
    const start = (kind: 'transition' | 'anim') => (e: Event) => {
      const holder = document.querySelector('.slide-holder') as HTMLElement | null;
      if (!holder) return;
      finishRunning();
      setJob((j) => ({ kind, ids: (e as CustomEvent).detail?.ids ?? null, n: (j?.n ?? 0) + 1, rect: holder.getBoundingClientRect() }));
    };
    const t = start('transition');
    const a = start('anim');
    window.addEventListener('ws-preview-transition', t);
    window.addEventListener('ws-preview-anim', a);
    return () => {
      window.removeEventListener('ws-preview-transition', t);
      window.removeEventListener('ws-preview-anim', a);
    };
  }, []);

  const slide = pres.slides[cur];
  const prevSlide = pres.slides[cur - 1];
  useLayoutEffect(() => {
    if (!job || !slide) return;
    const root = roots.current.get(1);
    const prevRoot = roots.current.get(0) ?? null;
    if (!root) return;
    let cancelled = false;
    const scale = job.rect.width / pres.width;
    void scale;
    (async () => {
      if (job.kind === 'transition') {
        if (slide.transition.type === 'morph' && prevRoot && prevSlide) await playMorph(root, prevRoot, prevSlide, slide, slide.transition.duration);
        else await playTransition(root, prevRoot, slide.transition.type === 'none' ? { ...slide.transition, type: 'fade', duration: 0.3 } : slide.transition, pres.width, pres.height);
      } else {
        const plan = planSteps(slide);
        for (const step of plan.steps) {
          if (cancelled) return;
          const s = job.ids ? step.filter((a) => job.ids!.includes(a.elId)) : step;
          if (s.length) await playStep([root], slide, s.map((a, i) => (i === 0 ? { ...a, trigger: 'click' as const } : a)), pres.width, pres.height);
          await new Promise((r) => setTimeout(r, 150));
        }
      }
      if (!cancelled) setTimeout(() => setJob((j) => (j?.n === job.n ? null : j)), 300);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  if (!job || !slide) return null;
  const scale = job.rect.width / pres.width;
  const hiddenIds = job.kind === 'anim' ? initiallyHidden(slide) : new Set<string>();
  if (job.kind === 'anim' && job.ids) hiddenIds.forEach((id) => !job.ids!.includes(id) && hiddenIds.delete(id));
  const style: CSSProperties = { position: 'fixed', left: job.rect.left, top: job.rect.top, width: pres.width, height: pres.height, transform: `scale(${scale})`, transformOrigin: 'top left', zIndex: 50, overflow: 'hidden', pointerEvents: 'none' };
  const ctxNext = { mode: 'show' as const, elStyle: (el: SlideElement) => (hiddenIds.has(el.id) ? { style: { visibility: 'hidden' as const } } : undefined) };
  return createPortal(
    <div style={style} key={job.n}>
      {job.kind === 'transition' && (
        <div className="show-layer" ref={(n) => { if (n) roots.current.set(0, n); else roots.current.delete(0); }}>
          {prevSlide ? <SlideView pres={pres} slide={prevSlide} index={cur - 1} ctx={{ mode: 'show' }} /> : <div style={{ width: pres.width, height: pres.height, background: '#000' }} />}
        </div>
      )}
      <div className="show-layer" style={{ zIndex: 1 }} ref={(n) => { if (n) roots.current.set(1, n); else roots.current.delete(1); }}>
        <SlideView pres={pres} slide={slide} index={cur} ctx={ctxNext} />
      </div>
    </div>,
    document.body,
  );
}
