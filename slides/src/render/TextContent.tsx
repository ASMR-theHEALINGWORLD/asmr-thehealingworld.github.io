import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { TextBody, Theme } from '../model/types';
import { fontCss } from '../model/fonts';

export interface TextProps {
  body: TextBody;
  theme: Theme;
  isTitle: boolean;
  /** 텍스트 영역 (요소 좌표 기준) */
  box: { x: number; y: number; w: number; h: number };
  editing?: boolean;
  prompt?: string;
  /** 텍스트 편집용 div 참조 */
  editRef?: (el: HTMLDivElement | null) => void;
  onInput?: (html: string) => void;
  /** autofit=resize 일 때 필요한 전체 높이(텍스트 영역 기준) 알림 */
  onAutoSize?: (contentH: number, contentW?: number) => void;
  /** 슬라이드 번호 등 치환 */
  fields?: { slideNumber: number; date: string };
}

export function baseTextStyle(body: TextBody, theme: Theme, isTitle: boolean): CSSProperties {
  const family = body.fontFamily || (isTitle ? theme.fonts.major : theme.fonts.minor);
  const color = body.color || (isTitle ? theme.titleColor : theme.textColor) || theme.colors.dk1;
  return {
    fontFamily: fontCss(family),
    fontSize: body.fontSize,
    color,
    fontWeight: body.bold ? 700 : undefined,
    fontStyle: body.italic ? 'italic' : undefined,
    textAlign: body.align,
    lineHeight: body.lineHeight * 1.2,
    letterSpacing: body.letterSpacing ? `${body.letterSpacing}px` : undefined,
    ['--psb' as string]: `${body.paraSpaceBefore ?? 0}px`,
    ['--psa' as string]: `${body.paraSpaceAfter ?? 0}px`,
    columnCount: body.columns && body.columns > 1 ? body.columns : undefined,
    columnGap: body.columns && body.columns > 1 ? 18 : undefined,
    whiteSpace: body.wrap ? 'pre-wrap' : 'pre',
    overflowWrap: 'break-word',
    wordBreak: 'keep-all',
    writingMode: body.direction === 'vertical' ? 'vertical-rl' : undefined,
  } as CSSProperties;
}

function fillFields(html: string, fields?: TextProps['fields']) {
  if (!fields || !html.includes('{{')) return html;
  return html.replace(/\{\{slide\}\}/g, String(fields.slideNumber)).replace(/\{\{date\}\}/g, fields.date);
}

export function TextContent({ body, theme, isTitle, box, editing, prompt, editRef, onInput, onAutoSize, fields }: TextProps) {
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [l, t, r, b] = body.inset;
  const availW = Math.max(1, box.w - l - r);
  const availH = Math.max(1, box.h - t - b);
  const empty = isEmptyHtml(body.html);

  // 편집 시작할 때 한 번만 내용 넣기 (React 가 커서 위치를 덮어쓰지 않도록)
  useLayoutEffect(() => {
    if (editing && innerRef.current) {
      innerRef.current.innerHTML = body.html || '<div><br></div>';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  // 넘치면 글자 축소 / 높이 자동 조절
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (body.autofit === 'shrink' && !editing) {
      let s = 1;
      el.style.transform = '';
      el.style.width = `${availW}px`;
      for (let i = 0; i < 4; i++) {
        const need = el.scrollHeight;
        if (need <= availH + 0.5) break;
        s = Math.max(0.25, s * Math.max(0.5, availH / need) * 0.98);
        el.style.width = `${availW / s}px`;
        el.style.transform = `scale(${s})`;
        if (el.scrollHeight * s <= availH + 0.5) break;
      }
      el.style.transform = '';
      el.style.width = '';
      if (Math.abs(s - scale) > 0.005) setScale(s);
    } else if (scale !== 1) {
      setScale(1);
    }
    if (body.autofit === 'resize' && onAutoSize) {
      onAutoSize(el.scrollHeight + t + b, body.wrap ? undefined : el.offsetWidth + l + r);
    }
  });

  const style = baseTextStyle(body, theme, isTitle);
  const justify = body.vAlign === 'top' ? 'flex-start' : body.vAlign === 'bottom' ? 'flex-end' : 'center';
  const showPrompt = !editing && empty && prompt;

  return (
    <div
      className="txt-box"
      style={{
        position: 'absolute',
        left: box.x + l,
        top: box.y + t,
        width: body.wrap || body.autofit !== 'resize' ? availW : 'max-content',
        minWidth: body.wrap ? undefined : 8,
        height: body.autofit === 'resize' ? 'auto' : availH,
        minHeight: body.autofit === 'resize' ? availH : undefined,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: justify,
        pointerEvents: editing ? 'auto' : 'none',
      }}
    >
      {showPrompt ? (
        <div className="txt prompt" style={{ ...style, color: '#7f7f7f' }}>
          <div>{prompt}</div>
        </div>
      ) : editing ? (
        <div
          ref={(n) => {
            innerRef.current = n;
            editRef?.(n);
          }}
          className="txt editing"
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          style={{ ...style, outline: 'none', minHeight: '1.2em', cursor: 'text', userSelect: 'text' }}
          onInput={(e) => onInput?.((e.target as HTMLDivElement).innerHTML)}
        />
      ) : (
        <div
          ref={innerRef}
          className="txt"
          style={{
            ...style,
            transform: scale !== 1 ? `scale(${scale})` : undefined,
            transformOrigin: body.vAlign === 'bottom' ? 'bottom left' : body.vAlign === 'middle' ? 'left center' : 'top left',
            width: scale !== 1 ? availW / scale : undefined,
            flexShrink: 0,
          }}
          dangerouslySetInnerHTML={{ __html: fillFields(body.html, fields) }}
        />
      )}
    </div>
  );
}

export function isEmptyHtml(html: string): boolean {
  if (!html) return true;
  if (html.length > 400) return false;
  const stripped = html.replace(/<br\s*\/?>/gi, '').replace(/<\/?(div|p|span|ul|ol|li|b|i|u|font|strong|em)[^>]*>/gi, '').replace(/&nbsp;/g, ' ');
  return stripped.trim() === '' && !/<img|<li/i.test(html);
}

/** HTML → 일반 텍스트 */
export function htmlToText(html: string): string {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = html.replace(/<\/(div|p|li)>/gi, '</$1>\n').replace(/<br\s*\/?>/gi, '\n');
  return (d.textContent ?? '').replace(/\n{2,}/g, '\n').trim();
}
