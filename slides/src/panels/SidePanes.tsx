import { useState, type ReactNode } from 'react';
import { X, Eye, EyeOff, Lock, Unlock, ArrowUp, ArrowDown, Play, Trash2 } from 'lucide-react';
import type { Draft } from 'immer';
import { commit, getState, select, setState, updateEls, updateSlide, useEditor } from '../model/store';
import { useSelection } from '../ribbon/selinfo';
import { NumField, ptToCm, cmToPt } from '../ribbon/ui';
import type { Fill, SlideElement, Stroke, ShapeEl, ImageEl, LineEl } from '../model/types';
import { fillMainColor, toHex, colorAlpha, withAlpha } from '../model/defaults';
import { setBodyProp } from '../editor/textCommands';
import { readFileAsDataURL } from '../model/actions';
import { SHAPE_LABEL } from '../model/shapes';
import { effectName, KIND_COLOR, KIND_LABEL } from '../show/effects';
import { deleteAnimation, moveAnimation, updateAnimation } from '../model/anim';
import { htmlToText } from '../render/TextContent';
import { resolveColor } from '../render/paint';

function Section({ title, children, open: initial = true }: { title: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="fp-sec">
      <button type="button" className="fp-head" onClick={() => setOpen(!open)}>
        <span>{open ? '▾' : '▸'}</span> {title}
      </button>
      {open && <div className="fp-body">{children}</div>}
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="fp-field">
    <span>{label}</span>
    <div>{children}</div>
  </label>
);

function ColorInput({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const theme = useEditor((s) => s.pres.theme);
  return <input type="color" className="fp-color" value={toHex(resolveColor(value || '#000000', theme))} onChange={(e) => onChange(e.target.value)} />;
}

function Slider({ value, min, max, step = 1, onChange, suffix = '' }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <span className="fp-slider">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
      <em>
        {Math.round(value * 100) / 100}
        {suffix}
      </em>
    </span>
  );
}

/* ------------------------------------------------------------ 채우기 편집 */

function FillEditor({ fill, onChange, allowTheme }: { fill: Fill | undefined; onChange: (f: Fill | undefined) => void; allowTheme?: boolean }) {
  const theme = useEditor((s) => s.pres.theme);
  const type = fill?.type ?? (allowTheme ? 'theme' : 'none');
  const main = fillMainColor(fill);
  return (
    <>
      <div className="fp-radios">
        {allowTheme && (
          <label>
            <input type="radio" checked={type === 'theme'} onChange={() => onChange(undefined)} /> 테마 기본
          </label>
        )}
        <label>
          <input type="radio" checked={type === 'none'} onChange={() => onChange({ type: 'none' })} /> 채우기 없음
        </label>
        <label>
          <input type="radio" checked={type === 'solid'} onChange={() => onChange({ type: 'solid', color: main })} /> 단색 채우기
        </label>
        <label>
          <input
            type="radio"
            checked={type === 'gradient'}
            onChange={() => onChange({ type: 'gradient', kind: 'linear', angle: 90, stops: [{ pos: 0, color: main }, { pos: 100, color: '#ffffff' }] })}
          />{' '}
          그라데이션 채우기
        </label>
        <label>
          <input
            type="radio"
            checked={type === 'image'}
            onChange={() => {
              const inp = document.createElement('input');
              inp.type = 'file';
              inp.accept = 'image/*';
              inp.onchange = async () => {
                const f = inp.files?.[0];
                if (f) onChange({ type: 'image', src: await readFileAsDataURL(f), mode: 'stretch' });
              };
              inp.click();
            }}
          />{' '}
          그림 채우기
        </label>
      </div>
      {fill?.type === 'solid' && (
        <>
          <Field label="색">
            <ColorInput value={fill.color} onChange={(c) => onChange({ type: 'solid', color: withAlpha(c, colorAlpha(fill.color)) })} />
          </Field>
          <Field label="투명도">
            <Slider value={Math.round((1 - colorAlpha(fill.color)) * 100)} min={0} max={100} suffix="%" onChange={(v) => onChange({ type: 'solid', color: withAlpha(toHex(resolveColor(fill.color, theme)), 1 - v / 100) })} />
          </Field>
        </>
      )}
      {fill?.type === 'gradient' && (
        <>
          <Field label="종류">
            <select value={fill.kind} onChange={(e) => onChange({ ...fill, kind: e.target.value as 'linear' | 'radial' })}>
              <option value="linear">선형</option>
              <option value="radial">방사형</option>
            </select>
          </Field>
          {fill.kind === 'linear' && (
            <Field label="각도">
              <Slider value={fill.angle} min={0} max={359} suffix="°" onChange={(v) => onChange({ ...fill, angle: v })} />
            </Field>
          )}
          {fill.stops.map((s, i) => (
            <Field key={i} label={`중지점 ${i + 1}`}>
              <ColorInput value={s.color} onChange={(c) => onChange({ ...fill, stops: fill.stops.map((x, j) => (j === i ? { ...x, color: c } : x)) })} />
              <NumField value={s.pos} min={0} max={100} suffix="%" width={64} onChange={(v) => onChange({ ...fill, stops: fill.stops.map((x, j) => (j === i ? { ...x, pos: v } : x)) })} />
              {fill.stops.length > 2 && (
                <button type="button" className="mini-btn" onClick={() => onChange({ ...fill, stops: fill.stops.filter((_, j) => j !== i) })}>
                  ✕
                </button>
              )}
            </Field>
          ))}
          <button type="button" className="mini-btn" onClick={() => onChange({ ...fill, stops: [...fill.stops, { pos: 50, color: '#888888' }].sort((a, b) => a.pos - b.pos) })}>
            + 중지점 추가
          </button>
        </>
      )}
      {fill?.type === 'image' && (
        <Field label="방식">
          <select value={fill.mode} onChange={(e) => onChange({ ...fill, mode: e.target.value as 'stretch' | 'tile' })}>
            <option value="stretch">늘이기</option>
            <option value="tile">바둑판식 배열</option>
          </select>
        </Field>
      )}
    </>
  );
}

function StrokeEditor({ stroke, onChange, line }: { stroke: Stroke | null; onChange: (s: Stroke | null) => void; line?: boolean }) {
  return (
    <>
      {!line && (
        <div className="fp-radios">
          <label>
            <input type="radio" checked={!stroke} onChange={() => onChange(null)} /> 선 없음
          </label>
          <label>
            <input type="radio" checked={!!stroke} onChange={() => onChange({ color: '#000000', width: 1, dash: 'solid' })} /> 실선
          </label>
        </div>
      )}
      {stroke && (
        <>
          <Field label="색">
            <ColorInput value={stroke.color} onChange={(c) => onChange({ ...stroke, color: c })} />
          </Field>
          <Field label="너비">
            <NumField value={stroke.width} min={0} max={200} step={0.25} suffix="pt" onChange={(v) => onChange({ ...stroke, width: v })} />
          </Field>
          <Field label="대시 종류">
            <select value={stroke.dash} onChange={(e) => onChange({ ...stroke, dash: e.target.value as Stroke['dash'] })}>
              <option value="solid">실선</option>
              <option value="dash">파선</option>
              <option value="dot">둥근 점선</option>
              <option value="dashDot">파선-점선</option>
              <option value="longDash">긴 파선</option>
              <option value="longDashDot">긴 파선-점선</option>
            </select>
          </Field>
        </>
      )}
    </>
  );
}

function ShadowEditor({ el }: { el: ShapeEl | ImageEl | LineEl }) {
  const s = el.shadow;
  const set = (p: Partial<NonNullable<typeof s>> | null) =>
    updateEls(getState().sel, (e) => {
      if (e.type === 'shape' || e.type === 'image' || e.type === 'line') e.shadow = p === null ? null : { ...(e.shadow ?? { color: 'rgba(0,0,0,0.35)', blur: 4, dx: 3, dy: 3 }), ...p };
    }, 'shadow');
  return (
    <>
      <label className="chk">
        <input type="checkbox" checked={!!s} onChange={(e) => set(e.target.checked ? {} : null)} /> 그림자
      </label>
      {s && (
        <>
          <Field label="색">
            <ColorInput value={s.color} onChange={(c) => set({ color: withAlpha(c, colorAlpha(s.color)) })} />
          </Field>
          <Field label="투명도">
            <Slider value={Math.round((1 - colorAlpha(s.color)) * 100)} min={0} max={100} suffix="%" onChange={(v) => set({ color: withAlpha(toHex(s.color), 1 - v / 100) })} />
          </Field>
          <Field label="흐리게">
            <Slider value={s.blur} min={0} max={60} suffix="pt" onChange={(v) => set({ blur: v })} />
          </Field>
          <Field label="가로 거리">
            <Slider value={s.dx} min={-40} max={40} suffix="pt" onChange={(v) => set({ dx: v })} />
          </Field>
          <Field label="세로 거리">
            <Slider value={s.dy} min={-40} max={40} suffix="pt" onChange={(v) => set({ dy: v })} />
          </Field>
        </>
      )}
    </>
  );
}

function SizeEditor({ el }: { el: SlideElement }) {
  const [lock, setLock] = useState(el.type === 'image');
  const set = (fn: (e: Draft<SlideElement>) => void) => updateEls(getState().sel, fn, 'size');
  return (
    <>
      <Field label="높이">
        <NumField value={ptToCm(el.h)} step={0.1} min={0} suffix="cm" width={90} onChange={(v) => set((e) => { const nh = cmToPt(v); if (lock && e.h) e.w *= nh / e.h; e.h = nh; })} />
      </Field>
      <Field label="너비">
        <NumField value={ptToCm(el.w)} step={0.1} min={0} suffix="cm" width={90} onChange={(v) => set((e) => { const nw = cmToPt(v); if (lock && e.w) e.h *= nw / e.w; e.w = nw; })} />
      </Field>
      <label className="chk">
        <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} /> 가로 세로 비율 고정
      </label>
      <Field label="회전">
        <NumField value={el.rot} step={1} suffix="°" width={90} onChange={(v) => set((e) => { e.rot = ((v % 360) + 360) % 360; })} />
      </Field>
      <Field label="가로 위치">
        <NumField value={ptToCm(el.x)} step={0.1} suffix="cm" width={90} onChange={(v) => set((e) => { const nx = cmToPt(v); moveAll(e, nx - e.x, 0); })} />
      </Field>
      <Field label="세로 위치">
        <NumField value={ptToCm(el.y)} step={0.1} suffix="cm" width={90} onChange={(v) => set((e) => { const ny = cmToPt(v); moveAll(e, 0, ny - e.y); })} />
      </Field>
      <Field label="투명도">
        <Slider value={Math.round((1 - (el.opacity ?? 1)) * 100)} min={0} max={100} suffix="%" onChange={(v) => set((e) => { e.opacity = 1 - v / 100; })} />
      </Field>
      <Field label="이름">
        <input className="fp-input" defaultValue={el.name ?? ''} key={el.id} onBlur={(e) => set((x) => { x.name = e.target.value || undefined; })} />
      </Field>
    </>
  );
}

