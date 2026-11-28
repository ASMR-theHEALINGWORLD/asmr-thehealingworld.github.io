import type { Animation, AnimKind, Transition } from './types';
import { commit, getState, updateSlide } from './store';
import { uid } from './defaults';
import { EFFECTS_BY_KIND } from '../show/effects';

/** 선택한 개체에 애니메이션 적용 (기존 효과를 바꿈) */
export function applyAnimation(kind: AnimKind, effect: string, add = false) {
  const st = getState();
  if (!st.sel.length) return;
  const def = EFFECTS_BY_KIND[kind].find((e) => e.id === effect);
  updateSlide((s) => {
    for (const id of st.sel) {
      const existing = s.animations.filter((a) => a.elId === id);
      if (!add && existing.length) {
        const a = existing[existing.length - 1];
        a.kind = kind;
        a.effect = effect;
        a.direction = def?.dirs?.[0];
        continue;
      }
      s.animations.push({
        id: uid('a'),
        elId: id,
        kind,
        effect,
        trigger: 'click',
        duration: effect === 'appear' || effect === 'disappear' ? 0.01 : kind === 'emphasis' ? 1 : 0.5,
        delay: 0,
        direction: def?.dirs?.[0],
      });
    }
  });
  window.dispatchEvent(new CustomEvent('ws-preview-anim', { detail: { ids: st.sel } }));
}

export function removeAnimations(ids?: string[]) {
  const st = getState();
  const targets = ids ?? st.sel;
  updateSlide((s) => {
    s.animations = s.animations.filter((a) => !targets.includes(a.elId));
  });
}

export function updateAnimation(animId: string, patch: Partial<Animation>) {
  updateSlide((s) => {
    const a = s.animations.find((x) => x.id === animId);
    if (a) Object.assign(a, patch);
  }, 'anim:' + animId);
}

export function updateSelAnimations(patch: Partial<Animation>) {
  const st = getState();
  updateSlide((s) => {
    s.animations.forEach((a) => {
      if (st.sel.includes(a.elId)) Object.assign(a, patch);
    });
  }, 'animsel');
}

export function moveAnimation(animId: string, dir: -1 | 1) {
  updateSlide((s) => {
    const i = s.animations.findIndex((a) => a.id === animId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= s.animations.length) return;
    const [a] = s.animations.splice(i, 1);
    s.animations.splice(j, 0, a);
  });
}

export function deleteAnimation(animId: string) {
  updateSlide((s) => {
    s.animations = s.animations.filter((a) => a.id !== animId);
  });
}

/** 클릭 단계로 묶기: [[click 한 번에 실행되는 애니메이션들]] */
export function animSteps(anims: Animation[]): Animation[][] {
  const steps: Animation[][] = [];
  for (const a of anims) {
    if (a.trigger === 'click' || !steps.length) steps.push([a]);
    else steps[steps.length - 1].push(a);
  }
  // 첫 애니메이션이 '이전 효과와 함께/다음에' 이면 슬라이드가 열릴 때 자동 실행 → 0번 단계
  return steps;
}

export function setTransition(patch: Partial<Transition>, all = false) {
  const st = getState();
  const ids = all ? st.pres.slides.map((s) => s.id) : st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id];
  commit((d) => {
    d.slides.forEach((s) => {
      if (ids.includes(s.id)) Object.assign(s.transition, patch);
    });
  }, { merge: 'transition' });
}
