import type { Animation, AnimKind, SlideElement, Transition } from '../model/types';

type Dir = 'left' | 'right' | 'top' | 'bottom';

export interface EffectDef {
  id: string;
  name: string;
  dirs?: Dir[];
  icon: string;
}

export const TRANSITIONS: EffectDef[] = [
  { id: 'none', name: '없음', icon: '∅' },
  { id: 'morph', name: '모핑', icon: '⟳' },
  { id: 'cut', name: '자르기', icon: '▮' },
  { id: 'fade', name: '페이드', icon: '◐' },
  { id: 'push', name: '밀어내기', dirs: ['bottom', 'left', 'right', 'top'], icon: '⇧' },
  { id: 'wipe', name: '닦아내기', dirs: ['right', 'left', 'top', 'bottom'], icon: '▷' },
  { id: 'split', name: '나누기', icon: '◫' },
  { id: 'reveal', name: '나타내기', dirs: ['right', 'left'], icon: '◧' },
  { id: 'cover', name: '덮기', dirs: ['left', 'right', 'top', 'bottom'], icon: '⇤' },
  { id: 'uncover', name: '펼치기', dirs: ['left', 'right', 'top', 'bottom'], icon: '⇥' },
  { id: 'shape', name: '도형', icon: '◯' },
  { id: 'flash', name: '깜박이기', icon: '✦' },
  { id: 'zoom', name: '확대/축소', icon: '⊕' },
  { id: 'curtains', name: '커튼', icon: '⫼' },
  { id: 'flip', name: '뒤집기', dirs: ['left', 'right'], icon: '⇋' },
  { id: 'cube', name: '큐브', dirs: ['left', 'right', 'top', 'bottom'], icon: '◰' },
  { id: 'gallery', name: '갤러리', dirs: ['left', 'right'], icon: '▤' },
  { id: 'fallOver', name: '넘어지기', icon: '⤓' },
  { id: 'dissolve', name: '디졸브', icon: '░' },
  { id: 'clock', name: '시계', icon: '◔' },
];

export const ENTRANCE: EffectDef[] = [
  { id: 'appear', name: '나타내기', icon: '★' },
  { id: 'fade', name: '밝기 변화', icon: '◐' },
  { id: 'flyIn', name: '날아오기', dirs: ['bottom', 'left', 'right', 'top'], icon: '↗' },
  { id: 'floatIn', name: '떠오르기', dirs: ['bottom', 'top'], icon: '⇡' },
  { id: 'split', name: '분할', icon: '◫' },
  { id: 'wipe', name: '닦아내기', dirs: ['bottom', 'left', 'right', 'top'], icon: '▷' },
  { id: 'shape', name: '도형', icon: '◯' },
  { id: 'wheel', name: '시계 방향 회전', icon: '◔' },
  { id: 'randomBars', name: '임의 막대', icon: '▥' },
  { id: 'growTurn', name: '확대/축소 회전', icon: '✺' },
  { id: 'zoom', name: '확대/축소', icon: '⊕' },
  { id: 'swivel', name: '회전', icon: '↻' },
  { id: 'bounce', name: '바운드', icon: '⤒' },
];

export const EMPHASIS: EffectDef[] = [
  { id: 'pulse', name: '펄스', icon: '◉' },
  { id: 'colorPulse', name: '색 펄스', icon: '◈' },
  { id: 'teeter', name: '흔들기', icon: '〰' },
  { id: 'spin', name: '회전', icon: '↻' },
  { id: 'growShrink', name: '크게/작게', icon: '⤢' },
  { id: 'desaturate', name: '채도 낮추기', icon: '◌' },
  { id: 'darken', name: '어둡게', icon: '●' },
  { id: 'lighten', name: '밝게', icon: '○' },
  { id: 'transparency', name: '투명도', icon: '◍' },
  { id: 'boldFlash', name: '깜박이기', icon: '✦' },
  { id: 'wave', name: '물결', icon: '∿' },
];