function moveAll(e: Draft<SlideElement>, dx: number, dy: number) {
  e.x += dx;
  e.y += dy;
  if (e.type === 'group') e.children.forEach((c) => moveAll(c, dx, dy));
}

function TextEditorProps({ el }: { el: ShapeEl }) {
  const t = el.text;
  return (
    <>
      <Field label="세로 맞춤">
        <select value={t.vAlign} onChange={(e) => setBodyProp((x) => { x.vAlign = e.target.value as never; })}>
          <option value="top">위쪽</option>
          <option value="middle">중간</option>
          <option value="bottom">아래쪽</option>
        </select>
      </Field>
      <Field label="텍스트 방향">
        <select value={t.direction ?? 'horizontal'} onChange={(e) => setBodyProp((x) => { x.direction = e.target.value as never; })}>
          <option value="horizontal">가로</option>
          <option value="vertical">세로</option>
        </select>
      </Field>
      <div className="fp-radios">
        <label><input type="radio" checked={t.autofit === 'none'} onChange={() => setBodyProp((x) => { x.autofit = 'none'; })} /> 자동 맞춤 안 함</label>
        <label><input type="radio" checked={t.autofit === 'shrink'} onChange={() => setBodyProp((x) => { x.autofit = 'shrink'; })} /> 넘치면 텍스트 크기 조정</label>
        <label><input type="radio" checked={t.autofit === 'resize'} onChange={() => setBodyProp((x) => { x.autofit = 'resize'; })} /> 텍스트에 맞게 도형 크기 조정</label>
      </div>
      <label className="chk"><input type="checkbox" checked={t.wrap} onChange={(e) => setBodyProp((x) => { x.wrap = e.target.checked; })} /> 도형의 텍스트 배치 (자동 줄 바꿈)</label>
      {(['왼쪽 여백', '위쪽 여백', '오른쪽 여백', '아래쪽 여백'] as const).map((l, i) => (
        <Field key={l} label={l}>
          <NumField value={ptToCm(t.inset[i])} step={0.05} min={0} suffix="cm" width={90} onChange={(v) => setBodyProp((x) => { x.inset[i] = cmToPt(v); })} />
        </Field>
      ))}
      <Field label="단 개수">
        <NumField value={t.columns ?? 1} min={1} max={6} onChange={(v) => setBodyProp((x) => { x.columns = v; })} />
      </Field>
    </>
  );
}

