/**
 * 글꼴 관리
 * 1) 기본 글꼴: 대부분의 PC 에 있는 시스템 글꼴 + 웹 글꼴(구글 폰트, 필요할 때만 불러옴)
 * 2) 내 PC 글꼴 자동 연동: Local Font Access API (크롬·엣지) 로 설치된 글꼴 목록을 읽어 옴
 *    - 지원하지 않는 브라우저(파이어폭스·사파리)는 흔한 글꼴 수백 개를 직접 검사해서 설치된 것만 보여 줌
 * 3) 글꼴 파일 올리기: .ttf/.otf/.woff/.woff2 를 브라우저에 저장(IndexedDB)해 두고 매번 자동 등록
 */
import { useSyncExternalStore } from 'react';
import { idbGet, idbSet, idbDel, idbKeys } from '../io/idb';

export interface FontInfo {
  family: string;
  /** 표시 이름 (한글 이름 등) */
  label?: string;
  source: 'system' | 'web' | 'local' | 'upload';
  /** 구글 폰트 이름 */
  google?: string;
  styles?: string[];
}

/** 이름 → 같은 글꼴의 다른 이름 (운영체제마다 영문/한글 이름이 달라서) */
const ALIASES: Record<string, string[]> = {
  '맑은 고딕': ['Malgun Gothic'],
  'Malgun Gothic': ['맑은 고딕'],
  굴림: ['Gulim'],
  Gulim: ['굴림'],
  굴림체: ['GulimChe'],
  돋움: ['Dotum'],
  Dotum: ['돋움'],
  돋움체: ['DotumChe'],
  바탕: ['Batang'],
  Batang: ['바탕'],
  바탕체: ['BatangChe'],
  궁서: ['Gungsuh'],
  궁서체: ['GungsuhChe'],
  '나눔고딕': ['NanumGothic', 'Nanum Gothic'],
  'Nanum Gothic': ['나눔고딕', 'NanumGothic'],
  '나눔명조': ['NanumMyeongjo', 'Nanum Myeongjo'],
  'Nanum Myeongjo': ['나눔명조', 'NanumMyeongjo'],
  '나눔바른고딕': ['NanumBarunGothic'],
  '나눔스퀘어': ['NanumSquare'],
  'Noto Sans KR': ['Noto Sans CJK KR', '본고딕', 'Source Han Sans K'],
  'Noto Serif KR': ['Noto Serif CJK KR', '본명조'],
  Pretendard: ['Pretendard Variable'],
  '애플 SD 산돌고딕 Neo': ['Apple SD Gothic Neo'],
  'Apple SD Gothic Neo': ['애플 SD 산돌고딕 Neo'],
  'MS Gothic': ['ＭＳ ゴシック'],
  'Yu Gothic': ['游ゴシック'],
  'Microsoft YaHei': ['微软雅黑'],
};

const GENERIC_FALLBACK = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';

const quote = (f: string) => (/^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/.test(f) ? f : `"${f.replace(/"/g, '')}"`);

/** CSS font-family 값 */
export function fontCss(name: string): string {
  if (!name) return GENERIC_FALLBACK;
  ensureFontLoaded(name);
  const list = [name, ...(ALIASES[name] ?? [])].map(quote).join(', ');
  return `${list}, ${GENERIC_FALLBACK}`;
}

/* ------------------------------------------------------------ 기본 글꼴 */

const SYS_KO = [
  '맑은 고딕', '굴림', '굴림체', '돋움', '돋움체', '바탕', '바탕체', '궁서', '궁서체',
  'Apple SD Gothic Neo', 'AppleMyungjo', 'AppleGothic',
];
const SYS_EN = [
  'Arial', 'Arial Black', 'Arial Narrow', 'Calibri', 'Calibri Light', 'Cambria', 'Candara', 'Century Gothic',
  'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Gabriola',
  'Garamond', 'Georgia', 'Gill Sans MT', 'Helvetica', 'Helvetica Neue', 'Impact', 'Lucida Console',
  'Lucida Sans Unicode', 'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Segoe UI', 'Segoe UI Light',
  'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Aptos', 'Aptos Display', 'Book Antiqua',
  'Bookman Old Style', 'Century', 'Rockwell', 'Tw Cen MT', 'Avenir', 'Avenir Next', 'Menlo', 'Monaco',
  'Optima', 'Futura', 'Didot', 'Baskerville', 'American Typewriter', 'Gill Sans', 'Hoefler Text', 'Chalkboard SE',
];