export const EXIT: EffectDef[] = [
  { id: 'disappear', name: '사라지기', icon: '★' },
  { id: 'fade', name: '밝기 변화', icon: '◐' },
  { id: 'flyOut', name: '날아가기', dirs: ['bottom', 'left', 'right', 'top'], icon: '↘' },
  { id: 'floatOut', name: '가라앉기', dirs: ['bottom', 'top'], icon: '⇣' },
  { id: 'split', name: '분할', icon: '◫' },
  { id: 'wipe', name: '닦아내기', dirs: ['bottom', 'left', 'right', 'top'], icon: '◁' },
  { id: 'shape', name: '도형', icon: '◯' },
  { id: 'wheel', name: '시계 방향 회전', icon: '◔' },
  { id: 'shrinkTurn', name: '축소 회전', icon: '✺' },
  { id: 'zoom', name: '확대/축소', icon: '⊖' },
  { id: 'swivel', name: '회전', icon: '↻' },
  { id: 'bounce', name: '바운드', icon: '⤓' },
];

export const PATHS: EffectDef[] = [
  { id: 'lines', name: '선', dirs: ['bottom', 'top', 'left', 'right'], icon: '│' },
  { id: 'arcs', name: '원호', icon: '⌒' },
  { id: 'turns', name: '회전', icon: '↪' },
  { id: 'circle', name: '원', icon: '◯' },
  { id: 'loop', name: '루프', icon: '∞' },
];

export const EFFECTS_BY_KIND: Record<AnimKind, EffectDef[]> = { entrance: ENTRANCE, emphasis: EMPHASIS, exit: EXIT, path: PATHS };
export const KIND_LABEL: Record<AnimKind, string> = { entrance: '나타내기', emphasis: '강조', exit: '끝내기', path: '이동 경로' };
export const KIND_COLOR: Record<AnimKind, string> = { entrance: '#3a9d3a', emphasis: '#d9a400', exit: '#d0453a', path: '#8a8a8a' };
export const DIR_LABEL: Record<Dir, string> = { left: '왼쪽에서', right: '오른쪽에서', top: '위에서', bottom: '아래에서' };

export function effectName(a: Animation) {
  return EFFECTS_BY_KIND[a.kind].find((e) => e.id === a.effect)?.name ?? a.effect;
}

/* ------------------------------------------------------------ 애니메이션 키프레임 */

