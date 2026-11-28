import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { TableEl, TableCell, Theme } from '../model/types';
import { contrastText, shade } from '../model/defaults';
import { fontCss } from '../model/fonts';
import { resolveColor } from './paint';
import type { RenderCtx } from './ElementView';

export function cellColors(el: TableEl, r: number, c: number, theme: Theme): { bg: string; fg: string; bold: boolean } {
  const base = resolveColor(el.styleColor, theme);
  const nRows = el.rows.length;
  const nCols = el.colW.length;
  const isHeader = el.headerRow && r === 0;
  const isLast = el.lastRow && r === nRows - 1;
  const isFirstCol = el.firstCol && c === 0;
  if (isHeader || isLast) return { bg: base, fg: contrastText(base), bold: true };
  const bodyIndex = el.headerRow ? r - 1 : r;
  let bg = shade(base, 0.82);
  if (el.bandedRows && bodyIndex % 2 === 1) bg = shade(base, 0.9);
  if (el.bandedCols && c % 2 === 1) bg = shade(base, 0.7);
  void nCols;
  return { bg, fg: theme.colors.dk1 === '#ffffff' ? '#111111' : theme.colors.dk1, bold: isFirstCol };
}

export function TableView({ el, ctx }: { el: TableEl; ctx: RenderCtx }) {
  const ref = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => {
    if (!ref.current || !ctx.onAutoSize) return;
    const h = ref.current.offsetHeight;
    if (Math.abs(h - el.h) > 0.5) ctx.onAutoSize(el.id, h);
  });
  const sel = ctx.cellSel && ctx.cellSel.id === el.id ? ctx.cellSel : null;
  const inSel = (r: number, c: number) =>
    sel && r >= Math.min(sel.r0, sel.r1) && r <= Math.max(sel.r0, sel.r1) && c >= Math.min(sel.c0, sel.c1) && c <= Math.max(sel.c0, sel.c1);
  return (
    <table
      ref={ref}
      className="tbl"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: el.w,
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        fontFamily: fontCss(el.fontFamily || ctx.theme.fonts.minor),
        fontSize: el.fontSize,
      }}
    >
      <colgroup>
        {el.colW.map((w, i) => (
          <col key={i} style={{ width: w }} />
        ))}
      </colgroup>
      <tbody>
        {el.rows.map((row, r) => (
          <tr key={r} style={{ height: el.rowH[r] }}>
            {row.map((cell, c) =>
              cell.merged ? null : (
                <Cell
                  key={c}
                  el={el}
                  cell={cell}
                  r={r}
                  c={c}
                  ctx={ctx}
                  selected={!!inSel(r, c)}
                />
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Cell({ el, cell, r, c, ctx, selected }: { el: TableEl; cell: TableCell; r: number; c: number; ctx: RenderCtx; selected: boolean }) {
  const key = `${el.id}:${r}:${c}`;
  const editing = ctx.editing === key;
  const divRef = useRef<HTMLDivElement>(null);
  const colors = cellColors(el, r, c, ctx.theme);
  useLayoutEffect(() => {
    if (editing && divRef.current) {
      divRef.current.innerHTML = cell.html || '<br>';
      ctx.editRef?.(divRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);
  const style: CSSProperties = {
    background: cell.fill ? resolveColor(cell.fill, ctx.theme) : colors.bg,
    color: cell.color || colors.fg,
    fontWeight: cell.bold ?? colors.bold ? 700 : 400,
    border: `${el.borderWidth}px solid ${resolveColor(el.borderColor, ctx.theme)}`,
    padding: '3.6px 7.2px',
    verticalAlign: cell.vAlign ?? 'top',
    textAlign: cell.align ?? 'left',
    overflowWrap: 'break-word',
    whiteSpace: 'pre-wrap',
    lineHeight: 1.2,
    position: 'relative',
    boxShadow: selected ? 'inset 0 0 0 9999px rgba(56,121,217,.28)' : undefined,
  };
  return (
    <td colSpan={cell.colspan} rowSpan={cell.rowspan} style={style} data-cell={`${r}:${c}`}>
      {editing ? (
        <div
          ref={divRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          style={{ outline: 'none', minHeight: '1.2em', cursor: 'text', userSelect: 'text' }}
          onInput={(e) => ctx.onTextInput?.(key, (e.target as HTMLDivElement).innerHTML)}
        />
      ) : (
        <div dangerouslySetInnerHTML={{ __html: cell.html || '' }} style={{ minHeight: '1.2em' }} />
      )}
    </td>
  );
}