/** 웹 글꼴 (인터넷이 되면 어느 PC 에서나 똑같이 보임) */
const WEB: { family: string; label?: string; google: string }[] = [
  { family: 'Noto Sans KR', label: '본고딕 (Noto Sans KR)', google: 'Noto+Sans+KR:wght@300;400;500;700;900' },
  { family: 'Noto Serif KR', label: '본명조 (Noto Serif KR)', google: 'Noto+Serif+KR:wght@400;700;900' },
  { family: 'Nanum Gothic', label: '나눔고딕', google: 'Nanum+Gothic:wght@400;700;800' },
  { family: 'Nanum Myeongjo', label: '나눔명조', google: 'Nanum+Myeongjo:wght@400;700;800' },
  { family: 'Nanum Pen Script', label: '나눔손글씨 펜', google: 'Nanum+Pen+Script' },
  { family: 'Nanum Brush Script', label: '나눔손글씨 붓', google: 'Nanum+Brush+Script' },
  { family: 'Nanum Gothic Coding', label: '나눔고딕코딩', google: 'Nanum+Gothic+Coding:wght@400;700' },
  { family: 'Black Han Sans', label: '검은고딕', google: 'Black+Han+Sans' },
  { family: 'Do Hyeon', label: '도현', google: 'Do+Hyeon' },
  { family: 'Jua', label: '주아', google: 'Jua' },
  { family: 'Gowun Dodum', label: '고운돋움', google: 'Gowun+Dodum' },
  { family: 'Gowun Batang', label: '고운바탕', google: 'Gowun+Batang:wght@400;700' },
  { family: 'Gothic A1', label: 'Gothic A1', google: 'Gothic+A1:wght@300;400;700;900' },
  { family: 'IBM Plex Sans KR', label: 'IBM Plex Sans KR', google: 'IBM+Plex+Sans+KR:wght@300;400;700' },
  { family: 'Sunflower', label: '해바라기', google: 'Sunflower:wght@300;500;700' },
  { family: 'Song Myung', label: '송명', google: 'Song+Myung' },
  { family: 'Hi Melody', label: '하이멜로디', google: 'Hi+Melody' },
  { family: 'Gaegu', label: '개구', google: 'Gaegu:wght@300;400;700' },
  { family: 'Dongle', label: '동글', google: 'Dongle:wght@300;400;700' },
  { family: 'Gugi', label: '구기', google: 'Gugi' },
  { family: 'Poor Story', label: '서툰이야기', google: 'Poor+Story' },
  { family: 'Single Day', label: '싱글데이', google: 'Single+Day' },
  { family: 'East Sea Dokdo', label: '동해독도', google: 'East+Sea+Dokdo' },
  { family: 'Yeon Sung', label: '연성', google: 'Yeon+Sung' },
  { family: 'Stylish', label: 'Stylish', google: 'Stylish' },
  { family: 'Orbit', label: '오르빗', google: 'Orbit' },
  { family: 'Roboto', google: 'Roboto:wght@300;400;500;700;900' },
  { family: 'Open Sans', google: 'Open+Sans:wght@300;400;600;700;800' },
  { family: 'Lato', google: 'Lato:wght@300;400;700;900' },
  { family: 'Montserrat', google: 'Montserrat:wght@300;400;600;700;900' },
  { family: 'Poppins', google: 'Poppins:wght@300;400;600;700;900' },
  { family: 'Inter', google: 'Inter:wght@300;400;600;700;900' },
  { family: 'Playfair Display', google: 'Playfair+Display:wght@400;700;900' },
  { family: 'Merriweather', google: 'Merriweather:wght@300;400;700;900' },
  { family: 'Oswald', google: 'Oswald:wght@300;400;600;700' },
  { family: 'Raleway', google: 'Raleway:wght@300;400;600;700;900' },
  { family: 'Source Code Pro', google: 'Source+Code+Pro:wght@400;700' },
  { family: 'Bebas Neue', google: 'Bebas+Neue' },
  { family: 'Dancing Script', google: 'Dancing+Script:wght@400;700' },
  { family: 'Pacifico', google: 'Pacifico' },
];