export function animFrames(a: Animation, el: SlideElement, W: number, H: number): { kf: Keyframe[]; opts: KeyframeAnimationOptions } {
  const r = `rotate(${el.rot || 0}deg)`;
  const dur = Math.max(0.01, a.duration) * 1000;
  const base: KeyframeAnimationOptions = { duration: dur, fill: 'both', easing: 'ease-out', iterations: a.repeat && a.repeat > 1 ? a.repeat : 1 };
  const dir = a.direction ?? 'bottom';
  const offIn = (): string => {
    if (dir === 'bottom') return `translate(0px, ${H - el.y + 20}px)`;
    if (dir === 'top') return `translate(0px, ${-(el.y + el.h + 20)}px)`;
    if (dir === 'left') return `translate(${-(el.x + el.w + 20)}px, 0px)`;
    return `translate(${W - el.x + 20}px, 0px)`;
  };
  const clipFrom = (): string => {
    if (dir === 'bottom') return 'inset(100% 0 0 0)';
    if (dir === 'top') return 'inset(0 0 100% 0)';
    if (dir === 'left') return 'inset(0 100% 0 0)';
    return 'inset(0 0 0 100%)';
  };
  const entrance = (): Keyframe[] => {
    switch (a.effect) {
      case 'appear':
        return [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.999 }, { opacity: 1 }];
      case 'fade':
        return [{ opacity: 0 }, { opacity: 1 }];
      case 'flyIn':
        return [{ transform: `${offIn()} ${r}` }, { transform: `translate(0px,0px) ${r}` }];
      case 'floatIn':
        return [
          { opacity: 0, transform: `translate(0px, ${dir === 'top' ? -40 : 40}px) ${r}` },
          { opacity: 1, transform: `translate(0px,0px) ${r}` },
        ];
      case 'split':
        return [{ clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0% 0 0%)' }];
      case 'wipe':
        return [{ clipPath: clipFrom() }, { clipPath: 'inset(0 0 0 0)' }];
      case 'shape':
        return [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(75% at 50% 50%)' }];
      case 'wheel':
        return [{ clipPath: 'polygon(50% 50%, 50% 0, 50% 0, 50% 0, 50% 0, 50% 0)', opacity: 0.3 }, { clipPath: 'polygon(50% 50%, 50% 0, 100% 0, 100% 100%, 0 100%, 0 0)', opacity: 1 }];
      case 'randomBars':
        return [
          { clipPath: 'inset(0 0 100% 0)', opacity: 0.4 },
          { clipPath: 'inset(0 0 60% 0)', opacity: 0.6, offset: 0.3 },
          { clipPath: 'inset(0 0 20% 0)', opacity: 0.85, offset: 0.7 },
          { clipPath: 'inset(0 0 0 0)', opacity: 1 },
        ];
      case 'growTurn':
        return [{ opacity: 0, transform: `scale(0.1) rotate(${(el.rot || 0) - 90}deg)` }, { opacity: 1, transform: `scale(1) ${r}` }];
      case 'zoom':
        return [{ opacity: 0, transform: `scale(0.3) ${r}` }, { opacity: 1, transform: `scale(1) ${r}` }];
      case 'swivel':
        return [{ opacity: 0, transform: `perspective(800px) rotateY(90deg) ${r}` }, { opacity: 1, transform: `perspective(800px) rotateY(0deg) ${r}` }];
      case 'bounce':
        return [
          { opacity: 0, transform: `translate(0px, -${el.y + el.h}px) ${r}` },
          { opacity: 1, transform: `translate(0px, 0px) ${r}`, offset: 0.55 },
          { transform: `translate(0px, -40px) ${r}`, offset: 0.72 },
          { transform: `translate(0px, 0px) ${r}`, offset: 0.86 },
          { transform: `translate(0px, -12px) ${r}`, offset: 0.93 },
          { transform: `translate(0px, 0px) ${r}` },
        ];
      default:
        return [{ opacity: 0 }, { opacity: 1 }];
    }
  };
  if (a.kind === 'entrance') {
    const kf = entrance();
    return { kf, opts: { ...base, easing: a.effect === 'bounce' ? 'ease-in' : base.easing, iterations: 1 } };
  }
  if (a.kind === 'exit') {
    const eff = { disappear: 'appear', flyOut: 'flyIn', floatOut: 'floatIn', shrinkTurn: 'growTurn' }[a.effect] ?? a.effect;
    const kf = [...animFrames({ ...a, kind: 'entrance', effect: eff }, el, W, H).kf].reverse();
    // offset 이 있는 키프레임 뒤집기
    const fixed = kf.map((k) => (k.offset != null ? { ...k, offset: 1 - (k.offset as number) } : k));
    return { kf: fixed, opts: { ...base, easing: 'ease-in', iterations: 1 } };
  }
  if (a.kind === 'emphasis') {
    switch (a.effect) {
      case 'pulse':
        return { kf: [{ transform: `scale(1) ${r}` }, { transform: `scale(1.08) ${r}` }, { transform: `scale(1) ${r}` }], opts: { ...base, fill: 'none' } };
      case 'colorPulse':
        return { kf: [{ filter: 'none' }, { filter: 'hue-rotate(160deg) saturate(1.6)' }, { filter: 'none' }], opts: { ...base, fill: 'none' } };
      case 'teeter':
        return {
          kf: [0, -6, 6, -6, 6, 0].map((d) => ({ transform: `rotate(${(el.rot || 0) + d}deg)` })),
          opts: { ...base, fill: 'none' },
        };
      case 'spin':
        return { kf: [{ transform: `${r}` }, { transform: `rotate(${(el.rot || 0) + 360}deg)` }], opts: { ...base, fill: 'none', easing: 'ease-in-out' } };
      case 'growShrink':
        return { kf: [{ transform: `scale(1) ${r}` }, { transform: `scale(1.5) ${r}` }], opts: base };
      case 'desaturate':
        return { kf: [{ filter: 'saturate(1)' }, { filter: 'saturate(0)' }], opts: base };
      case 'darken':
        return { kf: [{ filter: 'brightness(1)' }, { filter: 'brightness(0.55)' }], opts: base };
      case 'lighten':
        return { kf: [{ filter: 'brightness(1)' }, { filter: 'brightness(1.45)' }], opts: base };
      case 'transparency':
        return { kf: [{ opacity: el.opacity ?? 1 }, { opacity: 0.5 }], opts: base };
      case 'boldFlash':
        return { kf: [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }], opts: { ...base, fill: 'none' } };
      case 'wave':
        return {
          kf: [0, -10, 0, 10, 0].map((y) => ({ transform: `translate(0px, ${y}px) ${r}` })),
          opts: { ...base, fill: 'none' },
        };
    }
  }
  // 이동 경로
  const d = Math.min(W, H) * 0.25;
  let pts: [number, number][] = [];
  switch (a.effect) {
    case 'lines':
      pts = [[0, 0], dir === 'top' ? [0, -d] : dir === 'left' ? [-d, 0] : dir === 'right' ? [d, 0] : [0, d]];
      break;
    case 'arcs':
      pts = Array.from({ length: 11 }, (_, i) => {
        const t = (i / 10) * Math.PI;
        return [(-Math.cos(t) + 1) * d * 0.5, Math.sin(t) * d * 0.5] as [number, number];
      });
      break;
    case 'turns':
      pts = [[0, 0], [0, d * 0.6], [d * 0.15, d * 0.85], [d * 0.4, d]];
      break;
    case 'circle':
      pts = Array.from({ length: 25 }, (_, i) => {
        const t = (i / 24) * Math.PI * 2;
        return [Math.sin(t) * d * 0.5, (1 - Math.cos(t)) * d * 0.5] as [number, number];
      });
      break;
    case 'loop':
      pts = Array.from({ length: 33 }, (_, i) => {
        const t = (i / 32) * Math.PI * 2;
        return [Math.sin(t) * d * 0.6, Math.sin(t * 2) * d * 0.3] as [number, number];
      });
      break;
  }
  return { kf: pts.map(([x, y]) => ({ transform: `translate(${x}px, ${y}px) ${r}` })), opts: { ...base, easing: 'ease-in-out' } };
}

