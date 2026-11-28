import {
  Play,
  Presentation as PresIcon,
  Monitor,
  EyeOff,
  Ruler,
  Grid3x3,
  Maximize,
  StickyNote,
  LayoutGrid,
  BookOpen,
  NotebookPen,
  ListTree,
  Timer,
  Repeat,
  Palette,
  Crop,
  ImagePlus,
  Sun,
  Contrast,
  ChartColumn,
  Table,
  Plus,
  Trash2,
  TableCellsMerge,
  SquareSplitHorizontal,
  BetweenHorizontalStart,
  BetweenVerticalStart,
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Shapes,
  Layers,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import { Btn, ColorBtn, DropBtn, Group, MenuItem, MenuSep, MenuTitle, NumField, Row, Col, ptToCm, cmToPt } from './ui';
import { commit, getState, setState, updateEls, useEditor, toast } from '../model/store';
import { THEMES, SLIDE_SIZES, newSlide, shade } from '../model/defaults';
import { applyTheme, changeSlideSize, toggleHideSlides } from '../model/actions';
import { SlideThumb } from '../render/SlideView';
import type { ChartType, Presentation, Theme, ImageEl } from '../model/types';
import { ENTRANCE, EMPHASIS, EXIT, PATHS, TRANSITIONS, EFFECTS_BY_KIND, DIR_LABEL, type EffectDef } from '../show/effects';
import { applyAnimation, setTransition, updateSelAnimations, moveAnimation, removeAnimations } from '../model/anim';
import { useSelection } from './selinfo';
import { startShow } from '../editor/shortcuts';
import { ArrangeMenu, EffectsMenu, OutlineMenu, QuickStyles, ShapeGallery, pickTool, shapeFill, shapeOutline, setShadow } from './HomeInsert';
import { ShapeIcon } from './ShapeIcon';
import { insertRow, insertCol, deleteCols, deleteRows, mergeCells, splitCells, distribute, cellFill, selectTablePart } from '../model/table';
import { setAlign, setVAlign, setTextColor } from '../editor/textCommands';

/* ------------------------------------------------------------ 디자인 */

function themePreview(pres: Presentation, theme: Theme): Presentation {
  return { ...pres, theme, slides: pres.slides };
}

export function ThemeThumb({ theme, width = 110 }: { theme: Theme; width?: number }) {
  const pres = useEditor((s) => s.pres);
  const s = newSlide('title', pres.width, pres.height);
  s.elements = s.elements.map((e) =>
    e.type === 'shape' && e.placeholder === 'title' ? { ...e, text: { ...e.text, html: '<div>Aa</div>', fontSize: 120 } } : e.type === 'shape' ? { ...e, text: { ...e.text, html: `<div>${theme.name}</div>`, fontSize: 40 } } : e,
  );
  return <SlideThumb pres={themePreview(pres, theme)} slide={s} index={0} width={width} />;
}

const VARIANT_PALETTES: { name: string; accents: string[]; bg?: string; dark?: boolean }[] = [
  { name: '파랑', accents: ['#4472c4', '#5b9bd5', '#264478', '#9dc3e6', '#2e75b6', '#1f4e79'] },
  { name: '초록', accents: ['#70ad47', '#a9d18e', '#548235', '#c5e0b4', '#375623', '#92d050'] },
  { name: '주황', accents: ['#ed7d31', '#f4b183', '#c55a11', '#ffc000', '#843c0c', '#fbe5d6'] },
  { name: '보라', accents: ['#7030a0', '#b4a7d6', '#8e7cc3', '#674ea7', '#d5a6bd', '#a64d79'] },
  { name: '빨강', accents: ['#c00000', '#ff5050', '#e06666', '#990000', '#f4cccc', '#ff9900'] },
  { name: '회색조', accents: ['#404040', '#7f7f7f', '#a5a5a5', '#262626', '#bfbfbf', '#595959'] },
  { name: '어둡게', accents: ['#7aa2ff', '#ff8a65', '#4dd0a1', '#ffd54f', '#ba68c8', '#4fc3f7'], bg: '#1e1f24', dark: true },
];

const FONT_PAIRS: [string, string, string][] = [
  ['맑은 고딕', '맑은 고딕', 'Office'],
  ['Noto Sans KR', 'Noto Sans KR', '본고딕'],
  ['Pretendard', 'Pretendard', 'Pretendard'],
  ['Nanum Myeongjo', 'Nanum Gothic', '나눔 명조 / 고딕'],
  ['Black Han Sans', 'Noto Sans KR', '검은고딕 / 본고딕'],
  ['Gowun Batang', 'Gowun Dodum', '고운바탕 / 고운돋움'],
  ['Do Hyeon', 'Nanum Gothic', '도현 / 나눔고딕'],
  ['Georgia', 'Calibri', 'Georgia / Calibri'],
  ['Century Gothic', 'Century Gothic', 'Century Gothic'],
  ['Montserrat', 'Open Sans', 'Montserrat / Open Sans'],
];

export function DesignTab() {
  const pres = useEditor((s) => s.pres);
  return (
    <>
      <Group label="테마">
        <div className="gallery themes">
          {THEMES.map((t) => (
            <button key={t.id} type="button" className={`gal-item ${pres.theme.id === t.id ? 'cur' : ''}`} title={t.name} onMouseDown={(e) => e.preventDefault()} onClick={() => applyTheme(t)}>
              <ThemeThumb theme={t} width={92} />
            </button>
          ))}
        </div>
      </Group>
      <Group label="적용">
        <DropBtn big icon={<Palette size={26} />} label="색">
          {(close) => (
            <>
              {VARIANT_PALETTES.map((v) => (
                <MenuItem
                  key={v.name}
                  icon={
                    <span className="pal">
                      {v.accents.slice(0, 6).map((c) => (
                        <i key={c} style={{ background: c }} />
                      ))}
                    </span>
                  }
                  label={v.name}
                  onClick={() => {
                    commit((d) => {
                      const c = d.theme.colors;
                      [c.accent1, c.accent2, c.accent3, c.accent4, c.accent5, c.accent6] = v.accents;
                      if (v.dark) {
                        d.theme.background = { type: 'solid', color: v.bg! };
                        d.theme.titleColor = '#ffffff';
                        d.theme.textColor = '#e6e6e6';
                      }
                    });
                    close();
                  }}
                />
              ))}
              <MenuSep />
              <MenuItem label="색 사용자 지정..." onClick={() => { setState({ dialog: { kind: 'themeColors' } }); close(); }} />
            </>
          )}
        </DropBtn>
        <DropBtn big icon={<Type size={26} />} label="글꼴">
          {(close) => (
            <>
              {FONT_PAIRS.map(([maj, min, label]) => (
                <MenuItem
                  key={label}
                  label={
                    <span>
                      <b style={{ fontFamily: maj }}>{label}</b>
                      <small style={{ display: 'block', opacity: 0.7 }}>
                        {maj} / {min}
                      </small>
                    </span>
                  }
                  onClick={() => {
                    commit((d) => {
                      d.theme.fonts = { major: maj, minor: min };
                    });
                    close();
                  }}
                />
              ))}
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="사용자 지정">
        <DropBtn big icon={<Monitor size={26} />} label="슬라이드 크기">
          {(close) => (
            <>
              {Object.entries(SLIDE_SIZES).map(([k, v]) => (
                <MenuItem
                  key={k}
                  checked={pres.width === v.w && pres.height === v.h}
                  label={v.label}
                  onClick={() => {
                    changeSlideSize(v.w, v.h, 'scale');
                    close();
                  }}
                />
              ))}
              <MenuSep />
              <MenuItem label="사용자 지정 슬라이드 크기..." onClick={() => { setState({ dialog: { kind: 'slideSize' } }); close(); }} />
            </>
          )}
        </DropBtn>
        <Btn big icon={<span className="txt-ic big">🖌</span>} label="배경 서식" onClick={() => setState({ pane: 'format', sel: [] })} />
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 전환 */

function EffectButton({ def, active, onClick, color }: { def: EffectDef; active: boolean; onClick: () => void; color?: string }) {
  return (
    <button type="button" className={`fx ${active ? 'cur' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={onClick} title={def.name}>
      <span className="fx-ic" style={{ color }}>
        {def.icon}
      </span>
      <span className="fx-lb">{def.name}</span>
    </button>
  );
}

export function TransitionsTab() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const slide = pres.slides[cur];
  const t = slide.transition;
  const def = TRANSITIONS.find((d) => d.id === t.type);
  return (
    <>
      <Group label="미리 보기">
        <Btn big icon={<Play size={26} />} label="미리 보기" onClick={() => window.dispatchEvent(new CustomEvent('ws-preview-transition'))} />
      </Group>
      <Group label="슬라이드 화면 전환">
        <div className="gallery fxs">
          {TRANSITIONS.map((d) => (
            <EffectButton
              key={d.id}
              def={d}
              active={t.type === d.id}
              onClick={() => {
                setTransition({ type: d.id, direction: d.dirs?.[0], duration: d.id === 'morph' ? 2 : t.duration || 0.7 });
                window.dispatchEvent(new CustomEvent('ws-preview-transition'));
              }}
            />
          ))}
        </div>
        <DropBtn big icon={<span className="txt-ic big">⇲</span>} label="효과 옵션" disabled={!def?.dirs}>
          {(close) => (
            <>
              {def?.dirs?.map((d) => (
                <MenuItem key={d} checked={t.direction === d} label={DIR_LABEL[d]} onClick={() => { setTransition({ direction: d }); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="타이밍">
        <Col>
          <Row>
            <span className="rlabel">기간:</span>
            <NumField value={t.duration} step={0.25} min={0.01} max={60} suffix="초" onChange={(v) => setTransition({ duration: v })} />
          </Row>
          <Row>
            <Btn label="모두 적용" icon={<span className="txt-ic">⇶</span>} onClick={() => { setTransition({ ...t }, true); toast('모든 슬라이드에 적용했어요'); }} />
          </Row>
        </Col>
        <Col>
          <label className="chk">
            <input type="checkbox" checked={t.advanceOnClick !== false} onChange={(e) => setTransition({ advanceOnClick: e.target.checked })} />
            마우스를 클릭할 때
          </label>
          <Row>
            <label className="chk">
              <input type="checkbox" checked={t.advanceAfter != null} onChange={(e) => setTransition({ advanceAfter: e.target.checked ? 5 : undefined })} />
              다음 시간 후:
            </label>
            <NumField value={t.advanceAfter ?? 0} step={1} min={0} max={3600} suffix="초" onChange={(v) => setTransition({ advanceAfter: v })} />
          </Row>
        </Col>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 애니메이션 */

function AnimGallery({ onPick, current }: { onPick: (kind: 'entrance' | 'emphasis' | 'exit' | 'path', id: string) => void; current?: string }) {
  const sections: [string, EffectDef[], 'entrance' | 'emphasis' | 'exit' | 'path', string][] = [
    ['나타내기', ENTRANCE, 'entrance', '#3a9d3a'],
    ['강조', EMPHASIS, 'emphasis', '#d9a400'],
    ['끝내기', EXIT, 'exit', '#d0453a'],
    ['이동 경로', PATHS, 'path', '#777'],
  ];
  return (
    <div className="anim-gallery">
      {sections.map(([title, list, kind, color]) => (
        <div key={kind}>
          <div className="sg-title">{title}</div>
          <div className="fx-row">
            {list.map((d) => (
              <EffectButton key={d.id} def={d} color={color} active={current === `${kind}:${d.id}`} onClick={() => onPick(kind, d.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function AnimationsTab() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const sel = useEditor((s) => s.sel);
  const pane = useEditor((s) => s.pane);
  const slide = pres.slides[cur];
  const anims = slide.animations.filter((a) => sel.includes(a.elId));
  const a = anims[anims.length - 1];
  const def = a ? EFFECTS_BY_KIND[a.kind].find((d) => d.id === a.effect) : undefined;
  const hasSel = sel.length > 0;
  return (
    <>
      <Group label="미리 보기">
        <Btn big icon={<Play size={26} />} label="미리 보기" onClick={() => window.dispatchEvent(new CustomEvent('ws-preview-anim', { detail: { ids: null } }))} disabled={!slide.animations.length} />
      </Group>
      <Group label="애니메이션">
        <div className="gallery fxs anim">
          <EffectButton def={{ id: 'none', name: '없음', icon: '∅' }} active={hasSel && !a} onClick={() => removeAnimations()} />
          {ENTRANCE.slice(0, 7).map((d) => (
            <EffectButton key={d.id} def={d} color="#3a9d3a" active={a?.kind === 'entrance' && a.effect === d.id} onClick={() => hasSel ? applyAnimation('entrance', d.id) : toast('먼저 개체를 선택하세요')} />
          ))}
        </div>
        <DropBtn big icon={<span className="txt-ic big">★</span>} label="자세히" menuClass="wide-pop">
          {(close) => <AnimGallery current={a ? `${a.kind}:${a.effect}` : undefined} onPick={(k, id) => { if (hasSel) applyAnimation(k, id); else toast('먼저 개체를 선택하세요'); close(); }} />}
        </DropBtn>
        <DropBtn big icon={<span className="txt-ic big">⇲</span>} label="효과 옵션" disabled={!def?.dirs}>
          {(close) => (
            <>
              {def?.dirs?.map((d) => (
                <MenuItem key={d} checked={a?.direction === d} label={DIR_LABEL[d]} onClick={() => { updateSelAnimations({ direction: d }); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="고급 애니메이션">
        <DropBtn big icon={<Plus size={26} />} label="애니메이션 추가" disabled={!hasSel} menuClass="wide-pop">
          {(close) => <AnimGallery onPick={(k, id) => { applyAnimation(k, id, true); close(); }} />}
        </DropBtn>
        <Col>
          <Btn icon={<ListTree size={15} />} label="애니메이션 창" active={pane === 'animation'} onClick={() => setState({ pane: pane === 'animation' ? null : 'animation' })} />
        </Col>
      </Group>
      <Group label="타이밍">
        <Col>
          <Row>
            <span className="rlabel">시작:</span>
            <select className="rselect" disabled={!a} value={a?.trigger ?? 'click'} onChange={(e) => updateSelAnimations({ trigger: e.target.value as never })}>
              <option value="click">클릭할 때</option>
              <option value="with">이전 효과와 함께</option>
              <option value="after">이전 효과 다음에</option>
            </select>
          </Row>
          <Row>
            <span className="rlabel">재생 시간:</span>
            <NumField value={a?.duration ?? 0.5} step={0.25} min={0.01} max={60} suffix="초" onChange={(v) => updateSelAnimations({ duration: v })} />
          </Row>
          <Row>
            <span className="rlabel">지연:</span>
            <NumField value={a?.delay ?? 0} step={0.25} min={0} max={60} suffix="초" onChange={(v) => updateSelAnimations({ delay: v })} />
          </Row>
        </Col>
        <Col>
          <Btn icon={<ArrowUp size={15} />} label="앞으로 이동" disabled={!a} onClick={() => a && moveAnimation(a.id, -1)} />
          <Btn icon={<ArrowDown size={15} />} label="뒤로 이동" disabled={!a} onClick={() => a && moveAnimation(a.id, 1)} />
        </Col>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 슬라이드 쇼 */

export function SlideShowTab() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const hidden = pres.slides[cur]?.hidden;
  return (
    <>
      <Group label="슬라이드 쇼 시작">
        <Btn big icon={<Play size={26} />} label="처음부터" title="처음부터 (F5)" onClick={() => startShow(false)} />
        <Btn big icon={<PresIcon size={26} />} label="현재 슬라이드부터" title="현재 슬라이드부터 (Shift+F5)" onClick={() => startShow(true)} />
        <Btn big icon={<Monitor size={26} />} label="발표자 보기" title="발표자 보기 (Alt+F5)" onClick={() => startShow(true, true)} />
      </Group>
      <Group label="설정">
        <Btn big icon={<EyeOff size={26} />} label="슬라이드 숨기기" active={hidden} onClick={() => toggleHideSlides()} />
        <Btn big icon={<Timer size={26} />} label="예행 연습" title="슬라이드마다 시간을 재서 자동 넘김 시간으로 저장" onClick={() => setState({ show: { start: 0, presenter: false, rehearse: true } })} />
        <Col>
          <label className="chk">
            <input type="checkbox" checked={!!pres.show?.loop} onChange={(e) => commit((d) => { d.show = { ...d.show, loop: e.target.checked }; })} />
            <Repeat size={13} /> 'Esc' 키를 누를 때까지 계속 실행
          </label>
          <label className="chk">
            <input type="checkbox" checked={pres.show?.useTimings !== false} onChange={(e) => commit((d) => { d.show = { ...d.show, useTimings: e.target.checked }; })} />
            예행 연습 시간 사용
          </label>
        </Col>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 보기 */

export function ViewTab() {
  const view = useEditor((s) => s.view);
  const ruler = useEditor((s) => s.ruler);
  const grid = useEditor((s) => s.grid);
  const guides = useEditor((s) => s.guides);
  const notes = useEditor((s) => s.notes);
  const snap = useEditor((s) => s.snap);
  return (
    <>
      <Group label="프레젠테이션 보기">
        <Btn big icon={<PresIcon size={26} />} label="기본" active={view === 'normal'} onClick={() => setState({ view: 'normal' })} />
        <Btn big icon={<ListTree size={26} />} label="개요 보기" active={view === 'outline'} onClick={() => setState({ view: 'outline' })} />
        <Btn big icon={<LayoutGrid size={26} />} label="여러 슬라이드" active={view === 'sorter'} onClick={() => setState({ view: 'sorter' })} />
        <Btn big icon={<NotebookPen size={26} />} label="슬라이드 노트" active={view === 'notesPage'} onClick={() => setState({ view: 'notesPage' })} />
        <Btn big icon={<BookOpen size={26} />} label="읽기용 보기" onClick={() => setState({ show: { start: getState().cur, presenter: false, reading: true } })} />
      </Group>
      <Group label="표시">
        <Col>
          <label className="chk"><input type="checkbox" checked={ruler} onChange={() => setState({ ruler: !ruler })} /> <Ruler size={13} /> 눈금자</label>
          <label className="chk"><input type="checkbox" checked={grid} onChange={() => setState({ grid: !grid })} /> <Grid3x3 size={13} /> 눈금선 (Shift+F9)</label>
          <label className="chk"><input type="checkbox" checked={guides} onChange={() => setState({ guides: !guides })} /> ┼ 안내선 (Alt+F9)</label>
        </Col>
        <Col>
          <label className="chk"><input type="checkbox" checked={snap} onChange={() => setState({ snap: !snap })} /> 스마트 가이드/맞춤</label>
          <label className="chk"><input type="checkbox" checked={notes} onChange={() => setState({ notes: !notes })} /> <StickyNote size={13} /> 노트</label>
        </Col>
      </Group>
      <Group label="확대/축소">
        <DropBtn big icon={<span className="txt-ic big">🔍</span>} label="확대/축소">
          {(close) => (
            <>
              {[4, 3, 2, 1.5, 1, 0.75, 0.66, 0.5, 0.33].map((z) => (
                <MenuItem key={z} label={`${Math.round(z * 100)}%`} onClick={() => { setState({ zoom: z, fit: false }); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
        <Btn big icon={<Maximize size={26} />} label="창에 맞춤" onClick={() => setState({ fit: true })} />
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 도형 서식 (상황별) */

export function ShapeFormatTab() {
  const { els, first } = useSelection();
  const [fillC, setFillC] = useState('#4472c4');
  const [lineC, setLineC] = useState('#000000');
  const [txtC, setTxtC] = useState('#000000');
  if (!first) return null;
  return (
    <>
      <Group label="도형 삽입">
        <DropBtn big icon={<Shapes size={26} />} label="도형" menuClass="wide-pop">
          {(close) => <ShapeGallery onPick={(k) => { pickTool(k); close(); }} />}
        </DropBtn>
        <DropBtn big icon={<span className="txt-ic big">⬠</span>} label="도형 편집" disabled={first.type !== 'shape'} menuClass="wide-pop">
          {(close) => (
            <>
              <MenuTitle>도형 모양 변경</MenuTitle>
              <ShapeGallery
                compact
                onPick={(k) => {
                  if (['line', 'arrowLine', 'doubleArrowLine', 'elbow', 'curve', 'textbox'].includes(k)) return;
                  updateEls(getState().sel, (e) => {
                    if (e.type === 'shape') {
                      e.shape = k as never;
                      e.adj = undefined;
                      e.textbox = false;
                    }
                  });
                  close();
                }}
              />
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="도형 스타일" launcher={() => setState({ pane: 'format' })}>
        <DropBtn big icon={<span className="qs-ic">Abc</span>} label="빠른 스타일">
          {(close) => <QuickStyles close={close} />}
        </DropBtn>
        <Col>
          <ColorBtn icon={<span className="txt-ic">🪣</span>} label="도형 채우기" title="도형 채우기" color={fillC} allowNone onPick={(c) => { if (c !== 'none') setFillC(c); shapeFill(c); }} />
          <DropBtn icon={<span className="txt-ic">▭</span>} label="도형 윤곽선">
            {(close) => (
              <>
                <ColorPickRow onPick={(c) => { if (c !== 'none') setLineC(c); shapeOutline(c); close(); }} current={lineC} none="윤곽선 없음" />
                <OutlineMenu close={close} />
              </>
            )}
          </DropBtn>
          <DropBtn icon={<span className="txt-ic">✧</span>} label="도형 효과">
            {(close) => <EffectsMenu close={close} />}
          </DropBtn>
        </Col>
      </Group>
      <Group label="WordArt 스타일">
        <Col>
          <ColorBtn icon={<span className="txt-ic">A</span>} label="텍스트 채우기" title="텍스트 채우기" color={txtC} onPick={(c) => { setTxtC(c); setTextColor(c); }} />
          <DropBtn icon={<span className="txt-ic" style={{ WebkitTextStroke: '1px currentColor', color: 'transparent' }}>A</span>} label="텍스트 윤곽선">
            {(close) => (
              <ColorPickRow
                none="윤곽선 없음"
                current="#000000"
                onPick={(c) => {
                  textCss(c === 'none' ? '' : `-webkit-text-stroke: 1px ${c}`, '-webkit-text-stroke');
                  close();
                }}
              />
            )}
          </DropBtn>
          <DropBtn icon={<span className="txt-ic">A✧</span>} label="텍스트 효과">
            {(close) => (
              <>
                <MenuItem label="효과 없음" onClick={() => { textCss('', 'text-shadow'); close(); }} />
                <MenuItem label="그림자" onClick={() => { textCss('text-shadow: 2px 2px 4px rgba(0,0,0,.4)', 'text-shadow'); close(); }} />
                <MenuItem label="네온" onClick={() => { textCss('text-shadow: 0 0 6px #ffd54f, 0 0 12px #ffb300', 'text-shadow'); close(); }} />
                <MenuItem label="반사 (아래)" onClick={() => { textCss('text-shadow: 0 0.6em 0.1em rgba(0,0,0,.12)', 'text-shadow'); close(); }} />
              </>
            )}
          </DropBtn>
        </Col>
      </Group>
      <Group label="정렬">
        <DropBtn big icon={<Layers size={26} />} label="정렬">
          {(close) => <ArrangeMenu close={close} />}
        </DropBtn>
      </Group>
      <SizeGroup els={els} />
    </>
  );
}

function textCss(css: string, prop: string) {
  // 요소 전체 글자를 span 하나로 감싸서 스타일 적용
  const st = getState();
  updateEls(st.sel, (e) => {
    if (e.type !== 'shape') return;
    const d = document.createElement('div');
    d.innerHTML = e.text.html;
    d.querySelectorAll('[data-wa]').forEach((n) => {
      (n as HTMLElement).style.removeProperty(prop);
    });
    if (css) {
      const blocks = d.querySelectorAll(':scope > div, :scope > p, li');
      const targets = blocks.length ? Array.from(blocks) : [d];
      targets.forEach((b) => {
        const span = document.createElement('span');
        span.dataset.wa = '1';
        span.setAttribute('style', css);
        while (b.firstChild) span.appendChild(b.firstChild);
        b.appendChild(span);
      });
    }
    e.text.html = d.innerHTML;
  });
}

export function ColorPickRow({ onPick, current, none }: { onPick: (c: string) => void; current: string; none?: string }) {
  const theme = useEditor((s) => s.pres.theme);
  const cs = [theme.colors.dk1, theme.colors.lt1, theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6, '#ff0000', '#ffc000', '#00b050', '#0070c0'];
  return (
    <div className="cg-row" style={{ padding: 6, flexWrap: 'wrap' }}>
      {none && (
        <button type="button" className="sw none" title={none} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick('none')} />
      )}
      {cs.map((c, i) => (
        <button key={i} type="button" className={`sw ${current === c ? 'cur' : ''}`} style={{ background: c }} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(c)} />
      ))}
      <input type="color" className="color-inline" defaultValue={current} onChange={(e) => onPick(e.target.value)} />
    </div>
  );
}

function SizeGroup({ els }: { els: { w: number; h: number; id: string; type: string }[] }) {
  const first = els[0];
  if (!first) return null;
  return (
    <Group label="크기" launcher={() => setState({ pane: 'format' })}>
      <Col>
        <Row>
          <span className="rlabel">↕</span>
          <NumField value={ptToCm(first.h)} step={0.1} min={0.01} suffix="cm" width={78} title="높이" onChange={(v) => updateEls(getState().sel, (e) => {
            const nh = cmToPt(v);
            if (e.type === 'image' && e.w && e.h) { e.w = e.w * (nh / e.h); }
            e.h = nh;
          })} />
        </Row>
        <Row>
          <span className="rlabel">↔</span>
          <NumField value={ptToCm(first.w)} step={0.1} min={0.01} suffix="cm" width={78} title="너비" onChange={(v) => updateEls(getState().sel, (e) => {
            const nw = cmToPt(v);
            if (e.type === 'image' && e.w && e.h) { e.h = e.h * (nw / e.w); }
            e.w = nw;
          })} />
        </Row>
      </Col>
    </Group>
  );
}

/* ------------------------------------------------------------ 그림 서식 */

export function PictureFormatTab() {
  const { els, first } = useSelection();
  const [lineC, setLineC] = useState('#000000');
  if (!first || first.type !== 'image') return null;
  const img = first as ImageEl;
  const setF = (p: Partial<NonNullable<ImageEl['filters']>>) =>
    updateEls(getState().sel, (e) => {
      if (e.type === 'image') e.filters = { ...e.filters, ...p };
    });
  return (
    <>
      <Group label="조정">
        <DropBtn big icon={<Sun size={26} />} label="수정">
          {(close) => (
            <div className="filter-grid">
              <MenuTitle>밝기 / 대비</MenuTitle>
              {[-0.4, -0.2, 0, 0.2, 0.4].map((b) =>
                [-0.4, 0, 0.4].map((c) => (
                  <button key={`${b}-${c}`} type="button" className="filter-opt" onMouseDown={(e) => e.preventDefault()} onClick={() => { setF({ brightness: 1 + b, contrast: 1 + c }); close(); }} title={`밝기 ${b * 100}% 대비 ${c * 100}%`}>
                    <img src={img.src} alt="" style={{ filter: `brightness(${1 + b}) contrast(${1 + c})` }} />
                  </button>
                )),
              )}
            </div>
          )}
        </DropBtn>
        <DropBtn big icon={<Contrast size={26} />} label="색">
          {(close) => (
            <div className="filter-grid">
              {[
                ['원래 색', {}],
                ['회색조', { grayscale: 1 }],
                ['세피아', { sepia: 0.9 }],
                ['채도 0%', { saturate: 0 }],
                ['채도 50%', { saturate: 0.5 }],
                ['채도 200%', { saturate: 2 }],
                ['흐리게', { blur: 3 }],
              ].map(([l, f]) => (
                <button key={l as string} type="button" className="filter-opt" title={l as string} onMouseDown={(e) => e.preventDefault()} onClick={() => { updateEls(getState().sel, (e) => { if (e.type === 'image') e.filters = { brightness: e.filters?.brightness, contrast: e.filters?.contrast, ...(f as object) }; }); close(); }}>
                  <img src={img.src} alt="" style={{ filter: Object.entries(f as Record<string, number>).map(([k, v]) => `${k}(${k === 'blur' ? v + 'px' : v})`).join(' ') || undefined }} />
                  <small>{l as string}</small>
                </button>
              ))}
            </div>
          )}
        </DropBtn>
        <Col>
          <DropBtn icon={<span className="txt-ic">◍</span>} label="투명도">
            {(close) => (
              <>
                {[0, 0.15, 0.3, 0.5, 0.65, 0.8].map((t) => (
                  <MenuItem key={t} label={`투명도: ${Math.round(t * 100)}%`} onClick={() => { updateEls(getState().sel, (e) => { e.opacity = 1 - t; }); close(); }} />
                ))}
              </>
            )}
          </DropBtn>
          <Btn
            icon={<ImagePlus size={15} />}
            label="그림 바꾸기"
            onClick={() => {
              const inp = document.createElement('input');
              inp.type = 'file';
              inp.accept = 'image/*';
              inp.onchange = async () => {
                const f = inp.files?.[0];
                if (!f) return;
                const { readFileAsDataURL, imageSize } = await import('../model/actions');
                const src = await readFileAsDataURL(f);
                const sz = await imageSize(src);
                updateEls(getState().sel, (e) => {
                  if (e.type === 'image') {
                    e.src = src;
                    e.h = e.w * (sz.h / sz.w);
                    e.crop = undefined;
                    e.naturalW = sz.w;
                    e.naturalH = sz.h;
                  }
                });
              };
              inp.click();
            }}
          />
          <Btn
            icon={<span className="txt-ic">↺</span>}
            label="그림 원래대로"
            onClick={() => updateEls(getState().sel, (e) => {
              if (e.type === 'image') {
                e.filters = undefined;
                e.crop = undefined;
                e.radius = undefined;
                e.opacity = undefined;
                e.shadow = null;
                e.stroke = null;
                if (e.naturalW && e.naturalH) e.h = e.w * (e.naturalH / e.naturalW);
              }
            })}
          />
        </Col>
      </Group>
      <Group label="그림 스타일" launcher={() => setState({ pane: 'format' })}>
        <div className="gallery pic-styles">
          {[
            ['단순형 프레임', { stroke: { color: '#ffffff', width: 6, dash: 'solid' }, shadow: { color: 'rgba(0,0,0,.35)', blur: 6, dx: 2, dy: 2 }, radius: 0 }],
            ['둥근 모서리', { stroke: null, shadow: null, radius: 18 }],
            ['그림자', { stroke: null, shadow: { color: 'rgba(0,0,0,.45)', blur: 12, dx: 5, dy: 5 }, radius: 0 }],
            ['검정 테두리', { stroke: { color: '#000000', width: 4, dash: 'solid' }, shadow: null, radius: 0 }],
            ['원형', { stroke: null, shadow: null, radius: 9999 }],
            ['부드러운 가장자리', { stroke: null, shadow: { color: 'rgba(0,0,0,.25)', blur: 20, dx: 0, dy: 0 }, radius: 10 }],
          ].map(([l, s]) => (
            <button
              key={l as string}
              type="button"
              className="gal-item pic"
              title={l as string}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => updateEls(getState().sel, (e) => { if (e.type === 'image') Object.assign(e, structuredClone(s)); })}
            >
              <img src={img.src} alt="" style={{ borderRadius: Math.min(20, (s as { radius: number }).radius), border: (s as { stroke: { width: number; color: string } | null }).stroke ? `3px solid ${(s as { stroke: { color: string } }).stroke.color}` : undefined, boxShadow: (s as { shadow: unknown }).shadow ? '2px 2px 5px rgba(0,0,0,.4)' : undefined }} />
            </button>
          ))}
        </div>
        <Col>
          <DropBtn icon={<span className="txt-ic">▭</span>} label="그림 테두리">
            {(close) => (
              <>
                <ColorPickRow none="윤곽선 없음" current={lineC} onPick={(c) => { if (c !== 'none') setLineC(c); shapeOutline(c); close(); }} />
                <OutlineMenu close={close} />
              </>
            )}
          </DropBtn>
          <DropBtn icon={<span className="txt-ic">✧</span>} label="그림 효과">
            {(close) => (
              <>
                <MenuItem label="그림자 없음" onClick={() => { setShadow('none'); close(); }} />
                <MenuItem label="바깥쪽 그림자" onClick={() => { setShadow('outer'); close(); }} />
                <MenuItem label="부드러운 그림자" onClick={() => { setShadow('soft'); close(); }} />
                <MenuItem label="네온" onClick={() => { setShadow('glow'); close(); }} />
              </>
            )}
          </DropBtn>
        </Col>
      </Group>
      <Group label="정렬">
        <DropBtn big icon={<Layers size={26} />} label="정렬">
          {(close) => <ArrangeMenu close={close} />}
        </DropBtn>
      </Group>
      <Group label="크기">
        <DropBtn big icon={<Crop size={26} />} label="자르기">
          {(close) => (
            <>
              <MenuTitle>가로 세로 비율</MenuTitle>
              {[
                ['원래대로', 0],
                ['1:1 정사각형', 1],
                ['4:3', 4 / 3],
                ['3:4', 3 / 4],
                ['16:9', 16 / 9],
                ['9:16', 9 / 16],
                ['3:2', 3 / 2],
              ].map(([l, r]) => (
                <MenuItem key={l as string} label={l as string} onClick={() => { cropToRatio(r as number); close(); }} />
              ))}
              <MenuSep />
              <MenuItem label="자르기 세부 설정..." onClick={() => { setState({ pane: 'format' }); close(); }} />
            </>
          )}
        </DropBtn>
        <SizeGroupInline els={els} />
      </Group>
    </>
  );
}

function SizeGroupInline({ els }: { els: { w: number; h: number }[] }) {
  const first = els[0];
  if (!first) return null;
  return (
    <Col>
      <Row>
        <span className="rlabel">↕</span>
        <NumField value={ptToCm(first.h)} step={0.1} min={0.01} suffix="cm" width={78} onChange={(v) => updateEls(getState().sel, (e) => { const nh = cmToPt(v); if (e.h) e.w = e.w * (nh / e.h); e.h = nh; })} />
      </Row>
      <Row>
        <span className="rlabel">↔</span>
        <NumField value={ptToCm(first.w)} step={0.1} min={0.01} suffix="cm" width={78} onChange={(v) => updateEls(getState().sel, (e) => { const nw = cmToPt(v); if (e.w) e.h = e.h * (nw / e.w); e.w = nw; })} />
      </Row>
    </Col>
  );
}

function cropToRatio(ratio: number) {
  updateEls(getState().sel, (e) => {
    if (e.type !== 'image') return;
    const nw = e.naturalW ?? e.w, nh = e.naturalH ?? e.h;
    const fullW = e.w / (1 - (e.crop?.[0] ?? 0) - (e.crop?.[2] ?? 0));
    const fullH = e.h / (1 - (e.crop?.[1] ?? 0) - (e.crop?.[3] ?? 0));
    if (!ratio) {
      e.crop = undefined;
      e.w = fullW;
      e.h = fullW * (nh / nw);
      return;
    }
    const imgRatio = nw / nh;
    let cl = 0, ct = 0;
    if (imgRatio > ratio) cl = (1 - ratio / imgRatio) / 2;
    else ct = (1 - imgRatio / ratio) / 2;
    e.crop = [cl, ct, cl, ct];
    const k = fullW * (1 - cl * 2);
    e.w = k;
    e.h = k / ratio;
    void fullH;
  });
}

/* ------------------------------------------------------------ 표 */

export function TableDesignTab() {
  const { table } = useSelection();
  const [fill, setFill] = useState('#4472c4');
  const theme = useEditor((s) => s.pres.theme);
  if (!table) return null;
  const set = (p: Partial<typeof table>) => updateEls([table.id], (e) => { if (e.type === 'table') Object.assign(e, p); });
  const colors = [theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6, theme.colors.dk1, '#7f7f7f'];
  return (
    <>
      <Group label="표 스타일 옵션">
        <Col>
          <label className="chk"><input type="checkbox" checked={table.headerRow} onChange={(e) => set({ headerRow: e.target.checked })} /> 머리글 행</label>
          <label className="chk"><input type="checkbox" checked={!!table.lastRow} onChange={(e) => set({ lastRow: e.target.checked })} /> 요약 행</label>
          <label className="chk"><input type="checkbox" checked={table.bandedRows} onChange={(e) => set({ bandedRows: e.target.checked })} /> 줄무늬 행</label>
        </Col>
        <Col>
          <label className="chk"><input type="checkbox" checked={table.firstCol} onChange={(e) => set({ firstCol: e.target.checked })} /> 첫째 열</label>
          <label className="chk"><input type="checkbox" checked={!!table.bandedCols} onChange={(e) => set({ bandedCols: e.target.checked })} /> 줄무늬 열</label>
        </Col>
      </Group>
      <Group label="표 스타일">
        <div className="gallery table-styles">
          {colors.map((c) => (
            <button key={c} type="button" className={`gal-item tstyle ${table.styleColor === c ? 'cur' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => set({ styleColor: c })}>
              <span style={{ background: c }} />
              <span style={{ background: shade(c, 0.82) }} />
              <span style={{ background: shade(c, 0.9) }} />
              <span style={{ background: shade(c, 0.82) }} />
            </button>
          ))}
        </div>
        <Col>
          <ColorBtn icon={<span className="txt-ic">🪣</span>} label="음영" title="셀 음영" color={fill} allowNone noneLabel="채우기 없음" onPick={(c) => { if (c !== 'none') setFill(c); cellFill(c); }} />
          <ColorBtn icon={<span className="txt-ic">▦</span>} label="테두리 색" title="테두리 색" color={table.borderColor} onPick={(c) => set({ borderColor: c })} />
          <DropBtn icon={<span className="txt-ic">═</span>} label="테두리 두께">
            {(close) => (
              <>
                {[0, 0.5, 1, 1.5, 2.25, 3].map((w) => (
                  <MenuItem key={w} label={w ? `${w}pt` : '테두리 없음'} onClick={() => { set({ borderWidth: w }); close(); }} />
                ))}
              </>
            )}
          </DropBtn>
        </Col>
      </Group>
    </>
  );
}

export function TableLayoutTab() {
  const { table } = useSelection();
  if (!table) return null;
  return (
    <>
      <Group label="표">
        <DropBtn big icon={<Table size={26} />} label="선택">
          {(close) => (
            <>
              <MenuItem label="표 선택" onClick={() => { selectTablePart('table'); close(); }} />
              <MenuItem label="열 선택" onClick={() => { selectTablePart('col'); close(); }} />
              <MenuItem label="행 선택" onClick={() => { selectTablePart('row'); close(); }} />
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="행 및 열">
        <DropBtn big icon={<Trash2 size={26} />} label="삭제">
          {(close) => (
            <>
              <MenuItem label="열 삭제" onClick={() => { deleteCols(); close(); }} />
              <MenuItem label="행 삭제" onClick={() => { deleteRows(); close(); }} />
              <MenuItem label="표 삭제" onClick={() => { import('../model/actions').then((m) => m.deleteSelection()); close(); }} />
            </>
          )}
        </DropBtn>
        <Btn big icon={<BetweenHorizontalStart size={26} />} label="위에 삽입" onClick={() => insertRow(false)} />
        <Btn big icon={<BetweenHorizontalStart size={26} style={{ transform: 'scaleY(-1)' }} />} label="아래에 삽입" onClick={() => insertRow(true)} />
        <Col>
          <Btn icon={<BetweenVerticalStart size={15} />} label="왼쪽에 삽입" onClick={() => insertCol(false)} />
          <Btn icon={<BetweenVerticalStart size={15} style={{ transform: 'scaleX(-1)' }} />} label="오른쪽에 삽입" onClick={() => insertCol(true)} />
        </Col>
      </Group>
      <Group label="병합">
        <Btn big icon={<TableCellsMerge size={26} />} label="셀 병합" onClick={mergeCells} />
        <Btn big icon={<SquareSplitHorizontal size={26} />} label="셀 분할" onClick={splitCells} />
      </Group>
      <Group label="셀 크기">
        <Col>
          <Btn icon={<span className="txt-ic">≡</span>} label="행 높이를 같게" onClick={() => distribute('rows')} />
          <Btn icon={<span className="txt-ic">|||</span>} label="열 너비를 같게" onClick={() => distribute('cols')} />
        </Col>
      </Group>
      <Group label="맞춤">
        <Col>
          <Row>
            <Btn icon={<AlignLeft size={16} />} title="텍스트 왼쪽 맞춤" onClick={() => setAlign('left')} />
            <Btn icon={<AlignCenter size={16} />} title="가운데 맞춤" onClick={() => setAlign('center')} />
            <Btn icon={<AlignRight size={16} />} title="텍스트 오른쪽 맞춤" onClick={() => setAlign('right')} />
          </Row>
          <Row>
            <Btn icon={<span className="txt-ic">⤒</span>} title="위쪽 맞춤" onClick={() => setVAlign('top')} />
            <Btn icon={<span className="txt-ic">⇕</span>} title="세로 가운데 맞춤" onClick={() => setVAlign('middle')} />
            <Btn icon={<span className="txt-ic">⤓</span>} title="아래쪽 맞춤" onClick={() => setVAlign('bottom')} />
          </Row>
        </Col>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 차트 */

export function ChartDesignTab() {
  const { first } = useSelection();
  if (!first || first.type !== 'chart') return null;
  const c = first;
  const set = (p: Partial<typeof c>) => updateEls([c.id], (e) => { if (e.type === 'chart') Object.assign(e, p); });
  const types: [ChartType, string][] = [
    ['column', '세로 막대형'],
    ['stackedColumn', '누적 세로 막대형'],
    ['bar', '가로 막대형'],
    ['stackedBar', '누적 가로 막대형'],
    ['line', '꺾은선형'],
    ['area', '영역형'],
    ['pie', '원형'],
    ['doughnut', '도넛형'],
    ['scatter', '분산형'],
    ['radar', '방사형'],
  ];
  return (
    <>
      <Group label="차트 레이아웃">
        <DropBtn big icon={<span className="txt-ic big">▤</span>} label="범례">
          {(close) => (
            <>
              {(['none', 'bottom', 'right', 'top', 'left'] as const).map((l) => (
                <MenuItem key={l} checked={c.legend === l} label={{ none: '없음', bottom: '아래쪽', right: '오른쪽', top: '위쪽', left: '왼쪽' }[l]} onClick={() => { set({ legend: l }); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
        <Col>
          <label className="chk"><input type="checkbox" checked={c.dataLabels} onChange={(e) => set({ dataLabels: e.target.checked })} /> 데이터 레이블</label>
          <label className="chk"><input type="checkbox" checked={c.gridlines} onChange={(e) => set({ gridlines: e.target.checked })} /> 눈금선</label>
          <label className="chk"><input type="checkbox" checked={!!c.title} onChange={(e) => set({ title: e.target.checked ? '차트 제목' : '' })} /> 차트 제목</label>
        </Col>
      </Group>
      <Group label="데이터">
        <Btn big icon={<Table size={26} />} label="데이터 편집" onClick={() => setState({ dialog: { kind: 'chartData', data: c.id } })} />
      </Group>
      <Group label="종류">
        <DropBtn big icon={<ChartColumn size={26} />} label="차트 종류 변경">
          {(close) => (
            <>
              {types.map(([t, l]) => (
                <MenuItem key={t} checked={c.chartType === t} label={l} onClick={() => { set({ chartType: t }); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
      </Group>
    </>
  );
}

export { ShapeIcon };