/** Pretendard 는 구글 폰트가 아니라 CDN 에서 */
const EXTRA_CSS: Record<string, string> = {
  Pretendard: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
};

const webByFamily = new Map(WEB.map((w) => [w.family, w]));
const loaded = new Set<string>();

/** 웹 글꼴이면 스타일시트를 한 번만 붙임 */
export function ensureFontLoaded(name: string) {
  if (loaded.has(name)) return;
  const w = webByFamily.get(name) ?? webByFamily.get(ALIASES[name]?.find((a) => webByFamily.has(a)) ?? '');
  const url = w ? `https://fonts.googleapis.com/css2?family=${w.google}&display=swap` : EXTRA_CSS[name];
  loaded.add(name);
  if (!url || typeof document === 'undefined') return;
  // 내 PC 에 이미 설치된 글꼴이면 내려받지 않음
  if (localSet.has(name)) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}

/* ------------------------------------------------------------ 내 PC 글꼴 */

interface LocalFontData {
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
  blob?: () => Promise<Blob>;
}

type FontState = {
  local: FontInfo[];
  uploaded: FontInfo[];
  localStatus: 'idle' | 'loading' | 'granted' | 'denied' | 'unsupported' | 'detected';
  recent: string[];
};

let fontState: FontState = { local: [], uploaded: [], localStatus: 'idle', recent: readRecent() };
const localSet = new Set<string>();
const fl = new Set<() => void>();
const setFontState = (p: Partial<FontState>) => {
  fontState = { ...fontState, ...p };
  fl.forEach((l) => l());
};
export const useFonts = () =>
  useSyncExternalStore(
    (l) => {
      fl.add(l);
      return () => fl.delete(l);
    },
    () => fontState,
  );

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem('wp.recentFonts') || '[]');
  } catch {
    return [];
  }
}

export function pushRecentFont(name: string) {
  if (!name) return;
  const recent = [name, ...fontState.recent.filter((f) => f !== name)].slice(0, 8);
  try {
    localStorage.setItem('wp.recentFonts', JSON.stringify(recent));
  } catch {
    /* 저장 실패해도 괜찮음 */
  }
  setFontState({ recent });
}

export const localFontsSupported = () => typeof window !== 'undefined' && 'queryLocalFonts' in window;

/** 내 PC 에 설치된 글꼴 목록 불러오기 (크롬·엣지: 권한 요청 창이 한 번 뜸) */
export async function loadLocalFonts(interactive = true): Promise<void> {
  if (fontState.localStatus === 'loading') return;
  if (!localFontsSupported()) {
    detectInstalledFonts();
    return;
  }
  try {
    // 이미 허용했다면 묻지 않고 바로 읽음
    const perm = await navigator.permissions?.query({ name: 'local-fonts' as PermissionName }).catch(() => null);
    if (!interactive && perm?.state !== 'granted') {
      detectInstalledFonts();
      return;
    }
    setFontState({ localStatus: 'loading' });
    const fonts: LocalFontData[] = await (window as unknown as { queryLocalFonts: () => Promise<LocalFontData[]> }).queryLocalFonts();
    const fam = new Map<string, Set<string>>();
    for (const f of fonts) {
      if (!fam.has(f.family)) fam.set(f.family, new Set());
      fam.get(f.family)!.add(f.style);
    }
    const local: FontInfo[] = [...fam.entries()]
      .map(([family, styles]) => ({ family, source: 'local' as const, styles: [...styles] }))
      .sort((a, b) => a.family.localeCompare(b.family, 'ko'));
    local.forEach((f) => localSet.add(f.family));
    try {
      localStorage.setItem('wp.localFontsGranted', '1');
    } catch {
      /* 무시 */
    }
    setFontState({ local, localStatus: 'granted' });
  } catch {
    setFontState({ localStatus: 'denied' });
    detectInstalledFonts();
  }
}

