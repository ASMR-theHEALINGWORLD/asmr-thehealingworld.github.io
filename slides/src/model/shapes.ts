import type { ShapeKind } from './types';

/** 도형 갤러리 (삽입 → 도형) */
export const SHAPE_GROUPS: { name: string; items: { kind: ShapeKind | 'line' | 'arrowLine' | 'doubleArrowLine' | 'elbow' | 'curve' | 'textbox'; label: string }[] }[] = [
  {
    name: '선',
    items: [
      { kind: 'line', label: '선' },
      { kind: 'arrowLine', label: '선 화살표' },
      { kind: 'doubleArrowLine', label: '양방향 화살표' },
      { kind: 'elbow', label: '연결선: 꺾임' },
      { kind: 'curve', label: '연결선: 곡선' },
    ],
  },
  {
    name: '사각형',
    items: [
      { kind: 'rect', label: '사각형' },
      { kind: 'roundRect', label: '사각형: 둥근 모서리' },
      { kind: 'snipRect', label: '사각형: 잘린 모서리' },
      { kind: 'plaque', label: '배지' },
      { kind: 'textbox', label: '텍스트 상자' },
    ],
  },
  {
    name: '기본 도형',
    items: [
      { kind: 'ellipse', label: '타원' },
      { kind: 'triangle', label: '이등변 삼각형' },
      { kind: 'rtTriangle', label: '직각 삼각형' },
      { kind: 'parallelogram', label: '평행 사변형' },
      { kind: 'trapezoid', label: '사다리꼴' },
      { kind: 'diamond', label: '다이아몬드' },
      { kind: 'pentagon', label: '오각형' },
      { kind: 'hexagon', label: '육각형' },
      { kind: 'heptagon', label: '칠각형' },
      { kind: 'octagon', label: '팔각형' },
      { kind: 'decagon', label: '십각형' },
      { kind: 'pie', label: '원형' },
      { kind: 'chord', label: '현' },
      { kind: 'teardrop', label: '눈물 방울' },
      { kind: 'frame', label: '액자' },
      { kind: 'halfFrame', label: '반액자' },
      { kind: 'corner', label: 'L 도형' },
      { kind: 'plus', label: '십자형' },
      { kind: 'can', label: '원통형' },
      { kind: 'cube', label: '정육면체' },
      { kind: 'donut', label: '도넛' },
      { kind: 'noSmoking', label: '금지 표시' },
      { kind: 'blockArc', label: '막힌 원호' },
      { kind: 'smiley', label: '웃는 얼굴' },
      { kind: 'heart', label: '하트' },
      { kind: 'lightning', label: '번개' },
      { kind: 'sun', label: '해' },
      { kind: 'moon', label: '달' },
      { kind: 'cloud', label: '구름' },
      { kind: 'arc', label: '원호' },
      { kind: 'bracketPair', label: '양쪽 대괄호' },
      { kind: 'bracePair', label: '양쪽 중괄호' },
      { kind: 'leftBracket', label: '왼쪽 대괄호' },
      { kind: 'rightBracket', label: '오른쪽 대괄호' },
      { kind: 'leftBrace', label: '왼쪽 중괄호' },
      { kind: 'rightBrace', label: '오른쪽 중괄호' },
    ],
  },
  {
    name: '블록 화살표',
    items: [
      { kind: 'rightArrow', label: '화살표: 오른쪽' },
      { kind: 'leftArrow', label: '화살표: 왼쪽' },
      { kind: 'upArrow', label: '화살표: 위쪽' },
      { kind: 'downArrow', label: '화살표: 아래쪽' },
      { kind: 'leftRightArrow', label: '화살표: 왼쪽/오른쪽' },
      { kind: 'upDownArrow', label: '화살표: 위쪽/아래쪽' },
      { kind: 'quadArrow', label: '화살표: 상하좌우' },
      { kind: 'notchedRightArrow', label: '화살표: 톱니 모양의 오른쪽' },
      { kind: 'stripedRightArrow', label: '화살표: 줄무늬가 있는 오른쪽' },
      { kind: 'uturnArrow', label: '화살표: U자형' },
      { kind: 'homePlate', label: '화살표: 오각형' },
      { kind: 'chevron', label: '화살표: 갈매기형 수장' },
    ],
  },
  {
    name: '수식 도형',
    items: [
      { kind: 'mathPlus', label: '더하기 기호' },
      { kind: 'mathMinus', label: '빼기 기호' },
      { kind: 'mathMultiply', label: '곱하기 기호' },
      { kind: 'mathDivide', label: '나누기 기호' },
      { kind: 'mathEqual', label: '등호' },
      { kind: 'mathNotEqual', label: '같지 않음' },
    ],
  },
  {
    name: '순서도',
    items: [
      { kind: 'flowChartProcess', label: '순서도: 처리' },
      { kind: 'flowChartAlternateProcess', label: '순서도: 대체 처리' },
      { kind: 'flowChartDecision', label: '순서도: 판단' },
      { kind: 'flowChartInputOutput', label: '순서도: 데이터' },
      { kind: 'flowChartPredefinedProcess', label: '순서도: 미리 정의된 처리' },
      { kind: 'flowChartDocument', label: '순서도: 문서' },
      { kind: 'flowChartTerminator', label: '순서도: 수행의 시작/종료' },
      { kind: 'flowChartPreparation', label: '순서도: 준비' },
      { kind: 'flowChartManualInput', label: '순서도: 수동 입력' },
      { kind: 'flowChartConnector', label: '순서도: 연결자' },
      { kind: 'flowChartMagneticDisk', label: '순서도: 자기 디스크' },
      { kind: 'flowChartDelay', label: '순서도: 지연' },
      { kind: 'flowChartMerge', label: '순서도: 병합' },
      { kind: 'flowChartExtract', label: '순서도: 추출' },
    ],
  },
  {
    name: '별 및 현수막',
    items: [
      { kind: 'star4', label: '별: 꼭짓점 4개' },
      { kind: 'star5', label: '별: 꼭짓점 5개' },
      { kind: 'star6', label: '별: 꼭짓점 6개' },
      { kind: 'star8', label: '별: 꼭짓점 8개' },
      { kind: 'star12', label: '별: 꼭짓점 12개' },
      { kind: 'ribbon', label: '리본' },
      { kind: 'wave', label: '물결' },
      { kind: 'doubleWave', label: '이중 물결' },
    ],
  },
  {
    name: '설명선',
    items: [
      { kind: 'wedgeRectCallout', label: '말풍선: 사각형' },
      { kind: 'wedgeRoundRectCallout', label: '말풍선: 모서리가 둥근 사각형' },
      { kind: 'wedgeEllipseCallout', label: '말풍선: 타원형' },
      { kind: 'cloudCallout', label: '생각 풍선: 구름 모양' },
    ],
  },
];

