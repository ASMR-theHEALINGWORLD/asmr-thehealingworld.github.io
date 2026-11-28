import {
  AArrowDown,
  AArrowUp,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  ChartColumn,
  ClipboardPaste,
  Copy,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  Music,
  Omega,
  Paintbrush,
  RemoveFormatting,
  Replace,
  Scissors,
  Search,
  Shapes,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Type,
  Underline,
  Video,
  Calendar,
  Hash,
  MousePointer2,
  Layers,
  LayoutTemplate,
  Columns2,
  FilePlus,
  RotateCw,
  BringToFront,
  Plus,
  Smile,
  Film,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { Btn, ColorBtn, DropBtn, Group, MenuItem, MenuSep, MenuTitle, Row, Col } from './ui';
import { FontPicker, SizePicker } from './FontPicker';
import { useTextFormat, useSelection } from './selinfo';
import {
  changeCase,
  clearFormatting,
  growFont,
  indent,
  setAlign,
  setBodyProp,
  setFontFamily,
  setFontSize,
  setHighlight,
  setTextColor,
  toggleList,
  toggleStyle,
  setVAlign,
  setLetterSpacing,
} from '../editor/textCommands';
import { getState, setState, updateEls, useEditor, toast } from '../model/store';
import {
  addSlide,
  alignSel,
  changeLayout,
  copyFormat,
  copySelection,
  cutSelection,
  distributeSel,
  flipSel,
  groupSel,
  insertChart,
  insertImageFiles,
  insertSymbolOrText,
  insertTable,
  insertWordArt,
  pasteClip,
  reorder,
  resetSlide,
  rotateSel,
  selectAll,
  ungroupSel,
  QUICK_STYLES,
} from '../model/actions';
import { LAYOUTS, layoutElements, newSlide, uid } from '../model/defaults';
import { SHAPE_GROUPS } from '../model/shapes';
import { ShapeIcon } from './ShapeIcon';
import type { ChartType, LayoutId, SlideElement } from '../model/types';
import { SlideThumb } from '../render/SlideView';

/* ------------------------------------------------------------ 공통 조각 */

export function ShapeGallery({ onPick, compact }: { onPick: (k: string) => void; compact?: boolean }) {
  return (
    <div className={`shape-gallery ${compact ? 'compact' : ''}`}>
      {SHAPE_GROUPS.map((g) => (
        <div key={g.name}>
          <div className="sg-title">{g.name}</div>
          <div className="sg-items">
            {g.items.map((it) => (
              <button key={it.kind} type="button" className="sg-item" title={it.label} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(it.kind)}>
                <ShapeIcon kind={it.kind} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function pickTool(k: string) {
  setState({ tool: k as never, sel: [], editing: null });
  toast('슬라이드에서 끌어서 그리세요 (Shift: 비율 유지)');
}

export function LayoutMenu({ onPick }: { onPick: (l: LayoutId) => void }) {
  const pres = useEditor((s) => s.pres);
  return (
    <div className="layout-menu">
      <MenuTitle>{pres.theme.name}</MenuTitle>
      <div className="layout-grid">
        {LAYOUTS.map((l) => {
          const s = newSlide(l.id, pres.width, pres.height);
          // 미리 보기에서 안내 문구가 보이도록
          s.elements = layoutElements(l.id, pres.width, pres.height).map((e) =>
            e.type === 'shape' && e.prompt ? { ...e, text: { ...e.text, html: `<div style="color:#999">${e.placeholder === 'title' ? '제목' : '텍스트'}</div>` }, stroke: { color: '#bbb', width: 1, dash: 'dash' } } : e,
          ) as SlideElement[];
          return (
            <button key={l.id} type="button" className="layout-item" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(l.id)}>
              <SlideThumb pres={pres} slide={s} index={0} width={112} />
              <span>{l.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ArrangeMenu({ close }: { close: () => void }) {
  const run = (fn: () => void) => () => {
    fn();
    close();
  };
  return (
    <>
      <MenuTitle>개체 순서</MenuTitle>
      <MenuItem icon={<BringToFront size={14} />} label="맨 앞으로 가져오기" shortcut="Ctrl+Shift+]" onClick={run(() => reorder('front'))} />
      <MenuItem label="앞으로 가져오기" onClick={run(() => reorder('forward'))} />
      <MenuItem label="맨 뒤로 보내기" shortcut="Ctrl+Shift+[" onClick={run(() => reorder('back'))} />
      <MenuItem label="뒤로 보내기" onClick={run(() => reorder('backward'))} />
      <MenuSep />
      <MenuTitle>개체 그룹화</MenuTitle>
      <MenuItem label="그룹" shortcut="Ctrl+G" onClick={run(groupSel)} />
      <MenuItem label="그룹 해제" shortcut="Ctrl+Shift+G" onClick={run(ungroupSel)} />
      <MenuSep />
      <MenuTitle>개체 위치</MenuTitle>
      <MenuItem label="왼쪽 맞춤" onClick={run(() => alignSel('left'))} />
      <MenuItem label="가운데 맞춤" onClick={run(() => alignSel('center'))} />
      <MenuItem label="오른쪽 맞춤" onClick={run(() => alignSel('right'))} />
      <MenuItem label="위쪽 맞춤" onClick={run(() => alignSel('top'))} />
      <MenuItem label="중간 맞춤" onClick={run(() => alignSel('middle'))} />
      <MenuItem label="아래쪽 맞춤" onClick={run(() => alignSel('bottom'))} />
      <MenuItem label="가로 간격을 동일하게" onClick={run(() => distributeSel('h'))} />
      <MenuItem label="세로 간격을 동일하게" onClick={run(() => distributeSel('v'))} />
      <MenuSep />
      <MenuItem icon={<RotateCw size={14} />} label="오른쪽으로 90도 회전" onClick={run(() => rotateSel(90))} />
      <MenuItem label="왼쪽으로 90도 회전" onClick={run(() => rotateSel(-90))} />
      <MenuItem label="상하 대칭" onClick={run(() => flipSel('v'))} />
      <MenuItem label="좌우 대칭" onClick={run(() => flipSel('h'))} />
      <MenuSep />
      <MenuItem icon={<Layers size={14} />} label="선택 창..." shortcut="Alt+F10" onClick={run(() => setState({ pane: 'selection' }))} />
    </>
  );
}

/** 도형 채우기/윤곽선/효과 */
export function shapeFill(c: string) {
  updateEls(getState().sel, (e) => {
    const apply = (x: typeof e) => {
      if (x.type === 'shape') {
        x.fill = c === 'none' ? { type: 'none' } : { type: 'solid', color: c };
        if (x.textbox && c !== 'none') x.textbox = x.textbox; // 텍스트 상자도 채우기 가능
      }
      if (x.type === 'group') x.children.forEach(apply);
    };
    apply(e);
  });
}

export function shapeOutline(c: string) {
  updateEls(getState().sel, (e) => {
    const apply = (x: typeof e) => {
      if (x.type === 'shape' || x.type === 'image') x.stroke = c === 'none' ? null : { width: x.stroke?.width ?? 1, dash: x.stroke?.dash ?? 'solid', color: c };
      if (x.type === 'line') x.stroke.color = c === 'none' ? 'transparent' : c;
      if (x.type === 'table') x.borderColor = c === 'none' ? 'transparent' : c;
      if (x.type === 'group') x.children.forEach(apply);
    };
    apply(e);
  });
}

export function outlineWidth(w: number) {
  updateEls(getState().sel, (e) => {
    const apply = (x: typeof e) => {
      if (x.type === 'shape' || x.type === 'image') x.stroke = { color: x.stroke?.color ?? '#000000', dash: x.stroke?.dash ?? 'solid', width: w };
      if (x.type === 'line') x.stroke.width = w;
      if (x.type === 'table') x.borderWidth = w;
      if (x.type === 'group') x.children.forEach(apply);
    };
    apply(e);
  });
}

export function outlineDash(d: string) {
  updateEls(getState().sel, (e) => {
    const apply = (x: typeof e) => {
      if ((x.type === 'shape' || x.type === 'image') && x.stroke) x.stroke.dash = d as never;
      if (x.type === 'line') x.stroke.dash = d as never;
      if (x.type === 'group') x.children.forEach(apply);
    };
    apply(e);
  });
}

export function setShadow(kind: 'none' | 'outer' | 'soft' | 'strong' | 'glow') {
  const map = {
    none: null,
    outer: { color: 'rgba(0,0,0,0.35)', blur: 4, dx: 3, dy: 3 },
    soft: { color: 'rgba(0,0,0,0.25)', blur: 12, dx: 0, dy: 4 },
    strong: { color: 'rgba(0,0,0,0.55)', blur: 6, dx: 6, dy: 6 },
    glow: { color: 'rgba(255,192,0,0.85)', blur: 10, dx: 0, dy: 0 },
  } as const;
  updateEls(getState().sel, (e) => {
    const apply = (x: typeof e) => {
      if (x.type === 'shape' || x.type === 'image' || x.type === 'line') x.shadow = map[kind] ? { ...map[kind]! } : null;
      if (x.type === 'group') x.children.forEach(apply);
    };
    apply(e);
  });
}

export function OutlineMenu({ close }: { close: () => void }) {
  return (
    <>
      <MenuTitle>두께</MenuTitle>
      {[0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6].map((w) => (
        <MenuItem key={w} label={<span className="w-sample"><span style={{ height: Math.max(1, w) }} /> {w}pt</span>} onClick={() => { outlineWidth(w); close(); }} />
      ))}
      <MenuSep />
      <MenuTitle>대시</MenuTitle>
      {(['solid', 'dash', 'dot', 'dashDot', 'longDash', 'longDashDot'] as const).map((d) => (
        <MenuItem key={d} label={{ solid: '실선', dash: '파선', dot: '둥근 점선', dashDot: '파선-점선', longDash: '긴 파선', longDashDot: '긴 파선-점선' }[d]} onClick={() => { outlineDash(d); close(); }} />
      ))}
      <MenuSep />
      <MenuTitle>화살표 (선)</MenuTitle>
      {(['none', 'triangle', 'arrow', 'stealth', 'diamond', 'oval'] as const).map((a) => (
        <MenuItem
          key={a}
          label={{ none: '화살표 없음', triangle: '삼각형 화살표', arrow: '열린 화살표', stealth: '스텔스 화살표', diamond: '다이아몬드', oval: '타원' }[a]}
          onClick={() => {
            updateEls(getState().sel, (e) => {
              if (e.type === 'line') e.endArrow = a;
            });
            close();
          }}
        />
      ))}
    </>
  );
}

export function EffectsMenu({ close }: { close: () => void }) {
  return (
    <>
      <MenuTitle>그림자</MenuTitle>
      <MenuItem label="그림자 없음" onClick={() => { setShadow('none'); close(); }} />
      <MenuItem label="바깥쪽 오프셋" onClick={() => { setShadow('outer'); close(); }} />
      <MenuItem label="부드러운 그림자" onClick={() => { setShadow('soft'); close(); }} />
      <MenuItem label="진한 그림자" onClick={() => { setShadow('strong'); close(); }} />
      <MenuItem label="네온 (주황)" onClick={() => { setShadow('glow'); close(); }} />
      <MenuSep />
      <MenuTitle>투명도</MenuTitle>
      {[0, 0.25, 0.5, 0.75].map((t) => (
        <MenuItem key={t} label={`${t * 100}%`} onClick={() => { updateEls(getState().sel, (e) => { e.opacity = 1 - t; }); close(); }} />
      ))}
      <MenuSep />
      <MenuItem label="도형 서식 창 열기..." onClick={() => { setState({ pane: 'format' }); close(); }} />
    </>
  );
}

export function QuickStyles({ close }: { close: () => void }) {
  const theme = useEditor((s) => s.pres.theme);
  const accents = [theme.colors.dk1, theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6];
  return (
    <div className="quick-styles">
      {[0, 1, 2, 3].map((row) =>
        accents.map((a, i) => {
          const st = QUICK_STYLES(a)[row];
          return (
            <button
              key={`${row}-${i}`}
              type="button"
              className="qs"
              style={{ background: st.fill, border: `2px solid ${st.stroke ?? st.fill}`, color: st.text }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                updateEls(getState().sel, (e) => {
                  if (e.type === 'shape') {
                    e.fill = { type: 'solid', color: st.fill };
                    e.stroke = st.stroke ? { color: st.stroke, width: row === 1 ? 2 : 1, dash: 'solid' } : null;
                    e.text.color = st.text;
                  }
                });
                close();
              }}
            >
              Abc
            </button>
          );
        }),
      )}
    </div>
  );
}

/* ------------------------------------------------------------ 홈 */

export function HomeTab() {
  const f = useTextFormat();
  const { els } = useSelection();
  const hasSel = els.length > 0;
  const editing = useEditor((s) => s.editing);
  const painter = useEditor((s) => s.painter);
  const [lastColor, setLastColor] = useState('#ff0000');
  const [lastHl, setLastHl] = useState('#ffff00');
  const [lastFill, setLastFill] = useState('#4472c4');
  const [lastLine, setLastLine] = useState('#000000');
  const textOk = hasSel || !!editing;

  return (
    <>
      <Group label="클립보드">
        <DropBtn
          big
          split
          icon={<ClipboardPaste size={26} />}
          label="붙여넣기"
          title="붙여넣기 (Ctrl+V)"
          onMain={async () => {
            try {
              const t = await navigator.clipboard.readText();
              const { parseClipText } = await import('../model/actions');
              const d = parseClipText(t);
              if (d) pasteClip(d);
              else if (!pasteClip()) toast('Ctrl+V 로 붙여 넣으세요');
            } catch {
              if (!pasteClip()) toast('Ctrl+V 로 붙여 넣으세요');
            }
          }}
        >
          {(close) => (
            <>
              <MenuItem label="붙여넣기" shortcut="Ctrl+V" onClick={() => { pasteClip(); close(); }} />
              <MenuItem label="텍스트만 유지" shortcut="Ctrl+Shift+V" onClick={() => { toast('글자 편집 중 Ctrl+Shift+V 를 누르면 서식 없이 붙여 넣어요'); close(); }} />
            </>
          )}
        </DropBtn>
        <Col>
          <Btn icon={<Scissors size={15} />} label="잘라내기" title="잘라내기 (Ctrl+X)" onClick={() => (editing ? document.execCommand('cut') : cutSelection())} disabled={!textOk} />
          <Btn icon={<Copy size={15} />} label="복사" title="복사 (Ctrl+C)" onClick={() => (editing ? document.execCommand('copy') : copySelection())} disabled={!textOk} />
          <Btn icon={<Paintbrush size={15} />} label="서식 복사" title="서식 복사 (Ctrl+Shift+C). 두 번 클릭하면 여러 번 적용" active={!!painter} onClick={() => (painter ? setState({ painter: null }) : copyFormat())} disabled={!hasSel && !painter} />
        </Col>
      </Group>

      <Group label="슬라이드">
        <DropBtn big split icon={<FilePlus size={26} />} label="새 슬라이드" title="새 슬라이드 (Ctrl+M)" onMain={() => addSlide()}>
          {(close) => <LayoutMenu onPick={(l) => { addSlide(l); close(); }} />}
        </DropBtn>
        <Col>
          <DropBtn icon={<LayoutTemplate size={15} />} label="레이아웃">
            {(close) => <LayoutMenu onPick={(l) => { changeLayout(l); close(); }} />}
          </DropBtn>
          <Btn icon={<RotateCw size={15} />} label="다시 설정" onClick={resetSlide} />
          <DropBtn icon={<Columns2 size={15} />} label="구역">
            {(close) => (
              <>
                <MenuItem
                  label="구역 추가"
                  onClick={() => {
                    const name = prompt('구역 이름', '제목 없는 구역');
                    if (name) {
                      const st = getState();
                      import('../model/store').then(({ updateSlide }) => updateSlide((s) => { s.section = name; }, undefined, st.cur));
                    }
                    close();
                  }}
                />
                <MenuItem
                  label="구역 제거"
                  onClick={() => {
                    import('../model/store').then(({ updateSlide }) => updateSlide((s) => { delete s.section; }));
                    close();
                  }}
                />
              </>
            )}
          </DropBtn>
        </Col>
      </Group>

      <Group label="글꼴" launcher={() => setState({ pane: 'format' })}>
        <Col>
          <Row>
            <FontPicker value={f.family} onPick={setFontFamily} />
            <SizePicker value={f.size} onPick={setFontSize} />
            <Btn icon={<AArrowUp size={16} />} title="글꼴 크기 크게 (Ctrl+Shift+>)" onClick={() => growFont(1)} disabled={!textOk} />
            <Btn icon={<AArrowDown size={16} />} title="글꼴 크기 작게 (Ctrl+Shift+<)" onClick={() => growFont(-1)} disabled={!textOk} />
            <Btn icon={<RemoveFormatting size={16} />} title="모든 서식 지우기 (Ctrl+Space)" onClick={clearFormatting} disabled={!textOk} />
          </Row>
          <Row>
            <Btn icon={<Bold size={16} />} title="굵게 (Ctrl+B)" active={f.bold} onClick={() => toggleStyle('bold')} disabled={!textOk} />
            <Btn icon={<Italic size={16} />} title="기울임꼴 (Ctrl+I)" active={f.italic} onClick={() => toggleStyle('italic')} disabled={!textOk} />
            <Btn icon={<Underline size={16} />} title="밑줄 (Ctrl+U)" active={f.underline} onClick={() => toggleStyle('underline')} disabled={!textOk} />
            <Btn icon={<Strikethrough size={16} />} title="취소선" active={f.strike} onClick={() => toggleStyle('strikeThrough')} disabled={!textOk} />
            <Btn icon={<Superscript size={16} />} title="위 첨자 (Ctrl+Shift+=)" active={f.sup} onClick={() => toggleStyle('superscript')} disabled={!textOk} />
            <Btn icon={<Subscript size={16} />} title="아래 첨자 (Ctrl+=)" active={f.sub} onClick={() => toggleStyle('subscript')} disabled={!textOk} />
            <DropBtn icon={<span className="txt-ic">AV</span>} title="문자 간격">
              {(close) => (
                <>
                  {[
                    ['매우 좁게', -3],
                    ['좁게', -1.5],
                    ['표준', 0],
                    ['넓게', 3],
                    ['매우 넓게', 6],
                  ].map(([l, v]) => (
                    <MenuItem key={l as string} label={l as string} onClick={() => { setLetterSpacing(v as number); close(); }} />
                  ))}
                </>
              )}
            </DropBtn>
            <DropBtn icon={<span className="txt-ic">Aa</span>} title="대/소문자 바꾸기 (Shift+F3)">
              {(close) => (
                <>
                  <MenuItem label="문장의 첫 글자를 대문자로." onClick={() => { changeCase('sentence'); close(); }} />
                  <MenuItem label="소문자" onClick={() => { changeCase('lower'); close(); }} />
                  <MenuItem label="대문자" onClick={() => { changeCase('upper'); close(); }} />
                  <MenuItem label="각 단어를 대문자로" onClick={() => { changeCase('title'); close(); }} />
                  <MenuItem label="대/소문자 전환" onClick={() => { changeCase('toggle'); close(); }} />
                </>
              )}
            </DropBtn>
            <ColorBtn icon={<Highlighter size={15} />} title="텍스트 강조 색" color={lastHl} allowNone noneLabel="색 없음" onPick={(c) => { if (c !== 'none') setLastHl(c); setHighlight(c); }} />
            <ColorBtn icon={<Baseline size={15} />} title="글꼴 색" color={lastColor} onPick={(c) => { setLastColor(c); setTextColor(c); }} />
          </Row>
        </Col>
      </Group>

      <Group label="단락" launcher={() => setState({ pane: 'format' })}>
        <Col>
          <Row>
            <DropBtn split icon={<List size={16} />} title="글머리 기호" active={f.ul} onMain={() => toggleList('ul')}>
              {(close) => (
                <div className="bullet-grid">
                  {[
                    ['disc', '●'],
                    ['circle', '○'],
                    ['square', '■'],
                    ['"✓  "', '✓'],
                    ['"➢  "', '➢'],
                    ['"◆  "', '◆'],
                    ['"–  "', '–'],
                    ['"★  "', '★'],
                  ].map(([v, l]) => (
                    <button key={v} type="button" className="bullet-opt" onMouseDown={(e) => e.preventDefault()} onClick={() => { toggleList('ul', v); close(); }}>
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </DropBtn>
            <DropBtn split icon={<ListOrdered size={16} />} title="번호 매기기" active={f.ol} onMain={() => toggleList('ol')}>
              {(close) => (
                <div className="bullet-grid">
                  {[
                    ['decimal', '1. 2. 3.'],
                    ['upper-alpha', 'A. B. C.'],
                    ['lower-alpha', 'a. b. c.'],
                    ['upper-roman', 'I. II. III.'],
                    ['lower-roman', 'i. ii. iii.'],
                    ['hangul', '가. 나. 다.'],
                    ['hangul-consonant', 'ㄱ. ㄴ. ㄷ.'],
                    ['decimal-leading-zero', '01. 02.'],
                    ['circled-decimal', '① ② ③'],
                  ].map(([v, l]) => (
                    <button key={v} type="button" className="bullet-opt wide" onMouseDown={(e) => e.preventDefault()} onClick={() => { toggleList('ol', v === 'circled-decimal' ? 'decimal' : v); close(); }}>
                      {l}
                    </button>
                  ))}
                </div>
              )}
            </DropBtn>
            <Btn icon={<ListIndentDecrease size={16} />} title="목록 수준 줄임 (Shift+Tab)" onClick={() => indent(-1)} disabled={!textOk} />
            <Btn icon={<ListIndentIncrease size={16} />} title="목록 수준 늘림 (Tab)" onClick={() => indent(1)} disabled={!textOk} />
            <DropBtn icon={<span className="txt-ic">↕≡</span>} title="줄 간격">
              {(close) => (
                <>
                  {[1.0, 1.15, 1.5, 2.0, 2.5, 3.0].map((v) => (
                    <MenuItem key={v} label={v.toFixed(2).replace(/0$/, '')} onClick={() => { setBodyProp((t) => { t.lineHeight = v; }); close(); }} />
                  ))}
                  <MenuSep />
                  <MenuItem label="줄 간격 옵션..." onClick={() => { setState({ pane: 'format' }); close(); }} />
                </>
              )}
            </DropBtn>
          </Row>
          <Row>
            <Btn icon={<AlignLeft size={16} />} title="왼쪽 맞춤 (Ctrl+L)" active={f.align === 'left'} onClick={() => setAlign('left')} disabled={!textOk} />
            <Btn icon={<AlignCenter size={16} />} title="가운데 맞춤 (Ctrl+E)" active={f.align === 'center'} onClick={() => setAlign('center')} disabled={!textOk} />
            <Btn icon={<AlignRight size={16} />} title="오른쪽 맞춤 (Ctrl+R)" active={f.align === 'right'} onClick={() => setAlign('right')} disabled={!textOk} />
            <Btn icon={<AlignJustify size={16} />} title="양쪽 맞춤 (Ctrl+J)" active={f.align === 'justify'} onClick={() => setAlign('justify')} disabled={!textOk} />
            <DropBtn icon={<Columns2 size={16} />} title="단 추가 또는 제거">
              {(close) => (
                <>
                  {[1, 2, 3].map((n) => (
                    <MenuItem key={n} label={`${n}단`} onClick={() => { setBodyProp((t) => { t.columns = n; }); close(); }} />
                  ))}
                </>
              )}
            </DropBtn>
            <DropBtn icon={<span className="txt-ic">⇅A</span>} title="텍스트 방향 / 맞춤">
              {(close) => (
                <>
                  <MenuTitle>텍스트 방향</MenuTitle>
                  <MenuItem label="가로" onClick={() => { setBodyProp((t) => { t.direction = 'horizontal'; }); close(); }} />
                  <MenuItem label="세로 (스택형)" onClick={() => { setBodyProp((t) => { t.direction = 'vertical'; }); close(); }} />
                  <MenuSep />
                  <MenuTitle>텍스트 맞춤</MenuTitle>
                  <MenuItem label="위쪽" onClick={() => { setVAlign('top'); close(); }} />
                  <MenuItem label="중간" onClick={() => { setVAlign('middle'); close(); }} />
                  <MenuItem label="아래쪽" onClick={() => { setVAlign('bottom'); close(); }} />
                </>
              )}
            </DropBtn>
          </Row>
        </Col>
      </Group>

      <Group label="그리기" launcher={() => setState({ pane: 'format' })}>
        <DropBtn big icon={<Shapes size={26} />} label="도형" menuClass="wide-pop">
          {(close) => <ShapeGallery onPick={(k) => { pickTool(k); close(); }} />}
        </DropBtn>
        <DropBtn big icon={<Layers size={26} />} label="정렬" disabled={!hasSel}>
          {(close) => <ArrangeMenu close={close} />}
        </DropBtn>
        <DropBtn big icon={<span className="qs-ic">Abc</span>} label="빠른 스타일" disabled={!hasSel}>
          {(close) => <QuickStyles close={close} />}
        </DropBtn>
        <Col>
          <ColorBtn icon={<span className="txt-ic">🪣</span>} title="도형 채우기" label="도형 채우기" color={lastFill} allowNone onPick={(c) => { if (c !== 'none') setLastFill(c); shapeFill(c); }} />
          <ColorBtn icon={<span className="txt-ic">▭</span>} title="도형 윤곽선" label="도형 윤곽선" color={lastLine} allowNone noneLabel="윤곽선 없음" onPick={(c) => { if (c !== 'none') setLastLine(c); shapeOutline(c); }} />
          <DropBtn icon={<span className="txt-ic">✧</span>} label="도형 효과" disabled={!hasSel}>
            {(close) => <EffectsMenu close={close} />}
          </DropBtn>
        </Col>
      </Group>

      <Group label="편집">
        <Col>
          <Btn icon={<Search size={15} />} label="찾기" title="찾기 (Ctrl+F)" onClick={() => setState({ dialog: { kind: 'find', data: 'find' } })} />
          <Btn icon={<Replace size={15} />} label="바꾸기" title="바꾸기 (Ctrl+H)" onClick={() => setState({ dialog: { kind: 'find', data: 'replace' } })} />
          <DropBtn icon={<MousePointer2 size={15} />} label="선택">
            {(close) => (
              <>
                <MenuItem label="모두 선택" shortcut="Ctrl+A" onClick={() => { selectAll(); close(); }} />
                <MenuItem label="선택 창..." shortcut="Alt+F10" onClick={() => { setState({ pane: 'selection' }); close(); }} />
              </>
            )}
          </DropBtn>
        </Col>
      </Group>
    </>
  );
}

/* ------------------------------------------------------------ 삽입 */

function TablePicker({ onPick }: { onPick: (r: number, c: number) => void }) {
  const [hover, setHover] = useState<[number, number]>([0, 0]);
  return (
    <div className="table-picker">
      <div className="tp-label">{hover[0] ? `${hover[1]}x${hover[0]} 표` : '표 삽입'}</div>
      <div className="tp-grid" onMouseLeave={() => setHover([0, 0])}>
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 10 }, (_, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              className={`tp-cell ${r < hover[0] && c < hover[1] ? 'on' : ''}`}
              onMouseEnter={() => setHover([r + 1, c + 1])}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(r + 1, c + 1)}
            />
          )),
        )}
      </div>
      <MenuSep />
      <MenuItem
        label="표 삽입..."
        onClick={() => {
          const v = prompt('열 개수 x 행 개수 (예: 5x3)', '5x2');
          const m = v?.match(/(\d+)\s*[xX×*]\s*(\d+)/);
          if (m) onPick(Math.min(50, +m[2]), Math.min(30, +m[1]));
        }}
      />
    </div>
  );
}

const SYMBOLS = '©®™°±×÷≠≤≥∞√∑∏∫∂∆∇πΩαβγδεθλμσφψω←↑→↓↔⇒⇔∀∃∈∉∩∪⊂⊃∧∨¬∴∵※★☆♥♡♠♣♦◆◇■□▲△▼▽●○◎◐◑☎☏✓✔✕✖✗✘❶❷❸❹❺①②③④⑤⑥⑦⑧⑨⑩ⓐⓑⓒ㈜℃℉€£¥₩¢§¶†‡•…‰′″「」『』【】《》〈〉'.split('');
const EMOJI = '😀😃😄😁😆😅😂🙂😉😊😍🤔😎😢😭😡👍👎👏🙏💪🎉🎊🎁🏆🥇⭐🌟✨🔥💡📌📎📊📈📉📅⏰✅❌⚠️❓❗💬📢🔔🎯🚀🌈☀️🌙⛄🌸🍀🍎☕🏠🚗✈️💻📱📷🎵🎬📚✏️🔍🔒🔑❤️💙💚💛💜🖤'.match(/\p{Extended_Pictographic}️?/gu) ?? [];

export function InsertTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLInputElement>(null);
  const { els } = useSelection();
  const pres = useEditor((s) => s.pres);
  return (
    <>
      <Group label="슬라이드">
        <DropBtn big split icon={<FilePlus size={26} />} label="새 슬라이드" onMain={() => addSlide()}>
          {(close) => <LayoutMenu onPick={(l) => { addSlide(l); close(); }} />}
        </DropBtn>
      </Group>
      <Group label="표">
        <DropBtn big icon={<Table size={26} />} label="표">
          {(close) => <TablePicker onPick={(r, c) => { insertTable(r, c); close(); }} />}
        </DropBtn>
      </Group>
      <Group label="이미지">
        <Btn big icon={<ImageIcon size={26} />} label="그림" title="이 디바이스의 그림 삽입" onClick={() => fileRef.current?.click()} />
        <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) insertImageFiles(e.target.files); e.target.value = ''; }} />
        <Btn
          big
          icon={<span className="txt-ic big">🌐</span>}
          label="온라인 그림"
          title="그림 주소(URL)로 삽입"
          onClick={async () => {
            const url = prompt('그림 주소(URL)를 붙여 넣으세요');
            if (!url) return;
            try {
              const r = await fetch(url);
              const b = await r.blob();
              insertImageFiles([new File([b], 'image', { type: b.type || 'image/png' })]);
            } catch {
              toast('그림을 가져오지 못했어요 (사이트가 막았을 수 있어요). 그림을 저장한 뒤 [그림] 으로 넣어 주세요');
            }
          }}
        />
      </Group>
      <Group label="일러스트레이션">
        <DropBtn big icon={<Shapes size={26} />} label="도형" menuClass="wide-pop">
          {(close) => <ShapeGallery onPick={(k) => { pickTool(k); close(); }} />}
        </DropBtn>
        <DropBtn big icon={<Smile size={26} />} label="아이콘" menuClass="wide-pop">
          {(close) => (
            <div className="emoji-grid">
              {EMOJI.map((e, i) => (
                <button key={i} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => { insertIcon(e); close(); }}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </DropBtn>
        <DropBtn big icon={<ChartColumn size={26} />} label="차트">
          {(close) => (
            <>
              {(
                [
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
                ] as [ChartType, string][]
              ).map(([t, l]) => (
                <MenuItem key={t} label={l} onClick={() => { insertChart(t); close(); }} />
              ))}
            </>
          )}
        </DropBtn>
      </Group>
      <Group label="링크">
        <Btn big icon={<Link size={26} />} label="링크" title="링크 (Ctrl+K)" disabled={!els.length && !getState().editing} onClick={() => setState({ dialog: { kind: 'link' } })} />
      </Group>
      <Group label="텍스트">
        <DropBtn big split icon={<Type size={26} />} label="텍스트 상자" onMain={() => pickTool('textbox')}>
          {(close) => (
            <>
              <MenuItem label="가로 텍스트 상자 그리기" onClick={() => { pickTool('textbox'); close(); }} />
              <MenuItem label="세로 텍스트 상자" onClick={() => { pickTool('verticalTextbox'); close(); }} />
            </>
          )}
        </DropBtn>
        <Btn big icon={<span className="txt-ic big">▭</span>} label="머리글/바닥글" onClick={() => setState({ dialog: { kind: 'headerFooter' } })} />
        <DropBtn big icon={<span className="wordart-ic">A</span>} label="WordArt">
          {(close) => (
            <div className="wordart-grid">
              {[
                { color: pres.theme.colors.dk1 },
                { color: pres.theme.colors.accent1, shadow: true },
                { color: '#ffffff', outline: pres.theme.colors.accent1 },
                { color: pres.theme.colors.accent2, outline: '#ffffff', shadow: true },
                { color: '#000000', gradient: [pres.theme.colors.accent1, pres.theme.colors.accent2] as [string, string] },
                { color: '#000000', gradient: ['#f7971e', '#ffd200'] as [string, string], shadow: true },
                { color: pres.theme.colors.accent4, outline: pres.theme.colors.dk1 },
                { color: '#ffffff', outline: '#000000', shadow: true },
              ].map((s, i) => (
                <button
                  key={i}
                  type="button"
                  className="wa"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { insertWordArt(s); close(); }}
                  style={{
                    color: s.gradient ? 'transparent' : s.color,
                    WebkitTextStroke: s.outline ? `1px ${s.outline}` : undefined,
                    textShadow: s.shadow ? '2px 2px 3px rgba(0,0,0,.35)' : undefined,
                    background: s.gradient ? `linear-gradient(90deg, ${s.gradient[0]}, ${s.gradient[1]})` : undefined,
                    WebkitBackgroundClip: s.gradient ? 'text' : undefined,
                  }}
                >
                  A
                </button>
              ))}
            </div>
          )}
        </DropBtn>
        <Col>
          <Btn icon={<Calendar size={15} />} label="날짜 및 시간" onClick={() => insertSymbolOrText(new Date().toLocaleDateString('ko-KR'))} />
          <Btn icon={<Hash size={15} />} label="슬라이드 번호" onClick={() => insertSymbolOrText('{{slide}}')} />
        </Col>
      </Group>
      <Group label="기호">
        <DropBtn big icon={<Omega size={26} />} label="기호" menuClass="wide-pop">
          {(close) => (
            <div className="symbol-grid">
              {SYMBOLS.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (!document.execCommand('insertText', false, s) || !getState().editing) insertSymbolOrText(s);
                    close();
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </DropBtn>
      </Group>
      <Group label="미디어">
        <DropBtn big icon={<Video size={26} />} label="비디오">
          {(close) => (
            <>
              <MenuItem icon={<Film size={14} />} label="이 디바이스..." onClick={() => { mediaRef.current?.click(); close(); }} />
              <MenuItem
                label="YouTube 동영상..."
                onClick={() => {
                  const u = prompt('YouTube 주소');
                  if (u) import('../model/actions').then((m) => m.insertYouTube(u));
                  close();
                }}
              />
            </>
          )}
        </DropBtn>
        <input ref={mediaRef} type="file" accept="video/*" hidden onChange={(e) => { if (e.target.files) insertImageFiles(e.target.files); e.target.value = ''; }} />
        <Btn big icon={<Music size={26} />} label="오디오" onClick={() => audioRef.current?.click()} />
        <input ref={audioRef} type="file" accept="audio/*" hidden onChange={(e) => { if (e.target.files) insertImageFiles(e.target.files); e.target.value = ''; }} />
      </Group>
    </>
  );
}

function insertIcon(emoji: string) {
  const st = getState();
  const theme = st.pres.theme;
  void theme;
  const size = 96;
  import('../model/actions').then(({ addElements }) =>
    addElements([
      {
        id: uid(),
        type: 'shape',
        shape: 'rect',
        textbox: true,
        x: st.pres.width / 2 - size / 2,
        y: st.pres.height / 2 - size / 2,
        w: size,
        h: size,
        rot: 0,
        fill: { type: 'none' },
        stroke: null,
        name: '아이콘',
        text: {
          html: `<div>${emoji}</div>`,
          vAlign: 'middle',
          inset: [0, 0, 0, 0],
          autofit: 'none',
          wrap: false,
          fontFamily: '',
          fontSize: 72,
          color: '',
          align: 'center',
          lineHeight: 1,
        },
      },
    ]),
  );
}

export const _ui: ReactNode = null;
export { Plus };