/** API 가 없는 브라우저: 흔한 글꼴이 실제로 설치되어 있는지 글자 폭으로 검사 */
const DETECT_CANDIDATES = [
  ...SYS_KO, ...SYS_EN,
  '나눔고딕', 'NanumGothic', '나눔명조', 'NanumMyeongjo', '나눔바른고딕', 'NanumBarunGothic', '나눔스퀘어', 'NanumSquare',
  '나눔스퀘어라운드', 'NanumSquareRound', '나눔바른펜', '나눔손글씨 펜', 'Pretendard', 'Pretendard Variable', 'Spoqa Han Sans Neo',
  'G마켓 산스', 'Gmarket Sans', 'GmarketSansMedium', '배달의민족 주아', 'BM JUA', 'BM HANNA', '배달의민족 도현', 'BM DoHyeon',
  'KoPub돋움체', 'KoPubDotum', 'KoPub바탕체', 'KoPubBatang', '함초롬돋움', 'HCR Dotum', '함초롬바탕', 'HCR Batang',
  '한컴 고딕', 'HancomGothic', '휴먼명조', 'HY견고딕', 'HY헤드라인M', 'HY그래픽', 'HY엽서L', '새굴림', 'Noto Sans CJK KR',
  'Noto Serif CJK KR', 'Source Han Sans K', 'Source Han Serif K', '에스코어 드림', 'S-Core Dream', '카페24 써라운드', 'Cafe24 Ssurround',
  '여기어때 잘난체', '티몬체', 'TmonMonsori', '조선일보명조', 'Chosunilbo_myungjo', '본고딕', '본명조', 'Wanted Sans', 'SUIT', 'SUIT Variable',
  'IBM Plex Sans KR', 'Gothic A1', 'Black Han Sans', 'Do Hyeon', 'Jua', 'Gowun Dodum', 'Gowun Batang',
  'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Inter', 'Source Sans Pro', 'Source Sans 3', 'Fira Sans', 'Ubuntu',
  'DejaVu Sans', 'Liberation Sans', 'Noto Sans', 'Noto Serif', 'Cantarell', 'Meiryo', 'MS Gothic', 'MS Mincho', 'Yu Gothic',
  'Microsoft YaHei', 'SimSun', 'SimHei', 'PMingLiU', 'Microsoft JhengHei', 'Bahnschrift', 'Cascadia Code', 'Ebrima',
  'Leelawadee UI', 'Nirmala UI', 'Sitka Text', 'Sylfaen', 'Symbol', 'Webdings', 'Wingdings', 'MV Boli', 'Ink Free',
  'Javanese Text', 'Franklin Gothic Book', 'Haettenschweiler', 'Brush Script MT', 'Lucida Handwriting', 'Bradley Hand',
  'Papyrus', 'Copperplate', 'Marker Felt', 'Noteworthy', 'SignPainter', 'Snell Roundhand', 'Zapfino', 'Skia', 'Trattatello',
];

function detectInstalledFonts() {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const text = 'mmmmmmmmmlli 가나다라마바사 WwQq@#1';
  const bases = ['monospace', 'serif', 'sans-serif'];
  const baseW = bases.map((b) => {
    ctx.font = `72px ${b}`;
    return ctx.measureText(text).width;
  });
  const found: FontInfo[] = [];
  const seen = new Set<string>();
  for (const f of DETECT_CANDIDATES) {
    if (seen.has(f)) continue;
    seen.add(f);
    let installed = false;
    for (let i = 0; i < bases.length; i++) {
      ctx.font = `72px "${f}", ${bases[i]}`;
      if (Math.abs(ctx.measureText(text).width - baseW[i]) > 0.5) {
        installed = true;
        break;
      }
    }
    if (installed) {
      found.push({ family: f, source: 'local' });
      localSet.add(f);
    }
  }
  found.sort((a, b) => a.family.localeCompare(b.family, 'ko'));
  setFontState({ local: found, localStatus: localFontsSupported() ? fontState.localStatus === 'denied' ? 'denied' : 'detected' : 'unsupported' });
}

/* ------------------------------------------------------------ 글꼴 파일 올리기 */

const FONT_PREFIX = 'font:';

async function registerFontBlob(family: string, data: ArrayBuffer) {
  const face = new FontFace(family, data);
  await face.load();
  document.fonts.add(face);
}

