import { useEffect } from 'react';
import { Undo2, Redo2, Save, Play, Monitor, FolderOpen } from 'lucide-react';
import { canRedo, canUndo, getState, redo, setState, undo, useEditor, useToasts } from './model/store';
import { Ribbon } from './ribbon/Ribbon';
import { SlidePanel } from './panels/SlidePanel';
import { Canvas } from './editor/Canvas';
import { NotesPane, StatusBar, SorterView, OutlineView, NotesPageView } from './panels/Views';
import { FormatPane, AnimationPane, SelectionPane } from './panels/SidePanes';
import { DialogHost } from './dialogs/Dialogs';
import { ContextMenuHost } from './panels/ContextMenu';
import { SlideShow, PreviewHost } from './show/SlideShow';
import { PrintHost } from './show/PrintView';
import { handleCopy, handleCut, handleKeyDown, handlePaste, setArea, startShow } from './editor/shortcuts';
import { save, pickAndOpen } from './io/files';
import { isEditingText } from './editor/textCommands';

function Toasts() {
  const toasts = useToasts();
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          {t.text}
        </div>
      ))}
    </div>
  );
}

function TitleBar() {
  const fileName = useEditor((s) => s.fileName);
  const dirty = useEditor((s) => s.dirty);
  useEditor((s) => s.pres);
  return (
    <header className="titlebar">
      <div className="qat">
        <span className="app-logo" title="웹 슬라이드">P</span>
        <button type="button" className="qbtn" title="저장 (Ctrl+S)" onMouseDown={(e) => e.preventDefault()} onClick={() => save()}>
          <Save size={15} />
        </button>
        <button type="button" className="qbtn" title="열기 (Ctrl+O)" onMouseDown={(e) => e.preventDefault()} onClick={() => pickAndOpen()}>
          <FolderOpen size={15} />
        </button>
        <button type="button" className="qbtn" title="실행 취소 (Ctrl+Z)" disabled={!canUndo()} onMouseDown={(e) => e.preventDefault()} onClick={() => (isEditingText() ? document.execCommand('undo') : undo())}>
          <Undo2 size={15} />
        </button>
        <button type="button" className="qbtn" title="다시 실행 (Ctrl+Y)" disabled={!canRedo()} onMouseDown={(e) => e.preventDefault()} onClick={() => (isEditingText() ? document.execCommand('redo') : redo())}>
          <Redo2 size={15} />
        </button>
        <button type="button" className="qbtn" title="처음부터 시작 (F5)" onMouseDown={(e) => e.preventDefault()} onClick={() => startShow(false)}>
          <Play size={15} />
        </button>
      </div>
      <div className="doc-title">
        <input
          value={fileName}
          onChange={(e) => setState({ fileName: e.target.value })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          aria-label="파일 이름"
        />
        <span className="muted">{dirty ? '· 자동 저장됨(이 브라우저)' : ''}</span>
      </div>
      <div className="title-right">
        <button type="button" className="show-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => startShow(true)} title="현재 슬라이드부터 (Shift+F5)">
          <Monitor size={15} /> 슬라이드 쇼
        </button>
      </div>
    </header>
  );
}

export function App() {
  const view = useEditor((s) => s.view);
  const pane = useEditor((s) => s.pane);
  const notes = useEditor((s) => s.notes);
  const show = useEditor((s) => s.show);
  const dialog = useEditor((s) => s.dialog);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('paste', handlePaste);
    // 텍스트 편집 중 커서가 움직이면 리본의 서식 상태 갱신
    let raf = 0;
    const onSel = () => {
      if (!getState().editing) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setState((s) => ({ selTick: s.selTick + 1 })));
    };
    document.addEventListener('selectionchange', onSel);
    // 파일을 창에 끌어다 놓으면 열기 (캔버스 밖)
    const over = (e: DragEvent) => e.preventDefault();
    const drop = (e: DragEvent) => {
      if ((e.target as HTMLElement).closest?.('.workspace')) return;
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f && /\.(pptx|wslides|json)$/i.test(f.name)) import('./io/files').then((m) => m.openFile(f));
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('selectionchange', onSel);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  if (show) {
    return (
      <>
        <SlideShow />
        <Toasts />
      </>
    );
  }

  const isBackstage = dialog?.kind === 'backstage';

  return (
    <div className="app">
      <TitleBar />
      <Ribbon />
      <div className="main">
        {view === 'normal' && <SlidePanel />}
        <div className="center" onPointerDown={(e) => { if ((e.target as HTMLElement).closest('.workspace')) setArea('canvas'); }}>
          {view === 'normal' && (
            <>
              <Canvas />
              {notes && <NotesPane />}
            </>
          )}
          {view === 'sorter' && <SorterView />}
          {view === 'outline' && <OutlineView />}
          {view === 'notesPage' && <NotesPageView />}
        </div>
        {pane === 'format' && <FormatPane />}
        {pane === 'animation' && <AnimationPane />}
        {pane === 'selection' && <SelectionPane />}
      </div>
      <StatusBar />
      {!isBackstage && <ContextMenuHost />}
      <DialogHost />
      <PreviewHost />
      <PrintHost />
      <Toasts />
    </div>
  );
}
