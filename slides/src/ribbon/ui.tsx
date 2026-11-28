import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Pipette } from 'lucide-react';
import { useEditor } from '../model/store';
import { shade, toHex } from '../model/defaults';

const keep = (e: React.MouseEvent) => e.preventDefault();

export function Btn({
  icon,
  label,
  title,
  onClick,
  active,
  disabled,
  big,
  wide,
  className,
  children,
}: {
  icon?: ReactNode;
  label?: ReactNode;
  title?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  big?: boolean;
  wide?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`rb ${big ? 'big' : ''} ${wide ? 'wide' : ''} ${active ? 'on' : ''} ${className ?? ''}`}
      title={title ?? (typeof label === 'string' ? label : undefined)}
      disabled={disabled}
      onMouseDown={keep}
      onClick={onClick}
    >
      {icon && <span className="ic">{icon}</span>}
      {label && <span className="lb">{label}</span>}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------ 팝오버 */

export function Popover({ anchor, onClose, children, align = 'left', className }: { anchor: HTMLElement | null; onClose: () => void; children: ReactNode; align?: 'left' | 'right'; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties>({ left: -9999, top: -9999 });
  useLayoutEffect(() => {
    if (!anchor || !ref.current) return;
    const r = anchor.getBoundingClientRect();
    const pr = ref.current.getBoundingClientRect();
    let left = align === 'right' ? r.right - pr.width : r.left;
    let top = r.bottom + 2;
    if (left + pr.width > window.innerWidth - 4) left = window.innerWidth - pr.width - 4;
    if (left < 4) left = 4;
    if (top + pr.height > window.innerHeight - 4) top = Math.max(4, r.top - pr.height - 2);
    if (top + pr.height > window.innerHeight - 4) top = 4;
    setPos({ left, top, maxHeight: window.innerHeight - 8 });
  }, [anchor, align]);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node) || anchor?.contains(e.target as Node)) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [anchor, onClose]);
  return createPortal(
    <div ref={ref} className={`popover ${className ?? ''}`} style={pos} onMouseDown={(e) => (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && (e.target as HTMLElement).tagName !== 'SELECT' && e.preventDefault()}>
      {children}
    </div>,
    document.body,
  );
}

/** 드롭다운 버튼 (아래 화살표 포함) */
export function DropBtn({
  icon,
  label,
  title,
  big,
  children,
  split,
  onMain,
  active,
  disabled,
  align,
  className,
  menuClass,
}: {
  icon?: ReactNode;
  label?: ReactNode;
  title?: string;
  big?: boolean;
  children: (close: () => void) => ReactNode;
  split?: boolean;
  onMain?: () => void;
  active?: boolean;
  disabled?: boolean;
  align?: 'left' | 'right';
  className?: string;
  menuClass?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  return (
    <div ref={ref} className={`dropbtn ${big ? 'big' : ''} ${split ? 'split' : ''} ${className ?? ''}`}>
      {split ? (
        <>
          <button type="button" className={`rb ${big ? 'big' : ''} ${active ? 'on' : ''}`} title={title} disabled={disabled} onMouseDown={keep} onClick={onMain}>
            {icon && <span className="ic">{icon}</span>}
            {label && <span className="lb">{label}</span>}
          </button>
          <button type="button" className="rb caret" disabled={disabled} onMouseDown={keep} onClick={() => setOpen((o) => !o)} title={title}>
            <ChevronDown size={12} />
          </button>
        </>
      ) : (
        <button type="button" className={`rb ${big ? 'big' : ''} ${open || active ? 'on' : ''}`} title={title} disabled={disabled} onMouseDown={keep} onClick={() => setOpen((o) => !o)}>
          {icon && <span className="ic">{icon}</span>}
          {label && <span className="lb">{label}</span>}
          <ChevronDown size={12} className="chev" />
        </button>
      )}
      {open && (
        <Popover anchor={ref.current} onClose={close} align={align} className={menuClass}>
          {children(close)}
        </Popover>
      )}
    </div>
  );
}

export function MenuItem({ icon, label, onClick, shortcut, checked, disabled, danger }: { icon?: ReactNode; label: ReactNode; onClick?: () => void; shortcut?: string; checked?: boolean; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" className={`mi ${danger ? 'danger' : ''}`} disabled={disabled} onMouseDown={keep} onClick={onClick}>
      <span className="mi-ic">{checked ? '✓' : icon}</span>
      <span className="mi-lb">{label}</span>
      {shortcut && <span className="mi-sc">{shortcut}</span>}
    </button>
  );
}

export const MenuSep = () => <div className="msep" />;
export const MenuTitle = ({ children }: { children: ReactNode }) => <div className="mtitle">{children}</div>;

export function Group({ label, children, launcher }: { label: string; children: ReactNode; launcher?: () => void }) {
  return (
    <div className="rgroup">
      <div className="rgroup-body">{children}</div>
      <div className="rgroup-label">
        {label}
        {launcher && (
          <button type="button" className="launcher" title={`${label} 설정`} onMouseDown={keep} onClick={launcher}>
            ⇲
          </button>
        )}
      </div>
    </div>
  );
}

export const Col = ({ children, className }: { children: ReactNode; className?: string }) => <div className={`rcol ${className ?? ''}`}>{children}</div>;
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => <div className={`rrow ${className ?? ''}`}>{children}</div>;

/* ------------------------------------------------------------ 색 선택 */

const STANDARD = ['#c00000', '#ff0000', '#ffc000', '#ffff00', '#92d050', '#00b050', '#00b0f0', '#0070c0', '#002060', '#7030a0'];

export function ColorGrid({ onPick, allowNone, noneLabel = '채우기 없음', current }: { onPick: (c: string) => void; allowNone?: boolean; noneLabel?: string; current?: string }) {
  const theme = useEditor((s) => s.pres.theme);
  const base = [theme.colors.lt1, theme.colors.dk1, theme.colors.lt2, theme.colors.dk2, theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6];
  const tints = [0.8, 0.6, 0.4, -0.25, -0.5];
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('wp.recentColors') || '[]');
    } catch {
      return [];
    }
  });
  const pick = (c: string) => {
    if (c !== 'none') {
      const r = [c, ...recent.filter((x) => x !== c)].slice(0, 10);
      setRecent(r);
      try {
        localStorage.setItem('wp.recentColors', JSON.stringify(r));
      } catch {
        /* 무시 */
      }
    }
    onPick(c);
  };
  const eyedrop = async () => {
    const ED = (window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!ED) return;
    try {
      const r = await new ED().open();
      pick(r.sRGBHex);
    } catch {
      /* 취소 */
    }
  };
  const sw = (c: string, key: string, title?: string) => (
    <button key={key} type="button" className={`sw ${current && toHex(current) === toHex(c) ? 'cur' : ''}`} style={{ background: c }} title={title ?? c} onMouseDown={keep} onClick={() => pick(c)} />
  );
  return (
    <div className="colorgrid">
      {allowNone && <MenuItem label={noneLabel} icon={<span className="sw none" />} onClick={() => pick('none')} />}
      <div className="cg-title">테마 색</div>
      <div className="cg-row">{base.map((c, i) => sw(c, `b${i}`))}</div>
      <div className="cg-tints">
        {tints.map((t, ti) => (
          <div className="cg-row tight" key={ti}>
            {base.map((c, i) => sw(shade(c, t), `t${ti}-${i}`, `${c} ${t > 0 ? '밝게' : '어둡게'} ${Math.abs(t * 100)}%`))}
          </div>
        ))}
      </div>
      <div className="cg-title">표준 색</div>
      <div className="cg-row">{STANDARD.map((c, i) => sw(c, `s${i}`))}</div>
      {recent.length > 0 && (
        <>
          <div className="cg-title">최근에 사용한 색</div>
          <div className="cg-row">{recent.map((c, i) => sw(c, `r${i}`))}</div>
        </>
      )}
      <MenuSep />
      <label className="mi" onMouseDown={(e) => e.stopPropagation()}>
        <span className="mi-ic">🎨</span>
        <span className="mi-lb">다른 색...</span>
        <input type="color" className="color-native" defaultValue={current ? toHex(current) : '#000000'} onChange={(e) => pick(e.target.value)} />
      </label>
      {'EyeDropper' in window && <MenuItem icon={<Pipette size={14} />} label="스포이트" onClick={eyedrop} />}
    </div>
  );
}