/* ------------------------------------------------------------ 화면 전환 키프레임 */

export interface TransitionFrames {
  /** 새 슬라이드 */
  next: Keyframe[];
  /** 이전 슬라이드 (없으면 그대로 두었다가 끝나면 제거) */
  prev?: Keyframe[];
  /** 이전 슬라이드를 위에 두기 */
  prevOnTop?: boolean;
  /** 원근 (3D) */
  perspective?: boolean;
  easing?: string;
}

export function transitionFrames(t: Transition, W: number, H: number): TransitionFrames | null {
  const dir = t.direction ?? (t.type === 'push' ? 'bottom' : t.type === 'wipe' ? 'right' : 'left');
  const off = (d: string, k = 1): string => {
    if (d === 'bottom') return `translate(0px, ${H * k}px)`;
    if (d === 'top') return `translate(0px, ${-H * k}px)`;
    if (d === 'left') return `translate(${-W * k}px, 0px)`;
    return `translate(${W * k}px, 0px)`;
  };
  const opp = (d: string) => ({ left: 'right', right: 'left', top: 'bottom', bottom: 'top' })[d] as string;
  switch (t.type) {
    case 'none':
    case 'cut':
      return null;
    case 'fade':
    case 'morph':
      return { next: [{ opacity: 0 }, { opacity: 1 }] };
    case 'dissolve':
      return { next: [{ opacity: 0, filter: 'blur(6px) contrast(1.4)' }, { opacity: 1, filter: 'blur(0px) contrast(1)' }] };
    case 'push':
      // 아래에서 밀어 올림 = 새 슬라이드가 아래에서
      return {
        next: [{ transform: off(dir) }, { transform: 'translate(0px,0px)' }],
        prev: [{ transform: 'translate(0px,0px)' }, { transform: off(opp(dir)) }],
        easing: 'cubic-bezier(.4,0,.2,1)',
      };
    case 'wipe': {
      const from = { right: 'inset(0 0 0 100%)', left: 'inset(0 100% 0 0)', top: 'inset(0 0 100% 0)', bottom: 'inset(100% 0 0 0)' }[dir];
      return { next: [{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }] };
    }
    case 'split':
      return { next: [{ clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0% 0 0% 0)' }] };
    case 'curtains':
      return {
        next: [{ opacity: 1 }, { opacity: 1 }],
        prev: [{ clipPath: 'inset(0 0 0 0)', transform: 'scale(1)' }, { clipPath: 'inset(0 50% 0 50%)', transform: 'scale(1.06)' }],
        prevOnTop: true,
      };
    case 'reveal':
      return {
        next: [{ opacity: 0, offset: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }],
        prev: [{ opacity: 1, transform: 'translate(0px,0px)' }, { opacity: 0, transform: off(dir === 'right' ? 'left' : 'right', 0.15), offset: 0.5 }, { opacity: 0 }],
        prevOnTop: true,
      };
    case 'cover':
      return { next: [{ transform: off(opp(dir)) }, { transform: 'translate(0px,0px)' }], easing: 'cubic-bezier(.4,0,.2,1)' };
    case 'uncover':
      return { next: [{ opacity: 1 }, { opacity: 1 }], prev: [{ transform: 'translate(0px,0px)' }, { transform: off(dir) }], prevOnTop: true, easing: 'cubic-bezier(.4,0,.2,1)' };
    case 'shape':
      return { next: [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: `circle(${Math.hypot(W, H) / 2 + 2}px at 50% 50%)` }] };
    case 'flash':
      return {
        next: [{ opacity: 0, filter: 'brightness(3)', offset: 0 }, { opacity: 1, filter: 'brightness(3)', offset: 0.35 }, { opacity: 1, filter: 'brightness(1)' }],
      };
    case 'zoom':
      return { next: [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1)' }], prev: [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.6)' }] };
    case 'flip': {
      const s = dir === 'right' ? -1 : 1;
      return {
        next: [{ transform: `rotateY(${90 * s}deg)`, offset: 0 }, { transform: `rotateY(${90 * s}deg)`, offset: 0.5 }, { transform: 'rotateY(0deg)' }],
        prev: [{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-90 * s}deg)`, offset: 0.5 }, { transform: `rotateY(${-90 * s}deg)` }],
        perspective: true,
      };
    }
    case 'cube': {
      const horiz = dir === 'left' || dir === 'right';
      const s = dir === 'left' || dir === 'top' ? 1 : -1;
      const ax = horiz ? 'Y' : 'X';
      const dist = (horiz ? W : H) / 2;
      const sign = horiz ? s : -s;
      return {
        next: [
          { transform: `translateZ(-${dist}px) rotate${ax}(${-90 * sign}deg) translateZ(${dist}px)` },
          { transform: `translateZ(-${dist}px) rotate${ax}(0deg) translateZ(${dist}px)` },
        ],
        prev: [
          { transform: `translateZ(-${dist}px) rotate${ax}(0deg) translateZ(${dist}px)` },
          { transform: `translateZ(-${dist}px) rotate${ax}(${90 * sign}deg) translateZ(${dist}px)` },
        ],
        perspective: true,
        easing: 'ease-in-out',
      };
    }
    case 'gallery': {
      const s = dir === 'right' ? -1 : 1;
      return {
        next: [{ transform: `translateX(${W * s}px) rotateY(${-40 * s}deg) scale(.8)` }, { transform: 'translateX(0px) rotateY(0deg) scale(1)' }],
        prev: [{ transform: 'translateX(0px) rotateY(0deg) scale(1)' }, { transform: `translateX(${-W * s}px) rotateY(${40 * s}deg) scale(.8)` }],
        perspective: true,
        easing: 'ease-in-out',
      };
    }
    case 'fallOver':
      return {
        next: [{ opacity: 1 }, { opacity: 1 }],
        prev: [{ transform: 'rotateX(0deg)', transformOrigin: '50% 100%', opacity: 1 }, { transform: 'rotateX(90deg)', transformOrigin: '50% 100%', opacity: 0.4 }],
        prevOnTop: true,
        perspective: true,
        easing: 'ease-in',
      };
    case 'clock':
      return {
        next: [
          { clipPath: 'polygon(50% 50%, 50% -50%, 50% -50%, 50% -50%, 50% -50%, 50% -50%)' },
          { clipPath: 'polygon(50% 50%, 50% -50%, 150% -50%, 150% 50%, 150% 50%, 150% 50%)', offset: 0.25 },
          { clipPath: 'polygon(50% 50%, 50% -50%, 150% -50%, 150% 150%, 150% 150%, 150% 150%)', offset: 0.5 },
          { clipPath: 'polygon(50% 50%, 50% -50%, 150% -50%, 150% 150%, -50% 150%, -50% 150%)', offset: 0.75 },
          { clipPath: 'polygon(50% 50%, 50% -50%, 150% -50%, 150% 150%, -50% 150%, -50% -50%)' },
        ],
        easing: 'linear',
      };
    default:
      return { next: [{ opacity: 0 }, { opacity: 1 }] };
  }
}
