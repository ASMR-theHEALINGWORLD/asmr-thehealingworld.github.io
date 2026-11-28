/** 슬라이드 쇼 애니메이션·전환 실행기 (Web Animations API) */
import type { Animation as Anim, Slide, SlideElement, Transition } from '../model/types';
import { animFrames, transitionFrames } from './effects';
import { animSteps } from '../model/anim';

export function findElDeep(els: SlideElement[], id: string): SlideElement | null {
  for (const e of els) {
    if (e.id === id) return e;
    if (e.type === 'group') {
      const f = findElDeep(e.children, id);
      if (f) return f;
    }
  }
  return null;
}

/** 처음에 숨겨 둘 요소 (첫 애니메이션이 '나타내기') */
export function initiallyHidden(slide: Slide): Set<string> {
  const seen = new Set<string>();
  const hidden = new Set<string>();
  for (const a of slide.animations) {
    if (seen.has(a.elId)) continue;
    seen.add(a.elId);
    if (a.kind === 'entrance') hidden.add(a.elId);
  }
  return hidden;
}

export interface StepPlan {
  steps: Anim[][];
  /** 0번 단계가 슬라이드가 열릴 때 자동 실행되는지 */
  auto: boolean;
}

export function planSteps(slide: Slide): StepPlan {
  const valid = slide.animations.filter((a) => findElDeep(slide.elements, a.elId));
  const steps = animSteps(valid);
  return { steps, auto: !!steps[0] && steps[0][0].trigger !== 'click' };
}

const running = new Set<globalThis.Animation>();

export function finishRunning() {
  running.forEach((a) => {
    try {
      a.finish();
    } catch {
      /* 무한 반복 등 */
      a.cancel();
    }
  });
  running.clear();
}

export const isRunning = () => running.size > 0;

/** 한 단계 실행. roots 마다 같은 애니메이션 (발표자 보기 + 청중 창) */
export function playStep(roots: HTMLElement[], slide: Slide, step: Anim[], W: number, H: number, instant = false): Promise<void> {
  let prevStart = 0;
  let prevEnd = 0;
  const jobs: Promise<unknown>[] = [];
  step.forEach((a, j) => {
    const el = findElDeep(slide.elements, a.elId);
    if (!el) return;
    const start = j === 0 ? 0 : a.trigger === 'with' ? prevStart : prevEnd;
    const actual = start + a.delay * 1000;
    const { kf, opts } = animFrames(a, el, W, H);
    const dur = (opts.duration as number) * ((opts.iterations as number) || 1);
    prevStart = start;
    prevEnd = actual + dur;
    for (const root of roots) {
      const node = root.querySelector(`[data-id="${CSS.escape(a.elId)}"]`) as HTMLElement | null;
      if (!node) continue;
      if (a.kind === 'entrance') node.style.visibility = 'visible';
      const anim = node.animate(kf, { ...opts, delay: instant ? 0 : actual, duration: instant ? 1 : (opts.duration as number), iterations: instant ? 1 : opts.iterations });
      if (instant) {
        anim.finish();
        if (a.kind === 'exit') node.style.visibility = 'hidden';
        continue;
      }
      running.add(anim);
      jobs.push(
        anim.finished
          .then(() => {
            if (a.kind === 'exit') node.style.visibility = 'hidden';
          })
          .catch(() => undefined)
          .finally(() => running.delete(anim)),
      );
    }
  });
  return Promise.all(jobs).then(() => undefined);
}

/** 화면 전환 실행 */
export function playTransition(next: HTMLElement, prev: HTMLElement | null, t: Transition, W: number, H: number): Promise<void> {
  const f = transitionFrames(t, W, H);
  if (!f) return Promise.resolve();
  const opts: KeyframeAnimationOptions = { duration: Math.max(0.05, t.duration) * 1000, easing: f.easing ?? 'ease-in-out', fill: 'both' };
  const jobs: Promise<unknown>[] = [];
  if (f.perspective && next.parentElement) next.parentElement.style.perspective = `${Math.max(W, H) * 2}px`;
  if (prev && f.prevOnTop) prev.style.zIndex = '2';
  const a1 = next.animate(f.next, opts);
  running.add(a1);
  jobs.push(a1.finished.catch(() => undefined).finally(() => running.delete(a1)));
  if (prev && f.prev) {
    const a2 = prev.animate(f.prev, opts);
    running.add(a2);
    jobs.push(a2.finished.catch(() => undefined).finally(() => running.delete(a2)));
  }
  return Promise.all(jobs).then(() => {
    a1.cancel();
  });
}

/** 모핑: 같은 개체(이름·내용이 같은)를 찾아서 자리를 옮기며 바뀌게 */
export function playMorph(nextRoot: HTMLElement, prevRoot: HTMLElement, prevSlide: Slide, nextSlide: Slide, duration: number): Promise<void> {
  const key = (e: SlideElement): string => {
    if (e.name && !/^(TextBox|그림|도형)/.test(e.name)) return 'n:' + e.name;
    if (e.type === 'shape') {
      const txt = e.text.html.replace(/<[^>]+>/g, '').trim();
      if (txt) return 't:' + txt;
      return `s:${e.shape}:${JSON.stringify(e.fill)}`;
    }
    if (e.type === 'image') return 'i:' + e.src.slice(-80);
    return `${e.type}:${e.id}`;
  };
  const prevMap = new Map<string, SlideElement>();
  prevSlide.elements.forEach((e) => {
    const k = key(e);
    if (!prevMap.has(k)) prevMap.set(k, e);
  });
  const ms = Math.max(0.1, duration) * 1000;
  const jobs: Promise<unknown>[] = [];
  const matchedPrev = new Set<string>();
  nextSlide.elements.forEach((e) => {
    const p = prevMap.get(key(e));
    const node = nextRoot.querySelector(`[data-id="${CSS.escape(e.id)}"]`) as HTMLElement | null;
    if (!node) return;
    if (!p) {
      const a = node.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: e.opacity ?? 1 }], { duration: ms, fill: 'both' });
      running.add(a);
      jobs.push(a.finished.catch(() => undefined).finally(() => running.delete(a)));
      return;
    }
    matchedPrev.add(p.id);
    const dx = p.x + p.w / 2 - (e.x + e.w / 2);
    const dy = p.y + p.h / 2 - (e.y + e.h / 2);
    const sx = e.w ? p.w / e.w : 1;
    const sy = e.h ? p.h / e.h : 1;
    const a = node.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(${p.rot}deg)`, opacity: p.opacity ?? 1 },
        { transform: `translate(0px, 0px) scale(1, 1) rotate(${e.rot}deg)`, opacity: e.opacity ?? 1 },
      ],
      { duration: ms, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' },
    );
    running.add(a);
    jobs.push(a.finished.catch(() => undefined).finally(() => { running.delete(a); a.cancel(); }));
  });
  // 짝이 없는 이전 요소는 사라지게, 짝이 있는 이전 요소는 즉시 숨김
  prevSlide.elements.forEach((e) => {
    const node = prevRoot.querySelector(`[data-id="${CSS.escape(e.id)}"]`) as HTMLElement | null;
    if (!node) return;
    if (matchedPrev.has(e.id)) node.style.visibility = 'hidden';
    else {
      const a = node.animate([{ opacity: e.opacity ?? 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], { duration: ms, fill: 'both' });
      running.add(a);
      jobs.push(a.finished.catch(() => undefined).finally(() => running.delete(a)));
    }
  });
  return Promise.all(jobs).then(() => undefined);
}