function ParagraphProps({ el }: { el: ShapeEl }) {
  const t = el.text;
  return (
    <>
      <Field label="줄 간격 (배수)">
        <NumField value={t.lineHeight} min={0.5} max={5} step={0.05} width={90} onChange={(v) => setBodyProp((x) => { x.lineHeight = v; })} />
      </Field>
      <Field label="단락 앞">
        <NumField value={t.paraSpaceBefore ?? 0} min={0} max={200} step={1} suffix="pt" width={90} onChange={(v) => setBodyProp((x) => { x.paraSpaceBefore = v; })} />
      </Field>
      <Field label="단락 뒤">
        <NumField value={t.paraSpaceAfter ?? 0} min={0} max={200} step={1} suffix="pt" width={90} onChange={(v) => setBodyProp((x) => { x.paraSpaceAfter = v; })} />
      </Field>
      <Field label="문자 간격">
        <NumField value={t.letterSpacing ?? 0} min={-20} max={100} step={0.5} suffix="pt" width={90} onChange={(v) => setBodyProp((x) => { x.letterSpacing = v; })} />
      </Field>
    </>
  );
}

function PictureProps({ el }: { el: ImageEl }) {
  const f = el.filters ?? {};
  const setF = (p: Partial<NonNullable<ImageEl['filters']>>) => updateEls(getState().sel, (e) => { if (e.type === 'image') e.filters = { ...e.filters, ...p }; }, 'filters');
  const crop = el.crop ?? [0, 0, 0, 0];
  const setCrop = (i: number, v: number) =>
    updateEls(getState().sel, (e) => {
      if (e.type !== 'image') return;
      const c = [...(e.crop ?? [0, 0, 0, 0])] as [number, number, number, number];
      const old = c[i];
      c[i] = Math.max(0, Math.min(0.95, v / 100));
      // 보이는 크기도 같이 바뀜
      const fullW = e.w / (1 - (e.crop?.[0] ?? 0) - (e.crop?.[2] ?? 0));
      const fullH = e.h / (1 - (e.crop?.[1] ?? 0) - (e.crop?.[3] ?? 0));
      if (i === 0 || i === 2) {
        e.w = fullW * (1 - c[0] - c[2]);
        if (i === 0) e.x += fullW * (c[0] - old);
      } else {
        e.h = fullH * (1 - c[1] - c[3]);
        if (i === 1) e.y += fullH * (c[1] - old);
      }
      e.crop = c;
    }, 'crop');
  return (
    <>
      <Field label="밝기"><Slider value={Math.round(((f.brightness ?? 1) - 1) * 100)} min={-100} max={100} suffix="%" onChange={(v) => setF({ brightness: 1 + v / 100 })} /></Field>
      <Field label="대비"><Slider value={Math.round(((f.contrast ?? 1) - 1) * 100)} min={-100} max={100} suffix="%" onChange={(v) => setF({ contrast: 1 + v / 100 })} /></Field>
      <Field label="채도"><Slider value={Math.round((f.saturate ?? 1) * 100)} min={0} max={400} suffix="%" onChange={(v) => setF({ saturate: v / 100 })} /></Field>
      <Field label="회색조"><Slider value={Math.round((f.grayscale ?? 0) * 100)} min={0} max={100} suffix="%" onChange={(v) => setF({ grayscale: v / 100 })} /></Field>
      <Field label="흐리게"><Slider value={f.blur ?? 0} min={0} max={20} suffix="pt" onChange={(v) => setF({ blur: v })} /></Field>
      <Field label="모서리 둥글기"><Slider value={el.radius ?? 0} min={0} max={Math.round(Math.min(el.w, el.h) / 2)} suffix="pt" onChange={(v) => updateEls(getState().sel, (e) => { if (e.type === 'image') e.radius = v; }, 'radius')} /></Field>
      <div className="fp-sub">자르기</div>
      {(['왼쪽', '위쪽', '오른쪽', '아래쪽'] as const).map((l, i) => (
        <Field key={l} label={l}>
          <NumField value={Math.round(crop[i] * 1000) / 10} min={0} max={95} step={1} suffix="%" width={80} onChange={(v) => setCrop(i, v)} />
        </Field>
      ))}
    </>
  );
}

