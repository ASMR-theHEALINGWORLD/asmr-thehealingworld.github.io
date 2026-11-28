/**
 * 프레젠테이션 문서 모델.
 * 좌표·크기 단위는 모두 pt(포인트). 16:9 기본 슬라이드는 960 × 540pt (= 13.333in × 7.5in, PowerPoint 와 동일).
 * 1pt = 12700 EMU (PPTX), 1in = 72pt.
 */

export type Color = string; // CSS 색 (#rrggbb 또는 rgba(...))

export interface GradientStop {
  pos: number; // 0~100 (%)
  color: Color;
}

export type Fill =
  | { type: 'none' }
  | { type: 'solid'; color: Color }
  | { type: 'gradient'; kind: 'linear' | 'radial'; angle: number; stops: GradientStop[] }
  | { type: 'image'; src: string; mode: 'stretch' | 'tile' };

export type DashStyle = 'solid' | 'dash' | 'dot' | 'dashDot' | 'longDash' | 'longDashDot';
export type ArrowHead = 'none' | 'triangle' | 'arrow' | 'stealth' | 'diamond' | 'oval';

export interface Stroke {
  color: Color;
  width: number; // pt
  dash: DashStyle;
}

export interface Shadow {
  color: Color; // rgba 권장
  blur: number;
  dx: number;
  dy: number;
}

/** 텍스트 본문. html 은 contentEditable 이 만든 서식 있는 HTML (<div>/<p>/<ul>/<ol>/<span style> 등). */
export interface TextBody {
  html: string;
  vAlign: 'top' | 'middle' | 'bottom';
  /** 안쪽 여백 pt [왼, 위, 오른, 아래] */
  inset: [number, number, number, number];
  /** none: 그대로, resize: 텍스트에 맞게 도형 높이 자동 조절, shrink: 넘치면 글자 축소 */
  autofit: 'none' | 'resize' | 'shrink';
  wrap: boolean;
  /** 기본(문단 전체) 서식. 인라인 span 이 덮어쓸 수 있음 */
  fontFamily: string; // '' = 테마 본문 글꼴
  fontSize: number; // pt
  color: Color; // '' = 테마 텍스트 색
  bold?: boolean;
  italic?: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  lineHeight: number; // 배수 (1.0, 1.15, 1.5 …)
  paraSpaceBefore?: number; // pt
  paraSpaceAfter?: number; // pt
  letterSpacing?: number; // pt
  columns?: number;
  /** 세로 쓰기 등 */
  direction?: 'horizontal' | 'vertical' | 'rotate270';
}

export type ShapeKind =
  | 'rect'
  | 'roundRect'
  | 'snipRect'
  | 'ellipse'
  | 'triangle'
  | 'rtTriangle'
  | 'diamond'
  | 'parallelogram'
  | 'trapezoid'
  | 'pentagon'
  | 'hexagon'
  | 'heptagon'
  | 'octagon'
  | 'decagon'
  | 'star4'
  | 'star5'
  | 'star6'
  | 'star8'
  | 'star12'
  | 'plus'
  | 'cross'
  | 'donut'
  | 'noSmoking'
  | 'blockArc'
  | 'heart'
  | 'lightning'
  | 'sun'
  | 'moon'
  | 'cloud'
  | 'smiley'
  | 'can'
  | 'cube'
  | 'frame'
  | 'halfFrame'
  | 'corner'
  | 'plaque'
  | 'teardrop'
  | 'pie'
  | 'chord'
  | 'arc'
  | 'rightArrow'
  | 'leftArrow'
  | 'upArrow'
  | 'downArrow'
  | 'leftRightArrow'
  | 'upDownArrow'
  | 'quadArrow'
  | 'chevron'
  | 'homePlate'
  | 'notchedRightArrow'
  | 'stripedRightArrow'
  | 'uturnArrow'
  | 'wedgeRectCallout'
  | 'wedgeRoundRectCallout'
  | 'wedgeEllipseCallout'
  | 'cloudCallout'
  | 'flowChartProcess'
  | 'flowChartAlternateProcess'
  | 'flowChartDecision'
  | 'flowChartInputOutput'
  | 'flowChartDocument'
  | 'flowChartTerminator'
  | 'flowChartPredefinedProcess'
  | 'flowChartManualInput'
  | 'flowChartPreparation'
  | 'flowChartConnector'
  | 'flowChartMagneticDisk'
  | 'flowChartDelay'
  | 'flowChartMerge'
  | 'flowChartExtract'
  | 'ribbon'
  | 'wave'
  | 'doubleWave'
  | 'bracketPair'
  | 'bracePair'
  | 'leftBracket'
  | 'rightBracket'
  | 'leftBrace'
  | 'rightBrace'
  | 'mathPlus'
  | 'mathMinus'
  | 'mathMultiply'
  | 'mathDivide'
  | 'mathEqual'
  | 'mathNotEqual';

