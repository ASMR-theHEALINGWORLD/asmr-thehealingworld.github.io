import { curSlide, findEl, useEditor } from '../model/store';
import type { SlideElement, ShapeEl, TableEl } from '../model/types';
import { getActiveEditor, isEditingText } from '../editor/textCommands';

export interface TextFmt {
  family: string;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  sup: boolean;
  sub: boolean;
  align: 'left' | 'center' | 'right' | 'justify';
  color: string;
  ul: boolean;
  ol: boolean;
}

export function useSelection(): { els: SlideElement[]; first: SlideElement | null; shapes: ShapeEl[]; table: TableEl | null } {
  const sel = useEditor((s) => s.sel);
  const pres = useEditor((s) => s.pres);
  const cur = useEditor((s) => s.cur);
  void pres;
  void cur;
  const slide = curSlide();
  const els = sel.map((id) => findEl(slide.elements, id)).filter(Boolean) as SlideElement[];
  const shapes: ShapeEl[] = [];
  const walk = (e: SlideElement) => {
    if (e.type === 'shape') shapes.push(e);
    if (e.type === 'group') e.children.forEach(walk);
  };
  els.forEach(walk);
  return { els, first: els[0] ?? null, shapes, table: (els.find((e) => e.type === 'table') as TableEl) ?? null };
}

function cleanFamily(f: string) {
  return (f.split(',')[0] ?? '').replace(/["']/g, '').trim();
}

export function useTextFormat(): TextFmt {
  useEditor((s) => s.selTick);
  const editing = useEditor((s) => s.editing);
  const theme = useEditor((s) => s.pres.theme);
  const { shapes, table } = useSelection();
  const s = shapes[0];
  const isTitle = s?.placeholder === 'title';
  const base: TextFmt = {
    family: s ? s.text.fontFamily || (isTitle ? theme.fonts.major : theme.fonts.minor) : table ? table.fontFamily || theme.fonts.minor : theme.fonts.minor,
    size: s ? s.text.fontSize : table ? table.fontSize : 18,
    bold: !!s?.text.bold,
    italic: !!s?.text.italic,
    underline: false,
    strike: false,
    sup: false,
    sub: false,
    align: s?.text.align ?? 'left',
    color: s?.text.color || theme.textColor || theme.colors.dk1,
    ul: !!s?.text.html.includes('<ul'),
    ol: !!s?.text.html.includes('<ol'),
  };
  if (editing && isEditingText()) {
    const root = getActiveEditor();
    const sel = window.getSelection();
    const node = sel?.anchorNode;
    const el = node ? (node.nodeType === 1 ? (node as HTMLElement) : node.parentElement) : null;
    if (el && root?.contains(el)) {
      const cs = getComputedStyle(el);
      const q = (c: string) => {
        try {
          return document.queryCommandState(c);
        } catch {
          return false;
        }
      };
      const block = el.closest('div,p,li') as HTMLElement | null;
      const ta = block ? getComputedStyle(block).textAlign : cs.textAlign;
      return {
        family: cleanFamily(cs.fontFamily) || base.family,
        size: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        bold: q('bold'),
        italic: q('italic'),
        underline: q('underline'),
        strike: q('strikeThrough'),
        sup: q('superscript'),
        sub: q('subscript'),
        align: (ta === 'start' ? 'left' : ta === 'end' ? 'right' : ta) as TextFmt['align'],
        color: cs.color,
        ul: !!el.closest('ul'),
        ol: !!el.closest('ol'),
      };
    }
  }
  return base;
}