export const SHAPE_LABEL: Record<string, string> = Object.fromEntries(
  SHAPE_GROUPS.flatMap((g) => g.items.map((i) => [i.kind, i.label])),
);

/* -------------------------------------------------------------- 경로 생성 */

type P = [number, number];
const poly = (pts: P[]) => 'M' + pts.map((p) => `${r(p[0])},${r(p[1])}`).join(' L') + ' Z';
const r = (n: number) => Math.round(n * 100) / 100;

function regular(n: number, w: number, h: number, rotate = -Math.PI / 2): string {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = rotate + (i * 2 * Math.PI) / n;
    pts.push([w / 2 + (Math.cos(a) * w) / 2, h / 2 + (Math.sin(a) * h) / 2]);
  }
  return poly(pts);
}

function star(n: number, w: number, h: number, inner: number): string {
  const pts: P[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const k = i % 2 === 0 ? 1 : inner;
    pts.push([w / 2 + (Math.cos(a) * w * k) / 2, h / 2 + (Math.sin(a) * h * k) / 2]);
  }
  return poly(pts);
}

const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${r(cx - rx)},${r(cy)} A${r(rx)},${r(ry)} 0 1,0 ${r(cx + rx)},${r(cy)} A${r(rx)},${r(ry)} 0 1,0 ${r(cx - rx)},${r(cy)} Z`;

const ellipseRev = (cx: number, cy: number, rx: number, ry: number) =>
  `M${r(cx - rx)},${r(cy)} A${r(rx)},${r(ry)} 0 1,1 ${r(cx + rx)},${r(cy)} A${r(rx)},${r(ry)} 0 1,1 ${r(cx - rx)},${r(cy)} Z`;

function roundRect(x: number, y: number, w: number, h: number, rad: number) {
  const k = Math.max(0, Math.min(rad, w / 2, h / 2));
  return `M${r(x + k)},${r(y)} H${r(x + w - k)} A${r(k)},${r(k)} 0 0 1 ${r(x + w)},${r(y + k)} V${r(y + h - k)} A${r(k)},${r(k)} 0 0 1 ${r(x + w - k)},${r(y + h)} H${r(x + k)} A${r(k)},${r(k)} 0 0 1 ${r(x)},${r(y + h - k)} V${r(y + k)} A${r(k)},${r(k)} 0 0 1 ${r(x + k)},${r(y)} Z`;
}

function arcPath(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) {
  const x0 = cx + rx * Math.cos(a0);
  const y0 = cy + ry * Math.sin(a0);
  const x1 = cx + rx * Math.cos(a1);
  const y1 = cy + ry * Math.sin(a1);
  let d = a1 - a0;
  while (d < 0) d += Math.PI * 2;
  return { x0, y0, x1, y1, large: d > Math.PI ? 1 : 0 };
}

export interface ShapeGeom {
  /** 채우기 경로 */
  d: string;
  /** 채우지 않고 선만 그리는 경로 (원호, 괄호 등) */
  open?: boolean;
  /** 추가 장식 선 (원통 윗면, 정육면체 모서리 등) */
  extra?: string;
}

/** 기본 조정값 */
export const DEFAULT_ADJ: Partial<Record<ShapeKind, number>> = {
  roundRect: 0.18,
  snipRect: 0.18,
  parallelogram: 0.25,
  trapezoid: 0.25,
  donut: 0.25,
  frame: 0.12,
  rightArrow: 0.5,
  leftArrow: 0.5,
  upArrow: 0.5,
  downArrow: 0.5,
  chevron: 0.5,
  homePlate: 0.5,
  can: 0.25,
  cube: 0.25,
  plus: 0.25,
  star5: 0.38,
  blockArc: 0.25,
};

export function shapeGeom(kind: ShapeKind, w: number, h: number, adjIn?: number[]): ShapeGeom {
  const a = adjIn?.[0] ?? DEFAULT_ADJ[kind] ?? 0.25;
  const m = Math.min(w, h);
  switch (kind) {
    case 'rect':
    case 'flowChartProcess':
      return { d: `M0,0 H${r(w)} V${r(h)} H0 Z` };
    case 'roundRect':
      return { d: roundRect(0, 0, w, h, (a * m)) };
    case 'flowChartAlternateProcess':
      return { d: roundRect(0, 0, w, h, m * 0.17) };
    case 'flowChartTerminator':
      return { d: roundRect(0, 0, w, h, m / 2) };
    case 'snipRect': {
      const k = a * m;
      return { d: poly([[0, 0], [w - k, 0], [w, k], [w, h], [0, h]]) };
    }
    case 'plaque': {
      const k = m * 0.16;
      return { d: `M${k},0 H${w - k} A${k},${k} 0 0 0 ${w},${k} V${h - k} A${k},${k} 0 0 0 ${w - k},${h} H${k} A${k},${k} 0 0 0 0,${h - k} V${k} A${k},${k} 0 0 0 ${k},0 Z` };
    }
    case 'ellipse':
    case 'flowChartConnector':
      return { d: ellipse(w / 2, h / 2, w / 2, h / 2) };
    case 'triangle':
      return { d: poly([[w / 2, 0], [w, h], [0, h]]) };
    case 'rtTriangle':
      return { d: poly([[0, 0], [w, h], [0, h]]) };
    case 'diamond':
    case 'flowChartDecision':
      return { d: poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]) };
    case 'parallelogram':
    case 'flowChartInputOutput': {
      const k = (kind === 'parallelogram' ? a : 0.2) * w;
      return { d: poly([[k, 0], [w, 0], [w - k, h], [0, h]]) };
    }
    case 'trapezoid': {
      const k = a * w;
      return { d: poly([[k, 0], [w - k, 0], [w, h], [0, h]]) };
    }
    case 'pentagon':
      return { d: regular(5, w, h) };
    case 'hexagon':
      return { d: poly([[w * 0.25, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [w * 0.25, h], [0, h / 2]]) };
    case 'flowChartPreparation':
      return { d: poly([[w * 0.2, 0], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [w * 0.2, h], [0, h / 2]]) };
    case 'heptagon':
      return { d: regular(7, w, h) };
    case 'octagon': {
      const k = m * 0.29;
      return { d: poly([[k, 0], [w - k, 0], [w, k], [w, h - k], [w - k, h], [k, h], [0, h - k], [0, k]]) };
    }
    case 'decagon':
      return { d: regular(10, w, h, 0) };
    case 'star4':
      return { d: star(4, w, h, 0.25) };
    case 'star5':
      return { d: star(5, w, h, a) };
    case 'star6':
      return { d: star(6, w, h, 0.55) };
    case 'star8':
      return { d: star(8, w, h, 0.7) };
    case 'star12':
      return { d: star(12, w, h, 0.75) };
    case 'plus':
    case 'mathPlus': {
      const k = kind === 'plus' ? a : 0.12;
      const tx = kind === 'plus' ? w * k : w / 2 - m * k;
      const ty = kind === 'plus' ? h * k : h / 2 - m * k;
      const mx = kind === 'mathPlus' ? w * 0.12 : 0;
      const my = kind === 'mathPlus' ? h * 0.12 : 0;
      return {
        d: poly([
          [tx, my], [w - tx, my], [w - tx, ty], [w - mx, ty], [w - mx, h - ty], [w - tx, h - ty],
          [w - tx, h - my], [tx, h - my], [tx, h - ty], [mx, h - ty], [mx, ty], [tx, ty],
        ]),
      };
    }
    case 'cross':
    case 'mathMultiply': {
      const t = m * 0.12;
      const cx = w / 2, cy = h / 2;
      const pts: P[] = [];
      const L = m * 0.42;
      for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + (i * Math.PI) / 2;
        const ux = Math.cos(ang), uy = Math.sin(ang);
        const px = -uy, py = ux;
        pts.push([cx + ux * L - px * t, cy + uy * L - py * t]);
        pts.push([cx + ux * L + px * t, cy + uy * L + py * t]);
        const ang2 = ang + Math.PI / 4;
        pts.push([cx + Math.cos(ang2) * t * 1.414, cy + Math.sin(ang2) * t * 1.414]);
      }
      return { d: poly(pts) };
    }
    case 'mathMinus':
      return { d: poly([[w * 0.12, h * 0.38], [w * 0.88, h * 0.38], [w * 0.88, h * 0.62], [w * 0.12, h * 0.62]]) };
    case 'mathEqual':
      return {
        d:
          poly([[w * 0.12, h * 0.2], [w * 0.88, h * 0.2], [w * 0.88, h * 0.42], [w * 0.12, h * 0.42]]) +
          poly([[w * 0.12, h * 0.58], [w * 0.88, h * 0.58], [w * 0.88, h * 0.8], [w * 0.12, h * 0.8]]),
      };
    case 'mathNotEqual':
      return {
        d:
          poly([[w * 0.12, h * 0.2], [w * 0.88, h * 0.2], [w * 0.88, h * 0.4], [w * 0.12, h * 0.4]]) +
          poly([[w * 0.12, h * 0.6], [w * 0.88, h * 0.6], [w * 0.88, h * 0.8], [w * 0.12, h * 0.8]]) +
          poly([[w * 0.58, h * 0.05], [w * 0.68, h * 0.1], [w * 0.42, h * 0.95], [w * 0.32, h * 0.9]]),
      };
    case 'mathDivide':
      return {
        d:
          poly([[w * 0.12, h * 0.4], [w * 0.88, h * 0.4], [w * 0.88, h * 0.6], [w * 0.12, h * 0.6]]) +
          ellipse(w / 2, h * 0.2, m * 0.1, m * 0.1) +
          ellipse(w / 2, h * 0.8, m * 0.1, m * 0.1),
      };
    case 'donut': {
      const t = a * m;
      return { d: ellipse(w / 2, h / 2, w / 2, h / 2) + ellipseRev(w / 2, h / 2, w / 2 - t, h / 2 - t) };
    }
    case 'noSmoking': {
      const t = m * 0.18;
      const rx = w / 2 - t, ry = h / 2 - t;
      const s1 = arcPath(w / 2, h / 2, rx, ry, Math.PI * 1.25 + 0.25, Math.PI * 0.25 - 0.25);
      const s2 = arcPath(w / 2, h / 2, rx, ry, Math.PI * 0.25 + 0.25, Math.PI * 1.25 - 0.25);
      return {
        d:
          ellipse(w / 2, h / 2, w / 2, h / 2) +
          `M${r(s1.x0)},${r(s1.y0)} A${r(rx)},${r(ry)} 0 0,0 ${r(s1.x1)},${r(s1.y1)} Z` +
          `M${r(s2.x0)},${r(s2.y0)} A${r(rx)},${r(ry)} 0 0,0 ${r(s2.x1)},${r(s2.y1)} Z`,
      };
    }
    case 'blockArc': {
      const t = a * m;
      const cx = w / 2, cy = h / 2;
      return {
        d: `M0,${cy} A${cx},${cy} 0 0,1 ${w},${cy} L${w - t},${cy} A${cx - t},${cy - t} 0 0,0 ${t},${cy} Z`,
      };
    }
    case 'pie': {
      const s = arcPath(w / 2, h / 2, w / 2, h / 2, 0, -Math.PI / 2);
      return { d: `M${w / 2},${h / 2} L${r(s.x0)},${r(s.y0)} A${w / 2},${h / 2} 0 1,1 ${r(s.x1)},${r(s.y1)} Z` };
    }
    case 'chord': {
      const s = arcPath(w / 2, h / 2, w / 2, h / 2, Math.PI * 0.25, -Math.PI * 0.75);
      return { d: `M${r(s.x0)},${r(s.y0)} A${w / 2},${h / 2} 0 1,1 ${r(s.x1)},${r(s.y1)} Z` };
    }
    case 'arc': {
      return { d: `M${w / 2},0 A${w / 2},${h / 2} 0 0,1 ${w},${h / 2}`, open: true };
    }
    case 'teardrop':
      return { d: `M${w / 2},${h} A${w / 2},${h / 2} 0 0,1 0,${h / 2} A${w / 2},${h / 2} 0 0,1 ${w / 2},0 H${w} V${h / 2} A${w / 2},${h / 2} 0 0,1 ${w / 2},${h} Z` };
    case 'frame': {
      const t = a * m;
      return { d: `M0,0 H${w} V${h} H0 Z M${t},${t} V${h - t} H${w - t} V${t} Z` };
    }
    case 'halfFrame': {
      const t = m * 0.33 * 0.5;
      return { d: poly([[0, 0], [w, 0], [w - t * (w / h), t], [t, t], [t, h - t * (h / w)], [0, h]]) };
    }
    case 'corner': {
      const t = m * 0.5;
      return { d: poly([[0, 0], [t, 0], [t, h - t], [w, h - t], [w, h], [0, h]]) };
    }
    case 'can': {
      const ry = (a * m) / 2;
      return {
        d: `M0,${ry} A${w / 2},${ry} 0 0,1 ${w},${ry} V${h - ry} A${w / 2},${ry} 0 0,1 0,${h - ry} Z`,
        extra: `M0,${ry} A${w / 2},${ry} 0 0,0 ${w},${ry}`,
      };
    }
    case 'flowChartMagneticDisk': {
      const ry = h * 0.15;
      return {
        d: `M0,${ry} A${w / 2},${ry} 0 0,1 ${w},${ry} V${h - ry} A${w / 2},${ry} 0 0,1 0,${h - ry} Z`,
        extra: `M0,${ry} A${w / 2},${ry} 0 0,0 ${w},${ry}`,
      };
    }
    case 'cube': {
      const k = a * m;
      return {
        d: poly([[k, 0], [w, 0], [w, h - k], [w - k, h], [0, h], [0, k]]),
        extra: `M0,${k} H${w - k} L${w},0 M${w - k},${k} V${h}`,
      };
    }
    case 'heart':
      return {
        d: `M${w / 2},${h * 0.25} C${w / 2},${h * 0.05} ${w * 0.15},${-h * 0.05} ${w * 0.02},${h * 0.22} C${-w * 0.08},${h * 0.48} ${w * 0.25},${h * 0.7} ${w / 2},${h} C${w * 0.75},${h * 0.7} ${w * 1.08},${h * 0.48} ${w * 0.98},${h * 0.22} C${w * 0.85},${-h * 0.05} ${w / 2},${h * 0.05} ${w / 2},${h * 0.25} Z`,
      };
    case 'lightning':
      return {
        d: poly([[w * 0.39, 0], [w * 0.63, h * 0.3], [w * 0.53, h * 0.35], [w * 0.8, h * 0.6], [w * 0.7, h * 0.65], [w, h], [w * 0.45, h * 0.72], [w * 0.57, h * 0.66], [w * 0.2, h * 0.43], [w * 0.33, h * 0.37], [0, h * 0.17]]),
      };
    case 'sun': {
      const pts: string[] = [];
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const c = Math.cos(ang), s = Math.sin(ang);
        const tip: P = [w / 2 + (c * w) / 2, h / 2 + (s * h) / 2];
        const b1: P = [w / 2 + Math.cos(ang - 0.18) * w * 0.33, h / 2 + Math.sin(ang - 0.18) * h * 0.33];
        const b2: P = [w / 2 + Math.cos(ang + 0.18) * w * 0.33, h / 2 + Math.sin(ang + 0.18) * h * 0.33];
        pts.push(poly([b1, tip, b2]));
      }
      return { d: ellipse(w / 2, h / 2, w * 0.25, h * 0.25) + pts.join('') };
    }
    case 'moon':
      return { d: `M${w},0 A${w},${h / 2} 0 0,0 ${w},${h} A${w * 0.55},${h / 2} 0 0,1 ${w},0 Z` };
    case 'cloud':
    case 'cloudCallout': {
      const d =
        `M${w * 0.2},${h * 0.85} C${-w * 0.05},${h * 0.85} ${-w * 0.03},${h * 0.48} ${w * 0.14},${h * 0.45} ` +
        `C${w * 0.08},${h * 0.18} ${w * 0.36},${h * 0.05} ${w * 0.45},${h * 0.2} ` +
        `C${w * 0.52},${-h * 0.02} ${w * 0.8},${h * 0.0} ${w * 0.78},${h * 0.25} ` +
        `C${w * 1.02},${h * 0.22} ${w * 1.05},${h * 0.58} ${w * 0.88},${h * 0.62} ` +
        `C${w * 0.98},${h * 0.85} ${w * 0.72},${h * 0.98} ${w * 0.62},${h * 0.85} ` +
        `C${w * 0.5},${h * 1.0} ${w * 0.27},${h * 1.0} ${w * 0.2},${h * 0.85} Z`;
      if (kind === 'cloudCallout')
        return { d: d + ellipse(w * 0.12, h * 1.02, m * 0.05, m * 0.05) + ellipse(w * 0.04, h * 1.12, m * 0.03, m * 0.03) };
      return { d };
    }
    case 'smiley':
      return {
        d: ellipse(w / 2, h / 2, w / 2, h / 2),
        extra:
          ellipse(w * 0.35, h * 0.38, m * 0.05, m * 0.05) +
          ellipse(w * 0.65, h * 0.38, m * 0.05, m * 0.05) +
          `M${w * 0.28},${h * 0.65} Q${w / 2},${h * 0.85} ${w * 0.72},${h * 0.65}`,
      };
    case 'rightArrow': {
      const head = Math.min(w, h * a * 2);
      const t = h * 0.25;
      return { d: poly([[0, t], [w - head, t], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h - t], [0, h - t]]) };
    }
    case 'leftArrow': {
      const head = Math.min(w, h * a * 2);
      const t = h * 0.25;
      return { d: poly([[w, t], [head, t], [head, 0], [0, h / 2], [head, h], [head, h - t], [w, h - t]]) };
    }
    case 'upArrow': {
      const head = Math.min(h, w * a * 2);
      const t = w * 0.25;
      return { d: poly([[t, h], [t, head], [0, head], [w / 2, 0], [w, head], [w - t, head], [w - t, h]]) };
    }
    case 'downArrow': {
      const head = Math.min(h, w * a * 2);
      const t = w * 0.25;
      return { d: poly([[t, 0], [t, h - head], [0, h - head], [w / 2, h], [w, h - head], [w - t, h - head], [w - t, 0]]) };
    }
    case 'leftRightArrow': {
      const head = Math.min(w / 2, h * 0.5);
      const t = h * 0.25;
      return { d: poly([[0, h / 2], [head, 0], [head, t], [w - head, t], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h - t], [head, h - t], [head, h]]) };
    }
    case 'upDownArrow': {
      const head = Math.min(h / 2, w * 0.5);
      const t = w * 0.25;
      return { d: poly([[w / 2, 0], [w, head], [w - t, head], [w - t, h - head], [w, h - head], [w / 2, h], [0, h - head], [t, h - head], [t, head], [0, head]]) };
    }
    case 'quadArrow': {
      const hd = m * 0.22, t = m * 0.08, hw = m * 0.16;
      const cx = w / 2, cy = h / 2;
      return {
        d: poly([
          [cx, 0], [cx + hw, hd], [cx + t, hd], [cx + t, cy - t], [w - hd, cy - t], [w - hd, cy - hw], [w, cy],
          [w - hd, cy + hw], [w - hd, cy + t], [cx + t, cy + t], [cx + t, h - hd], [cx + hw, h - hd], [cx, h],
          [cx - hw, h - hd], [cx - t, h - hd], [cx - t, cy + t], [hd, cy + t], [hd, cy + hw], [0, cy],
          [hd, cy - hw], [hd, cy - t], [cx - t, cy - t], [cx - t, hd], [cx - hw, hd],
        ]),
      };
    }
    case 'notchedRightArrow': {
      const head = Math.min(w, h * 0.5);
      const t = h * 0.25;
      return { d: poly([[0, t], [w - head, t], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h - t], [0, h - t], [head * 0.4, h / 2]]) };
    }
    case 'stripedRightArrow': {
      const head = Math.min(w, h * 0.5);
      const t = h * 0.25;
      const s = w * 0.04;
      return {
        d:
          poly([[s * 3.5, t], [w - head, t], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h - t], [s * 3.5, h - t]]) +
          poly([[0, t], [s, t], [s, h - t], [0, h - t]]) +
          poly([[s * 1.8, t], [s * 2.6, t], [s * 2.6, h - t], [s * 1.8, h - t]]),
      };
    }
    case 'uturnArrow': {
      const t = m * 0.25;
      const hd = m * 0.25;
      const R = (w - hd) / 2;
      return {
        d: `M0,${h} V${R} A${R},${R} 0 0,1 ${2 * R},${R} V${h * 0.6} H${2 * R + hd / 2} L${2 * R - t / 2},${h * 0.6 + hd * 1.2} L${2 * R - t - hd / 2 - t / 2 + t},${h * 0.6} H${2 * R - t} V${R} A${R - t},${R - t} 0 0,0 ${t},${R} V${h} Z`,
      };
    }
    case 'homePlate': {
      const k = Math.min(w, h * a);
      return { d: poly([[0, 0], [w - k, 0], [w, h / 2], [w - k, h], [0, h]]) };
    }
    case 'chevron': {
      const k = Math.min(w / 2, h * a);
      return { d: poly([[0, 0], [w - k, 0], [w, h / 2], [w - k, h], [0, h], [k, h / 2]]) };
    }
    case 'wedgeRectCallout':
      return { d: poly([[0, 0], [w, 0], [w, h * 0.8], [w * 0.42, h * 0.8], [w * 0.2, h * 1.12], [w * 0.25, h * 0.8], [0, h * 0.8]]) };
    case 'wedgeRoundRectCallout': {
      const k = Math.min(w, h * 0.8) * 0.16;
      const hb = h * 0.8;
      return {
        d: `M${k},0 H${w - k} A${k},${k} 0 0 1 ${w},${k} V${hb - k} A${k},${k} 0 0 1 ${w - k},${hb} H${w * 0.42} L${w * 0.2},${h * 1.12} L${w * 0.25},${hb} H${k} A${k},${k} 0 0 1 0,${hb - k} V${k} A${k},${k} 0 0 1 ${k},0 Z`,
      };
    }
    case 'wedgeEllipseCallout': {
      const cx = w / 2, cy = h * 0.42, rx = w / 2, ry = h * 0.42;
      const s = arcPath(cx, cy, rx, ry, Math.PI * 0.62, Math.PI * 0.72);
      return { d: `M${r(s.x0)},${r(s.y0)} L${w * 0.18},${h * 1.1} L${r(s.x1)},${r(s.y1)} A${rx},${ry} 0 1,1 ${r(s.x0)},${r(s.y0)} Z` };
    }
    case 'flowChartDocument':
      return { d: `M0,0 H${w} V${h * 0.83} C${w * 0.75},${h * 0.65} ${w * 0.5},${h * 1.12} 0,${h * 0.9} Z` };
    case 'flowChartPredefinedProcess':
      return { d: `M0,0 H${w} V${h} H0 Z`, extra: `M${w * 0.12},0 V${h} M${w * 0.88},0 V${h}` };
    case 'flowChartManualInput':
      return { d: poly([[0, h * 0.2], [w, 0], [w, h], [0, h]]) };
    case 'flowChartDelay':
      return { d: `M0,0 H${w / 2} A${w / 2},${h / 2} 0 0,1 ${w / 2},${h} H0 Z` };
    case 'flowChartMerge':
      return { d: poly([[0, 0], [w, 0], [w / 2, h]]) };
    case 'flowChartExtract':
      return { d: poly([[w / 2, 0], [w, h], [0, h]]) };
    case 'ribbon': {
      const e = w * 0.12;
      return {
        d: poly([[0, h * 0.25], [w * 0.2, h * 0.25], [w * 0.2, 0], [w * 0.8, 0], [w * 0.8, h * 0.25], [w, h * 0.25], [w - e, h * 0.55], [w, h * 0.85], [w * 0.8, h * 0.85], [w * 0.8, h * 0.6], [w * 0.2, h * 0.6], [w * 0.2, h * 0.85], [0, h * 0.85], [e, h * 0.55]]),
        extra: `M${w * 0.2},${h * 0.6} V${h * 0.25} M${w * 0.8},${h * 0.6} V${h * 0.25}`,
      };
    }
    case 'wave':
      return { d: `M0,${h * 0.12} C${w * 0.35},${-h * 0.15} ${w * 0.65},${h * 0.4} ${w},${h * 0.12} V${h * 0.88} C${w * 0.65},${h * 1.15} ${w * 0.35},${h * 0.6} 0,${h * 0.88} Z` };
    case 'doubleWave':
      return {
        d: `M0,${h * 0.1} C${w * 0.17},${-h * 0.05} ${w * 0.33},${h * 0.25} ${w * 0.5},${h * 0.1} C${w * 0.67},${-h * 0.05} ${w * 0.83},${h * 0.25} ${w},${h * 0.1} V${h * 0.9} C${w * 0.83},${h * 1.05} ${w * 0.67},${h * 0.75} ${w * 0.5},${h * 0.9} C${w * 0.33},${h * 1.05} ${w * 0.17},${h * 0.75} 0,${h * 0.9} Z`,
      };
    case 'bracketPair': {
      const k = m * 0.16;
      return { d: `M${k},${h} A${k},${k} 0 0 1 0,${h - k} V${k} A${k},${k} 0 0 1 ${k},0 M${w - k},0 A${k},${k} 0 0 1 ${w},${k} V${h - k} A${k},${k} 0 0 1 ${w - k},${h}`, open: true };
    }
    case 'bracePair': {
      const k = m * 0.08;
      return {
        d: `M${k * 2},${h} Q${k},${h} ${k},${h - k} V${h / 2 + k} Q${k},${h / 2} 0,${h / 2} Q${k},${h / 2} ${k},${h / 2 - k} V${k} Q${k},0 ${k * 2},0 M${w - k * 2},0 Q${w - k},0 ${w - k},${k} V${h / 2 - k} Q${w - k},${h / 2} ${w},${h / 2} Q${w - k},${h / 2} ${w - k},${h / 2 + k} V${h - k} Q${w - k},${h} ${w - k * 2},${h}`,
        open: true,
      };
    }
    case 'leftBracket': {
      const k = Math.min(w, h * 0.1);
      return { d: `M${w},${h} A${w},${k} 0 0 1 0,${h - k} V${k} A${w},${k} 0 0 1 ${w},0`, open: true };
    }
    case 'rightBracket': {
      const k = Math.min(w, h * 0.1);
      return { d: `M0,0 A${w},${k} 0 0 1 ${w},${k} V${h - k} A${w},${k} 0 0 1 0,${h}`, open: true };
    }
    case 'leftBrace': {
      const k = Math.min(h * 0.08, w);
      return { d: `M${w},${h} Q${w / 2},${h} ${w / 2},${h - k} V${h / 2 + k} Q${w / 2},${h / 2} 0,${h / 2} Q${w / 2},${h / 2} ${w / 2},${h / 2 - k} V${k} Q${w / 2},0 ${w},0`, open: true };
    }
    case 'rightBrace': {
      const k = Math.min(h * 0.08, w);
      return { d: `M0,0 Q${w / 2},0 ${w / 2},${k} V${h / 2 - k} Q${w / 2},${h / 2} ${w},${h / 2} Q${w / 2},${h / 2} ${w / 2},${h / 2 + k} V${h - k} Q${w / 2},${h} 0,${h}`, open: true };
    }
    default:
      return { d: `M0,0 H${w} V${h} H0 Z` };
  }
}

/** 텍스트가 들어갈 영역 (도형 안쪽 비율) */
export function textRect(kind: ShapeKind, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const k = (fx: number, fy: number) => ({ x: w * fx, y: h * fy, w: w * (1 - fx * 2), h: h * (1 - fy * 2) });
  switch (kind) {
    case 'ellipse':
    case 'flowChartConnector':
    case 'smiley':
      return k(0.146, 0.146);
    case 'diamond':
    case 'flowChartDecision':
      return k(0.25, 0.25);
    case 'triangle':
      return { x: w * 0.25, y: h * 0.5, w: w * 0.5, h: h * 0.5 };
    case 'rtTriangle':
      return { x: w * 0.08, y: h * 0.5, w: w * 0.5, h: h * 0.42 };
    case 'star5':
    case 'star6':
    case 'star4':
      return k(0.3, 0.3);
    case 'wedgeRectCallout':
    case 'wedgeRoundRectCallout':
      return { x: 0, y: 0, w, h: h * 0.8 };
    case 'wedgeEllipseCallout':
      return { x: w * 0.146, y: h * 0.12, w: w * 0.708, h: h * 0.6 };
    case 'cloud':
    case 'cloudCallout':
      return k(0.15, 0.2);
    case 'heart':
      return k(0.2, 0.2);
    case 'can':
      return { x: 0, y: h * 0.2, w, h: h * 0.75 };
    case 'cube':
      return { x: 0, y: Math.min(w, h) * 0.25, w: w - Math.min(w, h) * 0.25, h: h - Math.min(w, h) * 0.25 };
    case 'flowChartDocument':
      return { x: 0, y: 0, w, h: h * 0.8 };
    case 'hexagon':
    case 'octagon':
      return k(0.15, 0.1);
    case 'pentagon':
      return { x: w * 0.18, y: h * 0.25, w: w * 0.64, h: h * 0.65 };
    case 'chevron':
    case 'homePlate':
      return { x: w * 0.1, y: 0, w: w * 0.7, h };
    case 'parallelogram':
    case 'trapezoid':
    case 'flowChartInputOutput':
      return k(0.18, 0);
    default:
      return { x: 0, y: 0, w, h };
  }
}

export const DASH_ARRAY: Record<string, (w: number) => string | undefined> = {
  solid: () => undefined,
  dash: (w) => `${w * 4} ${w * 3}`,
  dot: (w) => `${w} ${w * 2}`,
  dashDot: (w) => `${w * 4} ${w * 2} ${w} ${w * 2}`,
  longDash: (w) => `${w * 8} ${w * 3}`,
  longDashDot: (w) => `${w * 8} ${w * 3} ${w} ${w * 3}`,
};