export type AnimKind = 'entrance' | 'emphasis' | 'exit' | 'path';
export type AnimTrigger = 'click' | 'with' | 'after';

export interface Animation {
  id: string;
  elId: string;
  kind: AnimKind;
  /** entrance: appear fade flyIn floatIn split wipe shape wheel randomBars growTurn zoom swivel bounce
   *  emphasis: pulse colorPulse teeter spin growShrink desaturate darken lighten transparency boldFlash wave
   *  exit: disappear fade flyOut floatOut split wipe shape wheel randomBars shrinkTurn zoom swivel bounce
   *  path: lines arcs turns circle */
  effect: string;
  trigger: AnimTrigger;
  duration: number; // 초
  delay: number; // 초
  direction?: 'left' | 'right' | 'top' | 'bottom';
  repeat?: number;
}

export interface Transition {
  /** none fade push wipe split reveal cover uncover zoom flip cube gallery morph clock ripple shape */
  type: string;
  duration: number; // 초
  direction?: 'left' | 'right' | 'top' | 'bottom';
  /** 자동 넘김 (초). undefined = 클릭할 때만 */
  advanceAfter?: number;
  advanceOnClick?: boolean;
}

interface ElBase {
  id: string;
  name?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number; // 도
  flipH?: boolean;
  flipV?: boolean;
  opacity?: number; // 0~1, 없으면 1
  locked?: boolean;
  hidden?: boolean;
  /** 하이퍼링크: http(s) 주소 또는 '#slide:<slideId>' */
  link?: string;
  /** 레이아웃 개체 틀 */
  placeholder?: 'title' | 'subtitle' | 'body' | 'footer' | 'slideNumber' | 'date';
  /** 개체 틀에 내용이 없을 때 보여 줄 안내 문구 */
  prompt?: string;
  alt?: string;
}

export interface ShapeEl extends ElBase {
  type: 'shape';
  shape: ShapeKind;
  /** 텍스트 상자 (테두리·채우기 없음, 높이 자동) */
  textbox?: boolean;
  /** 도형별 조정값 (둥근 모서리 비율 등) 0~1 */
  adj?: number[];
  fill: Fill;
  stroke: Stroke | null;
  shadow?: Shadow | null;
  text: TextBody;
}

export interface LineEl extends ElBase {
  type: 'line';
  /** 선은 상자 (0,0)→(w,h) 대각선. flipH/flipV 로 방향 결정. w 또는 h 가 0 일 수 있음 */
  stroke: Stroke;
  startArrow: ArrowHead;
  endArrow: ArrowHead;
  /** straight | elbow | curved 연결선 */
  connector?: 'straight' | 'elbow' | 'curved';
  shadow?: Shadow | null;
}

export interface ImageEl extends ElBase {
  type: 'image';
  src: string; // data URL
  /** 자르기 비율 0~1 [왼, 위, 오른, 아래] */
  crop?: [number, number, number, number];
  stroke: Stroke | null;
  shadow?: Shadow | null;
  radius?: number; // 모서리 둥글기 pt
  filters?: { brightness?: number; contrast?: number; saturate?: number; grayscale?: number; blur?: number; sepia?: number };
  /** 원래 픽셀 크기 */
  naturalW?: number;
  naturalH?: number;
}