/** 색 버튼 (아이콘 아래 색 막대 + 드롭다운) */
export function ColorBtn({ icon, title, color, onPick, allowNone, noneLabel, big, label }: { icon: ReactNode; title: string; color: string; onPick: (c: string) => void; allowNone?: boolean; noneLabel?: string; big?: boolean; label?: string }) {
  return (
    <DropBtn
      split
      big={big}
      title={title}
      label={label}
      icon={
        <span className="color-ic">
          {icon}
          <span className="bar" style={{ background: color === 'none' ? 'transparent' : color }} />
        </span>
      }
      onMain={() => onPick(color)}
    >
      {(close) => (
        <ColorGrid
          allowNone={allowNone}
          noneLabel={noneLabel}
          current={color}
          onPick={(c) => {
            onPick(c);
            close();
          }}
        />
      )}
    </DropBtn>
  );
}

/* ------------------------------------------------------------ 숫자 입력 */

export function NumField({ value, onChange, min, max, step = 1, suffix, width = 64, title, id }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string; width?: number; title?: string; id?: string }) {
  const [text, setText] = useState(fmtNum(value));
  useEffect(() => setText(fmtNum(value)), [value]);
  const commit = (v: string) => {
    const n = parseFloat(v);
    if (Number.isFinite(n)) {
      const c = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, n));
      onChange(c);
      setText(fmtNum(c));
    } else setText(fmtNum(value));
  };
  return (
    <span className="numfield" title={title} style={{ width }}>
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit((e.target as HTMLInputElement).value);
            (e.target as HTMLInputElement).blur();
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            const n = (parseFloat(text) || 0) + (e.key === 'ArrowUp' ? step : -step);
            commit(String(Math.round(n * 100) / 100));
          }
          e.stopPropagation();
        }}
      />
      {suffix && <span className="sfx">{suffix}</span>}
      <span className="spin">
        <button type="button" tabIndex={-1} onMouseDown={keep} onClick={() => commit(String(Math.round(((parseFloat(text) || 0) + step) * 100) / 100))}>
          ▴
        </button>
        <button type="button" tabIndex={-1} onMouseDown={keep} onClick={() => commit(String(Math.round(((parseFloat(text) || 0) - step) * 100) / 100))}>
          ▾
        </button>
      </span>
    </span>
  );
}

const fmtNum = (v: number) => (Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '');

/** pt ↔ cm 표시 */
export const ptToCm = (pt: number) => Math.round((pt / 28.3465) * 100) / 100;
export const cmToPt = (cm: number) => cm * 28.3465;