export async function uploadFontFiles(files: FileList | File[]): Promise<string[]> {
  const added: string[] = [];
  for (const file of Array.from(files)) {
    const data = await file.arrayBuffer();
    const family = (await readFontFamilyName(data)) || file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '');
    try {
      await registerFontBlob(family, data);
      await idbSet(FONT_PREFIX + family, { family, data });
      added.push(family);
    } catch {
      /* 잘못된 글꼴 파일은 건너뜀 */
    }
  }
  await refreshUploaded();
  return added;
}

export async function removeUploadedFont(family: string) {
  await idbDel(FONT_PREFIX + family);
  await refreshUploaded();
}

async function refreshUploaded() {
  const keys = (await idbKeys()).filter((k) => String(k).startsWith(FONT_PREFIX));
  setFontState({
    uploaded: keys.map((k) => ({ family: String(k).slice(FONT_PREFIX.length), source: 'upload' as const })).sort((a, b) => a.family.localeCompare(b.family, 'ko')),
  });
}

/** 저장해 둔 글꼴 파일 자동 등록 + 허용했던 경우 PC 글꼴 자동 연동 */
export async function initFonts() {
  try {
    const keys = (await idbKeys()).filter((k) => String(k).startsWith(FONT_PREFIX));
    for (const k of keys) {
      const rec = await idbGet<{ family: string; data: ArrayBuffer }>(String(k));
      if (rec) await registerFontBlob(rec.family, rec.data).catch(() => undefined);
    }
    await refreshUploaded();
  } catch {
    /* IndexedDB 를 못 쓰는 환경 */
  }
  let granted = false;
  try {
    granted = localStorage.getItem('wp.localFontsGranted') === '1';
  } catch {
    /* 무시 */
  }
  if (localFontsSupported() && granted) await loadLocalFonts(false);
  else detectInstalledFonts();
}

/** 글꼴 파일의 name 테이블에서 패밀리 이름 읽기 (TTF/OTF 만) */
async function readFontFamilyName(buf: ArrayBuffer): Promise<string | null> {
  try {
    const v = new DataView(buf);
    const tag = v.getUint32(0);
    if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return null;
    const numTables = v.getUint16(4);
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      const t = String.fromCharCode(v.getUint8(off), v.getUint8(off + 1), v.getUint8(off + 2), v.getUint8(off + 3));
      if (t !== 'name') continue;
      const tOff = v.getUint32(off + 8);
      const count = v.getUint16(tOff + 2);
      const strOff = tOff + v.getUint16(tOff + 4);
      let best: string | null = null;
      for (let j = 0; j < count; j++) {
        const r = tOff + 6 + j * 12;
        const platform = v.getUint16(r);
        const lang = v.getUint16(r + 4);
        const nameId = v.getUint16(r + 6);
        const len = v.getUint16(r + 8);
        const so = v.getUint16(r + 10);
        if (nameId !== 1 && nameId !== 16) continue;
        if (platform === 3) {
          let s = '';
          for (let k = 0; k < len; k += 2) s += String.fromCharCode(v.getUint16(strOff + so + k));
          if (nameId === 16 || !best) best = s;
          if (lang === 0x0412) return s; // 한국어 이름 우선
        }
      }
      return best;
    }
  } catch {
    /* 무시 */
  }
  return null;
}

/* ------------------------------------------------------------ 목록 */

export function systemFonts(): FontInfo[] {
  return [...SYS_KO, ...SYS_EN].map((family) => ({ family, source: 'system' as const }));
}

export function webFonts(): FontInfo[] {
  return [{ family: 'Pretendard', label: 'Pretendard', source: 'web' as const, google: '' }, ...WEB.map((w) => ({ family: w.family, label: w.label, source: 'web' as const, google: w.google }))];
}

export const FONT_SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96, 120, 144, 166, 200];

export function nextFontSize(size: number, dir: 1 | -1): number {
  if (dir > 0) return FONT_SIZES.find((s) => s > size + 0.01) ?? Math.round(size * 1.1);
  const smaller = [...FONT_SIZES].reverse().find((s) => s < size - 0.01);
  return smaller ?? Math.max(1, size - 1);
}