export interface TableCell {
  html: string;
  fill?: Color; // 없으면 표 스타일
  colspan?: number;
  rowspan?: number;
  /** 병합으로 가려진 칸 */
  merged?: boolean;
  vAlign?: 'top' | 'middle' | 'bottom';
  align?: 'left' | 'center' | 'right' | 'justify';
  color?: Color;
  bold?: boolean;
}

export interface TableEl extends ElBase {
  type: 'table';
  rows: TableCell[][];
  colW: number[]; // pt (합 = w)
  rowH: number[]; // pt (최소 높이)
  headerRow: boolean;
  bandedRows: boolean;
  firstCol: boolean;
  lastRow?: boolean;
  bandedCols?: boolean;
  /** 표 스타일 기본 색 */
  styleColor: Color;
  borderColor: Color;
  borderWidth: number;
  fontSize: number;
  fontFamily: string;
}

export type ChartType = 'column' | 'bar' | 'line' | 'area' | 'pie' | 'doughnut' | 'scatter' | 'stackedColumn' | 'stackedBar' | 'radar';

export interface ChartSeries {
  name: string;
  color: Color;
  values: number[];
}

export interface ChartEl extends ElBase {
  type: 'chart';
  chartType: ChartType;
  title: string;
  categories: string[];
  series: ChartSeries[];
  legend: 'none' | 'bottom' | 'right' | 'top' | 'left';
  dataLabels: boolean;
  gridlines: boolean;
  fontFamily: string;
  fontSize: number;
  textColor: Color;
}

export interface MediaEl extends ElBase {
  type: 'media';
  kind: 'video' | 'audio' | 'youtube';
  src: string; // data URL, 또는 youtube 영상 ID
  poster?: string;
  autoplay?: boolean;
  loop?: boolean;
}

export interface GroupEl extends ElBase {
  type: 'group';
  /** 자식 좌표는 슬라이드 기준 절대 좌표 (그룹 회전은 그룹 중심 기준으로 추가 적용) */
  children: SlideElement[];
}

export type SlideElement = ShapeEl | LineEl | ImageEl | TableEl | ChartEl | MediaEl | GroupEl;
export type ElementType = SlideElement['type'];

export interface Slide {
  id: string;
  layout: LayoutId;
  elements: SlideElement[];
  /** 없으면 테마 배경 */
  background?: Fill;
  notes: string; // 슬라이드 노트 (일반 텍스트)
  transition: Transition;
  animations: Animation[];
  hidden?: boolean;
  /** 구역(섹션) 시작이면 그 이름 */
  section?: string;
}

export type LayoutId =
  | 'title'
  | 'titleContent'
  | 'section'
  | 'twoContent'
  | 'comparison'
  | 'titleOnly'
  | 'blank'
  | 'contentCaption'
  | 'pictureCaption'
  | 'verticalTitle';

export interface ThemeColors {
  dk1: Color; // 텍스트/배경 - 어둡게 1
  lt1: Color; // 텍스트/배경 - 밝게 1
  dk2: Color;
  lt2: Color;
  accent1: Color;
  accent2: Color;
  accent3: Color;
  accent4: Color;
  accent5: Color;
  accent6: Color;
  hlink: Color;
  folHlink: Color;
}

export interface Theme {
  id: string;
  name: string;
  colors: ThemeColors;
  fonts: { major: string; minor: string }; // 제목 / 본문 글꼴
  background: Fill;
  /** 제목 텍스트 색 (없으면 dk1) */
  titleColor?: Color;
  textColor?: Color;
  /** 테마 장식 (배경 위 도형) */
  decor?: 'none' | 'band' | 'corner' | 'frame' | 'wave' | 'dots' | 'side';
}

export interface Presentation {
  version: 1;
  id: string;
  title: string;
  width: number; // pt
  height: number; // pt
  theme: Theme;
  slides: Slide[];
  /** 머리글/바닥글 */
  footer?: { text: string; showNumber: boolean; showDate: boolean; hideOnTitle: boolean };
  author?: string;
  /** 슬라이드 쇼 설정 */
  show?: { loop?: boolean; useTimings?: boolean; penColor?: string };
  created: number;
  modified: number;
}
