import { useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Popover } from './ui';
import { fontCss, loadLocalFonts, localFontsSupported, systemFonts, uploadFontFiles, useFonts, webFonts, type FontInfo, FONT_SIZES } from '../model/fonts';
import { useEditor, toast } from '../model/store';

/** 글꼴 이름 콤보 상자 (Ctrl+Shift+F) */
export function FontPicker({ value, onPick, width = 150 }: { value: string; onPick: (f: string) => void; width?: number }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const shown = text ?? value;
  return (
    <div ref={ref} className="combo" style={{ width }}>
      <input
        id="font-family"
        value={shown}
        style={{ fontFamily: fontCss(value) }}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            if (text) onPick(text.trim());
            setText(null);
            setOpen(false);
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === 'Escape') {
            setText(null);
            setOpen(false);
            (e.target as HTMLInputElement).blur();
          }
        }}
        onBlur={() => setTimeout(() => setText(null), 150)}
      />
      <button type="button" className="combo-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((o) => !o)}>
        <ChevronDown size={12} />
      </button>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} className="font-pop">
          <FontList
            filter={text ?? ''}
            current={value}
            onPick={(f) => {
              onPick(f);
              setText(null);
              setOpen(false);
            }}
          />
        </Popover>
      )}
    </div>
  );
}

export function FontList({ filter, current, onPick }: { filter: string; current: string; onPick: (f: string) => void }) {
  const fonts = useFonts();
  const theme = useEditor((s) => s.pres.theme);
  const q = filter.trim().toLowerCase();
  const match = (f: FontInfo) => !q || f.family.toLowerCase().includes(q) || (f.label ?? '').toLowerCase().includes(q);
  const sections = useMemo(() => {
    const sys = systemFonts();
    const localNames = new Set(fonts.local.map((f) => f.family));
    return [
      { title: '테마 글꼴', items: [
        { family: theme.fonts.major, label: `${theme.fonts.major}  (제목)`, source: 'system' as const },
        { family: theme.fonts.minor, label: `${theme.fonts.minor}  (본문)`, source: 'system' as const },
      ] },
      { title: '최근에 사용한 글꼴', items: fonts.recent.map((family) => ({ family, source: 'system' as const })) },
      { title: '올린 글꼴', items: fonts.uploaded },
      { title: `내 PC 글꼴 (${fonts.local.length})`, items: fonts.local, local: true },
      { title: '웹 글꼴 (어느 PC 에서나 같은 모양)', items: webFonts() },
      { title: '기본 글꼴', items: sys.filter((f) => !localNames.has(f.family)) },
    ];
  }, [fonts, theme]);
  return (
    <div className="font-list">
      <div className="font-actions">
        <button
          type="button"
          className="mini-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={async () => {
            await loadLocalFonts(true);
            if (!localFontsSupported()) toast('이 브라우저는 글꼴 목록 읽기를 지원하지 않아 흔한 글꼴만 검사했어요 (크롬·엣지 권장)');
          }}
        >
          💻 내 PC 글꼴 불러오기
        </button>
        <label className="mini-btn">
          ⬆ 글꼴 파일 올리기
          <input
            type="file"
            accept=".ttf,.otf,.woff,.woff2"
            multiple
            hidden
            onChange={async (e) => {
              if (!e.target.files?.length) return;
              const added = await uploadFontFiles(e.target.files);
              if (added.length) {
                toast(`글꼴 ${added.length}개를 추가했어요`);
                onPick(added[0]);
              }
            }}
          />
        </label>
      </div>
      {fonts.localStatus === 'denied' && <div className="font-note">글꼴 권한이 거부되었어요. 주소창 왼쪽 자물쇠 → 사이트 설정 → 글꼴 을 허용으로 바꾸세요.</div>}
      {sections.map((s) => {
        const items = (s.items as FontInfo[]).filter(match);
        if (!items.length) return null;
        return (
          <div key={s.title}>
            <div className="font-sec">{s.title}</div>
            {items.slice(0, s.local && !q ? 2000 : 400).map((f, i) => (
              <button
                key={`${f.family}-${i}`}
                type="button"
                className={`font-item ${f.family === current ? 'cur' : ''}`}
                style={{ fontFamily: s.title.startsWith('웹') ? undefined : fontCss(f.family) }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onPick(f.family)}
                title={f.family}
              >
                {f.label ?? f.family}
              </button>
            ))}
          </div>
        );
      })}
      {q && (
        <button type="button" className="font-item" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(filter.trim())}>
          “{filter.trim()}” 그대로 사용
        </button>
      )}
    </div>
  );
}

/** 글꼴 크기 콤보 상자 (Ctrl+Shift+P) */
export function SizePicker({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="combo" style={{ width: 58 }}>
      <input
        id="font-size"
        value={text ?? String(Math.round(value * 10) / 10)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            const n = parseFloat(text ?? '');
            if (n > 0 && n < 4000) onPick(n);
            setText(null);
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === 'Escape') {
            setText(null);
            (e.target as HTMLInputElement).blur();
          }
        }}
        onBlur={() => setTimeout(() => setText(null), 150)}
      />
      <button type="button" className="combo-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => setOpen((o) => !o)}>
        <ChevronDown size={12} />
      </button>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} className="size-pop">
          {FONT_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              className={`font-item ${s === value ? 'cur' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(s);
                setOpen(false);
              }}
            >
              {s}
            </button>
          ))}
        </Popover>
      )}
    </div>
  );
}