export function FormatPane() {
  const { first, shapes } = useSelection();
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const slide = pres.slides[cur];
  const close = () => setState({ pane: null });
  const shapeSet = (fn: (e: Draft<ShapeEl>) => void, key: string) =>
    updateEls(getState().sel, (e) => {
      const apply = (x: Draft<SlideElement>) => {
        if (x.type === 'shape') fn(x);
        if (x.type === 'group') x.children.forEach(apply);
      };
      apply(e);
    }, key);

  let title = '배경 서식';
  let content: ReactNode;
  if (!first) {
    content = (
      <>
        <Section title="채우기">
          <FillEditor allowTheme fill={slide.background} onChange={(f) => updateSlide((s) => { s.background = f as never; }, 'bg')} />
        </Section>
        <div className="fp-actions">
          <button type="button" className="btn" onClick={() => commit((d) => { const bg = d.slides[cur].background; d.slides.forEach((s) => { s.background = bg ? structuredClone(bg) : undefined; }); })}>
            모두 적용
          </button>
          <button type="button" className="btn" onClick={() => updateSlide((s) => { s.background = undefined; })}>
            배경 원래대로
          </button>
        </div>
      </>
    );
  } else if (first.type === 'shape' || first.type === 'group') {
    title = first.type === 'group' ? '그룹 서식' : first.textbox ? '텍스트 상자 서식' : '도형 서식';
    const s = shapes[0];
    content = (
      <>
        {s && (
          <>
            <Section title="채우기">
              <FillEditor fill={s.fill} onChange={(f) => shapeSet((e) => { e.fill = (f ?? { type: 'none' }) as never; }, 'fill')} />
            </Section>
            <Section title="선">
              <StrokeEditor stroke={s.stroke} onChange={(st) => shapeSet((e) => { e.stroke = st; }, 'stroke')} />
            </Section>
            <Section title="효과" open={false}>
              <ShadowEditor el={s} />
            </Section>
          </>
        )}
        <Section title="크기 및 위치" open={false}>
          <SizeEditor el={first} />
        </Section>
        {s && (
          <>
            <Section title="텍스트 상자" open={false}>
              <TextEditorProps el={s} />
            </Section>
            <Section title="단락" open={false}>
              <ParagraphProps el={s} />
            </Section>
          </>
        )}
      </>
    );
  } else if (first.type === 'image') {
    title = '그림 서식';
    content = (
      <>
        <Section title="그림">
          <PictureProps el={first} />
        </Section>
        <Section title="선" open={false}>
          <StrokeEditor stroke={first.stroke} onChange={(st) => updateEls(getState().sel, (e) => { if (e.type === 'image') e.stroke = st; }, 'stroke')} />
        </Section>
        <Section title="효과" open={false}>
          <ShadowEditor el={first} />
        </Section>
        <Section title="크기 및 위치" open={false}>
          <SizeEditor el={first} />
        </Section>
      </>
    );
  } else if (first.type === 'line') {
    title = '선 서식';
    const l = first;
    content = (
      <>
        <Section title="선">
          <StrokeEditor line stroke={l.stroke} onChange={(st) => updateEls(getState().sel, (e) => { if (e.type === 'line' && st) e.stroke = st; }, 'stroke')} />
          {(['startArrow', 'endArrow'] as const).map((k) => (
            <Field key={k} label={k === 'startArrow' ? '시작 화살표' : '끝 화살표'}>
              <select value={l[k]} onChange={(e) => updateEls(getState().sel, (x) => { if (x.type === 'line') x[k] = e.target.value as never; })}>
                <option value="none">없음</option>
                <option value="triangle">삼각형</option>
                <option value="arrow">열린 화살표</option>
                <option value="stealth">스텔스</option>
                <option value="diamond">다이아몬드</option>
                <option value="oval">타원</option>
              </select>
            </Field>
          ))}
          <Field label="연결선 종류">
            <select value={l.connector ?? 'straight'} onChange={(e) => updateEls(getState().sel, (x) => { if (x.type === 'line') x.connector = e.target.value as never; })}>
              <option value="straight">직선</option>
              <option value="elbow">꺾임</option>
              <option value="curved">곡선</option>
            </select>
          </Field>
        </Section>
        <Section title="효과" open={false}>
          <ShadowEditor el={l} />
        </Section>
      </>
    );
  } else if (first.type === 'chart') {
    title = '차트 영역 서식';
    const c = first;
    content = (
      <>
        <Section title="텍스트">
          <Field label="글자 크기">
            <NumField value={c.fontSize} min={6} max={60} onChange={(v) => updateEls([c.id], (e) => { if (e.type === 'chart') e.fontSize = v; })} />
          </Field>
          <Field label="글자 색">
            <ColorInput value={c.textColor || '#333333'} onChange={(v) => updateEls([c.id], (e) => { if (e.type === 'chart') e.textColor = v; }, 'ctext')} />
          </Field>
          <Field label="차트 제목">
            <input className="fp-input" value={c.title} onChange={(e) => updateEls([c.id], (x) => { if (x.type === 'chart') x.title = e.target.value; }, 'ctitle')} />
          </Field>
        </Section>
        <Section title="계열 색">
          {c.series.map((s, i) => (
            <Field key={i} label={s.name}>
              <ColorInput value={s.color} onChange={(v) => updateEls([c.id], (e) => { if (e.type === 'chart') e.series[i].color = v; }, 'scolor')} />
            </Field>
          ))}
        </Section>
        <Section title="크기 및 위치" open={false}>
          <SizeEditor el={first} />
        </Section>
      </>
    );
  } else {
    title = first.type === 'table' ? '표 서식' : '서식';
    content = (
      <>
        {first.type === 'table' && (
          <Section title="표">
            <Field label="글자 크기">
              <NumField value={first.fontSize} min={6} max={96} onChange={(v) => updateEls([first.id], (e) => { if (e.type === 'table') e.fontSize = v; })} />
            </Field>
          </Section>
        )}
        {first.type === 'media' && (
          <Section title="재생">
            <label className="chk"><input type="checkbox" checked={!!first.autoplay} onChange={(e) => updateEls([first.id], (x) => { if (x.type === 'media') x.autoplay = e.target.checked; })} /> 자동 실행</label>
            <label className="chk"><input type="checkbox" checked={!!first.loop} onChange={(e) => updateEls([first.id], (x) => { if (x.type === 'media') x.loop = e.target.checked; })} /> 반복 재생</label>
          </Section>
        )}
        <Section title="크기 및 위치">
          <SizeEditor el={first} />
        </Section>
      </>
    );
  }
  return (
    <aside className="side-pane">
      <div className="sp-head">
        <b>{title}</b>
        <button type="button" className="icon-btn" onClick={close} title="닫기">
          <X size={16} />
        </button>
      </div>
      <div className="sp-body">{content}</div>
    </aside>
  );
}

