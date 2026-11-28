import { useSyncExternalStore } from 'react';
import { Popover, MenuItem, MenuSep } from '../ribbon/ui';
import { getState, setState, toast } from '../model/store';
import {
  addSlide,
  copySelection,
  cutSelection,
  deleteSelection,
  deleteSlides,
  duplicateSelection,
  duplicateSlides,
  groupSel,
  lockSel,
  pasteClip,
  reorder,
  toggleHideSlides,
  ungroupSel,
  copySlides,
  resetSlide,
} from '../model/actions';
import { LayoutMenu } from '../ribbon/HomeInsert';
import { changeLayout } from '../model/actions';

type Kind = 'element' | 'canvas' | 'slide' | 'text';
let menu: { x: number; y: number; kind: Kind } | null = null;
const ls = new Set<() => void>();
export function openContextMenu(x: number, y: number, kind: Kind) {
  menu = { x, y, kind };
  ls.forEach((l) => l());
}
function closeMenu() {
  menu = null;
  ls.forEach((l) => l());
}

export function ContextMenuHost() {
  const m = useSyncExternalStore(
    (l) => {
      ls.add(l);
      return () => ls.delete(l);
    },
    () => menu,
  );
  if (!m) return null;
  const anchor = { getBoundingClientRect: () => new DOMRect(m.x, m.y, 0, 0), contains: () => false } as unknown as HTMLElement;
  const run = (fn: () => void) => () => {
    fn();
    closeMenu();
  };
  const st = getState();
  const sel = st.sel;
  const el = st.pres.slides[st.cur]?.elements.find((e) => e.id === sel[0]);
  return (
    <Popover anchor={anchor} onClose={closeMenu} className="ctx-menu">
      {m.kind === 'text' && (
        <>
          <MenuItem label="잘라내기" shortcut="Ctrl+X" onClick={run(() => document.execCommand('cut'))} />
          <MenuItem label="복사" shortcut="Ctrl+C" onClick={run(() => document.execCommand('copy'))} />
          <MenuItem label="붙여넣기" shortcut="Ctrl+V" onClick={run(() => toast('Ctrl+V 로 붙여 넣으세요'))} />
          <MenuSep />
          <MenuItem label="링크..." shortcut="Ctrl+K" onClick={run(() => setState({ dialog: { kind: 'link' } }))} />
          <MenuItem label="글꼴/단락 서식..." shortcut="Ctrl+T" onClick={run(() => setState({ pane: 'format' }))} />
        </>
      )}
      {m.kind === 'element' && (
        <>
          <MenuItem label="잘라내기" shortcut="Ctrl+X" onClick={run(() => cutSelection())} />
          <MenuItem label="복사" shortcut="Ctrl+C" onClick={run(() => copySelection())} />
          <MenuItem label="붙여넣기" shortcut="Ctrl+V" onClick={run(() => pasteClip())} />
          <MenuItem label="복제" shortcut="Ctrl+D" onClick={run(duplicateSelection)} />
          <MenuItem label="삭제" shortcut="Delete" onClick={run(deleteSelection)} />
          <MenuSep />
          {el?.type === 'shape' && <MenuItem label="텍스트 편집" shortcut="F2" onClick={run(() => import('../editor/Canvas').then((c) => c.startEdit(el.id)))} />}
          {sel.length > 1 && <MenuItem label="그룹" shortcut="Ctrl+G" onClick={run(groupSel)} />}
          {el?.type === 'group' && <MenuItem label="그룹 해제" shortcut="Ctrl+Shift+G" onClick={run(ungroupSel)} />}
          <MenuItem label="맨 앞으로 가져오기" onClick={run(() => reorder('front'))} />
          <MenuItem label="앞으로 가져오기" onClick={run(() => reorder('forward'))} />
          <MenuItem label="뒤로 보내기" onClick={run(() => reorder('backward'))} />
          <MenuItem label="맨 뒤로 보내기" onClick={run(() => reorder('back'))} />
          <MenuSep />
          <MenuItem label="링크..." shortcut="Ctrl+K" onClick={run(() => setState({ dialog: { kind: 'link' } }))} />
          <MenuItem label={el?.locked ? '잠금 해제' : '잠금'} onClick={run(lockSel)} />
          {el?.type === 'chart' && <MenuItem label="데이터 편집..." onClick={run(() => setState({ dialog: { kind: 'chartData', data: el.id } }))} />}
          {el?.type === 'image' && (
            <MenuItem
              label="그림으로 저장..."
              onClick={run(() => {
                const a = document.createElement('a');
                a.href = el.src;
                a.download = el.name || '그림';
                a.click();
              })}
            />
          )}
          <MenuItem label="대체 텍스트..." onClick={run(() => {
            const t = prompt('대체 텍스트 (화면 읽기 프로그램용 설명)', el?.alt ?? '');
            if (t != null) import('../model/store').then(({ updateEls }) => updateEls(sel, (e) => { e.alt = t; }));
          })} />
          <MenuItem label="서식..." shortcut="Ctrl+T" onClick={run(() => setState({ pane: 'format' }))} />
        </>
      )}
      {m.kind === 'canvas' && (
        <>
          <MenuItem label="붙여넣기" shortcut="Ctrl+V" onClick={run(() => pasteClip() || toast('Ctrl+V 로 붙여 넣으세요'))} />
          <MenuSep />
          <MenuItem label="눈금 및 안내선" onClick={run(() => setState({ grid: !getState().grid }))} />
          <MenuItem label="눈금자" onClick={run(() => setState({ ruler: !getState().ruler }))} />
          <MenuItem label="배경 서식..." onClick={run(() => setState({ pane: 'format', sel: [] }))} />
          <MenuItem label="슬라이드 다시 설정" onClick={run(resetSlide)} />
          <MenuSep />
          <MenuItem label="새 슬라이드" shortcut="Ctrl+M" onClick={run(() => addSlide())} />
        </>
      )}
      {m.kind === 'slide' && (
        <>
          <MenuItem label="잘라내기" shortcut="Ctrl+X" onClick={run(() => { copySlides(st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id]); deleteSlides(); })} />
          <MenuItem label="복사" shortcut="Ctrl+C" onClick={run(() => copySlides(st.selSlides.length ? st.selSlides : [st.pres.slides[st.cur].id]))} />
          <MenuItem label="붙여넣기" shortcut="Ctrl+V" onClick={run(() => pasteClip())} />
          <MenuSep />
          <MenuItem label="새 슬라이드" shortcut="Ctrl+M" onClick={run(() => addSlide())} />
          <MenuItem label="슬라이드 복제" shortcut="Ctrl+D" onClick={run(() => duplicateSlides())} />
          <MenuItem label="슬라이드 삭제" shortcut="Delete" onClick={run(() => deleteSlides())} />
          <MenuSep />
          <MenuItem label={st.pres.slides[st.cur]?.hidden ? '슬라이드 숨기기 취소' : '슬라이드 숨기기'} onClick={run(() => toggleHideSlides())} />
          <MenuItem label="배경 서식..." onClick={run(() => setState({ pane: 'format', sel: [] }))} />
          <div className="ctx-sub">
            <div className="mtitle">레이아웃</div>
            <LayoutMenu onPick={(l) => { changeLayout(l); closeMenu(); }} />
          </div>
        </>
      )}
    </Popover>
  );
}