/* ------------------------------------------------------------ 애니메이션 창 */

export function elLabel(el: SlideElement | null | undefined): string {
  if (!el) return '(삭제된 개체)';
  if (el.name) return el.name;
  if (el.type === 'shape') {
    const t = htmlToText(el.text.html).slice(0, 24);
    if (t) return `${el.placeholder === 'title' ? '제목' : el.textbox ? 'TextBox' : SHAPE_LABEL[el.shape] ?? '도형'}: ${t}`;
    return el.placeholder === 'title' ? '제목' : el.placeholder ? '내용 개체 틀' : el.textbox ? 'TextBox' : SHAPE_LABEL[el.shape] ?? '도형';
  }
  return { line: '직선 연결선', image: '그림', table: '표', chart: '차트', media: '미디어', group: '그룹' }[el.type] ?? el.type;
}

export function AnimationPane() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const sel = useEditor((s) => s.sel);
  const slide = pres.slides[cur];
  const [focus, setFocus] = useState<string | null>(null);
  const find = (id: string) => {
    const walk = (els: SlideElement[]): SlideElement | null => {
      for (const e of els) {
        if (e.id === id) return e;
        if (e.type === 'group') {
          const f = walk(e.children);
          if (f) return f;
        }
      }
      return null;
    };
    return walk(slide.elements);
  };
  let step = 0;
  return (
    <aside className="side-pane">
      <div className="sp-head">
        <b>애니메이션 창</b>
        <button type="button" className="icon-btn" onClick={() => setState({ pane: null })}>
          <X size={16} />
        </button>
      </div>
      <div className="sp-tools">
        <button type="button" className="btn" onClick={() => window.dispatchEvent(new CustomEvent('ws-preview-anim', { detail: { ids: null } }))}>
          <Play size={13} /> 모두 재생
        </button>
      </div>
      <div className="sp-body">
        {!slide.animations.length && <p className="muted">이 슬라이드에는 애니메이션이 없어요. 개체를 선택하고 [애니메이션] 탭에서 효과를 고르세요.</p>}
        {slide.animations.map((a, i) => {
          if (a.trigger === 'click' || i === 0) step += a.trigger === 'click' ? 1 : 0;
          const el = find(a.elId);
          const active = focus === a.id || sel.includes(a.elId);
          return (
            <div
              key={a.id}
              className={`anim-row ${active ? 'on' : ''}`}
              onClick={() => {
                setFocus(a.id);
                select([a.elId]);
              }}
            >
              <span className="anim-step">{a.trigger === 'click' ? step : ''}</span>
              <span className="anim-trig" title={{ click: '클릭할 때', with: '이전 효과와 함께', after: '이전 효과 다음에' }[a.trigger]}>
                {a.trigger === 'click' ? '🖱' : a.trigger === 'with' ? '' : '⏱'}
              </span>
              <span className="anim-kind" style={{ background: KIND_COLOR[a.kind] }} title={KIND_LABEL[a.kind]}>
                ★
              </span>
              <span className="anim-name">
                {elLabel(el)}
                <small>{effectName(a)}</small>
              </span>
              <span className="anim-bar" style={{ marginLeft: a.delay * 12, width: Math.max(6, a.duration * 24), background: KIND_COLOR[a.kind] }} />
              {active && (
                <span className="anim-ops" onClick={(e) => e.stopPropagation()}>
                  <select value={a.trigger} onChange={(e) => updateAnimation(a.id, { trigger: e.target.value as never })}>
                    <option value="click">클릭할 때</option>
                    <option value="with">이전 효과와 함께</option>
                    <option value="after">이전 효과 다음에</option>
                  </select>
                  <NumField value={a.duration} min={0.01} max={60} step={0.25} suffix="초" width={70} onChange={(v) => updateAnimation(a.id, { duration: v })} />
                  <NumField value={a.delay} min={0} max={60} step={0.25} suffix="초" width={70} title="지연" onChange={(v) => updateAnimation(a.id, { delay: v })} />
                  <NumField value={a.repeat ?? 1} min={1} max={99} width={56} title="반복" onChange={(v) => updateAnimation(a.id, { repeat: v })} />
                  <button type="button" className="icon-btn" title="앞으로" onClick={() => moveAnimation(a.id, -1)}><ArrowUp size={14} /></button>
                  <button type="button" className="icon-btn" title="뒤로" onClick={() => moveAnimation(a.id, 1)}><ArrowDown size={14} /></button>
                  <button type="button" className="icon-btn" title="제거" onClick={() => deleteAnimation(a.id)}><Trash2 size={14} /></button>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------ 선택 창 */

export function SelectionPane() {
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  const sel = useEditor((s) => s.sel);
  const slide = pres.slides[cur];
  const [renaming, setRenaming] = useState<string | null>(null);
  const rows = [...slide.elements].reverse();
  const move = (id: string, dir: 1 | -1) =>
    updateSlide((s) => {
      const i = s.elements.findIndex((e) => e.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.elements.length) return;
      const [e] = s.elements.splice(i, 1);
      s.elements.splice(j, 0, e);
    });
  return (
    <aside className="side-pane">
      <div className="sp-head">
        <b>선택</b>
        <button type="button" className="icon-btn" onClick={() => setState({ pane: null })}>
          <X size={16} />
        </button>
      </div>
      <div className="sp-tools">
        <button type="button" className="btn" onClick={() => updateSlide((s) => s.elements.forEach((e) => { e.hidden = false; }))}>모두 표시</button>
        <button type="button" className="btn" onClick={() => updateSlide((s) => s.elements.forEach((e) => { e.hidden = true; }))}>모두 숨기기</button>
      </div>
      <div className="sp-body">
        {rows.map((e) => (
          <div key={e.id} className={`sel-row ${sel.includes(e.id) ? 'on' : ''}`} onClick={(ev) => select(ev.ctrlKey || ev.shiftKey ? [...sel, e.id] : [e.id])} onDoubleClick={() => setRenaming(e.id)}>
            {renaming === e.id ? (
              <input
                autoFocus
                className="fp-input"
                defaultValue={elLabel(e)}
                onKeyDown={(ev) => {
                  ev.stopPropagation();
                  if (ev.key === 'Enter') (ev.target as HTMLInputElement).blur();
                }}
                onBlur={(ev) => {
                  updateEls([e.id], (x) => { x.name = ev.target.value; });
                  setRenaming(null);
                }}
              />
            ) : (
              <span className="sel-name">{elLabel(e)}</span>
            )}
            <button type="button" className="icon-btn" title="위로" onClick={(ev) => { ev.stopPropagation(); move(e.id, 1); }}><ArrowUp size={13} /></button>
            <button type="button" className="icon-btn" title="아래로" onClick={(ev) => { ev.stopPropagation(); move(e.id, -1); }}><ArrowDown size={13} /></button>
            <button type="button" className="icon-btn" title="잠금" onClick={(ev) => { ev.stopPropagation(); updateEls([e.id], (x) => { x.locked = !x.locked; }); }}>{e.locked ? <Lock size={13} /> : <Unlock size={13} />}</button>
            <button type="button" className="icon-btn" title="표시/숨기기" onClick={(ev) => { ev.stopPropagation(); updateEls([e.id], (x) => { x.hidden = !x.hidden; }); }}>{e.hidden ? <EyeOff size={13} /> : <Eye size={13} />}</button>
          </div>
        ))}
        {!rows.length && <p className="muted">이 슬라이드에 개체가 없어요.</p>}
      </div>
    </aside>
  );
}
