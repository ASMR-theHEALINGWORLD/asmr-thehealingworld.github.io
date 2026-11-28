import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { X, FilePlus, FolderOpen, Save, Printer, Download, Image as ImageIcon, FileText, Keyboard, Type, Trash2 } from 'lucide-react';
import type { Draft } from 'immer';
import { commit, curSlide, findEl, getState, goSlide, select, setState, updateEls, useEditor, toast } from '../model/store';
import { newDocument, openRecent, pickAndOpen, printSlides, recentDocs, removeRecent, saveAs, save, type ExportKind } from '../io/files';
import { THEMES, SLIDE_SIZES } from '../model/defaults';
import { ThemeThumb } from '../ribbon/OtherTabs';
import { changeSlideSize } from '../model/actions';
import { insertLink, escapeHtml } from '../editor/textCommands';
import type { ChartEl, SlideElement, ThemeColors } from '../model/types';
import { htmlToText } from '../render/TextContent';
import { resolveColor } from '../render/paint';
import { toHex } from '../model/defaults';
import { FontList } from '../ribbon/FontPicker';
import { useFonts, removeUploadedFont, loadLocalFonts, localFontsSupported } from '../model/fonts';
import { ptToCm, cmToPt, NumField } from '../ribbon/ui';

function Modal({ title, children, onClose, wide, footer }: { title: string; children: ReactNode; onClose?: () => void; wide?: boolean; footer?: ReactNode }) {
  const close = onClose ?? (() => setState({ dialog: null }));
  return (
    <div className="modal-back" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <div className="modal-head">
          <b>{title}</b>
          <button type="button" className="icon-btn" onClick={close}>
            <X size={16} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function DialogHost() {
  const d = useEditor((s) => s.dialog);
  if (!d) return null;
  switch (d.kind) {
    case 'busy':
      return (
        <div className="modal-back busy">
          <div className="busy-box">
            <span className="spinner" /> {String(d.data ?? '처리 중…')}
          </div>
        </div>
      );
    case 'backstage':
      return <Backstage />;
    case 'saveAs':
      return <SaveAsDialog />;
    case 'print':
      return <PrintDialog />;
    case 'find':
      return <FindDialog mode={d.data === 'replace' ? 'replace' : 'find'} />;
    case 'link':
      return <LinkDialog />;
    case 'chartData':
      return <ChartDataDialog id={String(d.data)} />;
    case 'shortcuts':
      return <ShortcutsDialog />;
    case 'headerFooter':
      return <HeaderFooterDialog />;
    case 'slideSize':
      return <SlideSizeDialog />;
    case 'themeColors':
      return <ThemeColorsDialog />;
    case 'fonts':
      return <FontsDialog />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------ 파일 (백스테이지) */

function Backstage() {
  const [page, setPage] = useState<'home' | 'new' | 'open' | 'export' | 'info'>('home');
  const fileName = useEditor((s) => s.fileName);
  const pres = useEditor((s) => s.pres);
  const [recent, setRecent] = useState(recentDocs());
  const close = () => setState({ dialog: null });
  const item = (id: typeof page, icon: ReactNode, label: string) => (
    <button type="button" className={`bs-nav ${page === id ? 'on' : ''}`} onClick={() => setPage(id)}>
      {icon} {label}
    </button>
  );
  return (
    <div className="backstage">
      <nav className="bs-side">
        <button type="button" className="bs-back" onClick={close}>
          ← 돌아가기
        </button>
        {item('home', <span>🏠</span>, '홈')}
        {item('new', <FilePlus size={16} />, '새로 만들기')}
        {item('open', <FolderOpen size={16} />, '열기')}
        {item('info', <FileText size={16} />, '정보')}
        <button type="button" className="bs-nav" onClick={() => save()}>
          <Save size={16} /> 저장 <small>Ctrl+S</small>
        </button>
        <button type="button" className="bs-nav" onClick={() => setState({ dialog: { kind: 'saveAs' } })}>
          <Save size={16} /> 다른 이름으로 저장 <small>F12</small>
        </button>
        <button type="button" className="bs-nav" onClick={() => setState({ dialog: { kind: 'print' } })}>
          <Printer size={16} /> 인쇄 <small>Ctrl+P</small>
        </button>
        {item('export', <Download size={16} />, '내보내기')}
        <div className="bs-flex" />
        <button type="button" className="bs-nav" onClick={() => setState({ dialog: { kind: 'fonts' } })}>
          <Type size={16} /> 글꼴 관리
        </button>
        <button type="button" className="bs-nav" onClick={() => setState({ dialog: { kind: 'shortcuts' } })}>
          <Keyboard size={16} /> 단축키 <small>F1</small>
        </button>
      </nav>
      <main className="bs-main">
        {(page === 'home' || page === 'new') && (
          <>
            <h2>{page === 'home' ? '안녕하세요' : '새로 만들기'}</h2>
            <div className="bs-themes">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className="bs-theme" onClick={() => { newDocument(t.id); close(); }}>
                  <ThemeThumb theme={t} width={180} />
                  <span>{t.id === 'office' ? '새 프레젠테이션' : t.name}</span>
                </button>
              ))}
            </div>
          </>
        )}
        {(page === 'home' || page === 'open') && (
          <>
            <h3>{page === 'open' ? '열기' : '최근 항목'}</h3>
            <div className="bs-row">
              <button type="button" className="btn primary" onClick={() => pickAndOpen()}>
                <FolderOpen size={15} /> 찾아보기 (.pptx / .wslides)
              </button>
              <span className="muted">파일을 화면에 끌어다 놓아도 열려요</span>
            </div>
            <div className="bs-recent">
              {recent.length === 0 && <p className="muted">최근에 연 문서가 없어요.</p>}
              {recent.map((r) => (
                <div key={r.id} className="bs-recent-row">
                  <button type="button" onClick={() => { openRecent(r.id); close(); }}>
                    <b>{r.title}</b>
                    <small>
                      슬라이드 {r.slides}장 · {new Date(r.modified).toLocaleString('ko-KR')}
                    </small>
                  </button>
                  <button type="button" className="icon-btn" title="목록에서 제거" onClick={async () => { await removeRecent(r.id); setRecent(recentDocs()); }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {page === 'info' && (
          <>
            <h2>정보</h2>
            <table className="bs-info">
              <tbody>
                <tr><th>파일 이름</th><td><input className="fp-input" value={fileName} onChange={(e) => setState({ fileName: e.target.value })} /></td></tr>
                <tr><th>제목</th><td><input className="fp-input" value={pres.title} onChange={(e) => commit((d) => { d.title = e.target.value; }, { merge: 'title' })} /></td></tr>
                <tr><th>만든 이</th><td><input className="fp-input" value={pres.author ?? ''} onChange={(e) => commit((d) => { d.author = e.target.value; }, { merge: 'author' })} /></td></tr>
                <tr><th>슬라이드</th><td>{pres.slides.length}장</td></tr>
                <tr><th>크기</th><td>{ptToCm(pres.width)} × {ptToCm(pres.height)} cm</td></tr>
                <tr><th>만든 날짜</th><td>{new Date(pres.created).toLocaleString('ko-KR')}</td></tr>
                <tr><th>수정한 날짜</th><td>{new Date(pres.modified).toLocaleString('ko-KR')}</td></tr>
              </tbody>
            </table>
            <p className="muted">문서는 이 브라우저에 자동으로 저장돼요. 다른 PC 에서 열려면 [다른 이름으로 저장] 으로 파일을 만들어 주세요.</p>
          </>
        )}
        {page === 'export' && <ExportList />}
      </main>
    </div>
  );
}

function ExportList() {
  const list: [ExportKind, string, string][] = [
    ['pptx', 'PowerPoint 프레젠테이션 (.pptx)', 'PowerPoint, Keynote, 구글 프레젠테이션에서 열 수 있어요. (애니메이션은 빠져요)'],
    ['native', '웹 슬라이드 파일 (.wslides)', '애니메이션·전환까지 모든 것을 그대로 보관해요.'],
    ['pdf', 'PDF', '인쇄 창에서 “PDF로 저장”을 고르세요.'],
    ['png', '현재 슬라이드 PNG 그림', '고화질(2배) 그림'],
    ['jpg', '현재 슬라이드 JPEG 그림', ''],
    ['pngAll', '모든 슬라이드 PNG (ZIP)', ''],
    ['outline', '개요 (.txt)', '슬라이드의 글자만 모아서 저장'],
  ];
  return (
    <>
      <h2>내보내기</h2>
      <div className="bs-export">
        {list.map(([k, t, d]) => (
          <button key={k} type="button" className="bs-exp" onClick={() => saveAs(k)}>
            {k === 'png' || k === 'jpg' || k === 'pngAll' ? <ImageIcon size={22} /> : <Download size={22} />}
            <span>
              <b>{t}</b>
              <small>{d}</small>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}

function SaveAsDialog() {
  const fileName = useEditor((s) => s.fileName);
  const [name, setName] = useState(fileName);
  const [kind, setKind] = useState<ExportKind>(() => {
    try {
      return (localStorage.getItem('wp.saveKind') as ExportKind) || 'pptx';
    } catch {
      return 'pptx';
    }
  });
  const go = () => {
    try {
      localStorage.setItem('wp.saveKind', kind);
    } catch {
      /* 무시 */
    }
    setState({ dialog: null, fileName: name });
    saveAs(kind, name);
  };
  return (
    <Modal
      title="다른 이름으로 저장"
      footer={
        <>
          <button type="button" className="btn" onClick={() => setState({ dialog: null })}>취소</button>
          <button type="button" className="btn primary" onClick={go}>저장</button>
        </>
      }
    >
      <label className="fp-field col">
        <span>파일 이름</span>
        <input className="fp-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }} />
      </label>
      <label className="fp-field col">
        <span>파일 형식</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as ExportKind)}>
          <option value="pptx">PowerPoint 프레젠테이션 (*.pptx)</option>
          <option value="native">웹 슬라이드 – 모든 기능 보존 (*.wslides)</option>
          <option value="pdf">PDF (*.pdf)</option>
          <option value="png">PNG 그림 – 현재 슬라이드 (*.png)</option>
          <option value="pngAll">PNG 그림 – 모든 슬라이드 (*.zip)</option>
          <option value="jpg">JPEG 그림 – 현재 슬라이드 (*.jpg)</option>
          <option value="outline">개요 텍스트 (*.txt)</option>
        </select>
      </label>
      {kind === 'pptx' && <p className="muted">PowerPoint 형식에는 이 앱의 애니메이션이 저장되지 않아요. 전부 보관하려면 .wslides 도 함께 저장해 두세요.</p>}
    </Modal>
  );
}

function PrintDialog() {
  const [notes, setNotes] = useState(false);
  const [per, setPer] = useState<1 | 2 | 3 | 6>(1);
  return (
    <Modal
      title="인쇄"
      footer={
        <>
          <button type="button" className="btn" onClick={() => setState({ dialog: null })}>취소</button>
          <button type="button" className="btn primary" onClick={() => printSlides({ notes, perPage: per })}>
            <Printer size={14} /> 인쇄
          </button>
        </>
      }
    >
      <div className="fp-radios">
        <label><input type="radio" checked={per === 1 && !notes} onChange={() => { setPer(1); setNotes(false); }} /> 전체 페이지 슬라이드</label>
        <label><input type="radio" checked={notes} onChange={() => { setPer(1); setNotes(true); }} /> 슬라이드 노트</label>
        <label><input type="radio" checked={per === 2} onChange={() => { setPer(2); setNotes(false); }} /> 유인물 (2슬라이드)</label>
        <label><input type="radio" checked={per === 3} onChange={() => { setPer(3); setNotes(false); }} /> 유인물 (3슬라이드, 메모 칸)</label>
        <label><input type="radio" checked={per === 6} onChange={() => { setPer(6); setNotes(false); }} /> 유인물 (6슬라이드)</label>
      </div>
      <p className="muted">PDF 로 저장하려면 인쇄 창의 프린터에서 “PDF로 저장”을 고르세요. 숨긴 슬라이드는 인쇄하지 않아요.</p>
    </Modal>
  );
}

/* ------------------------------------------------------------ 찾기/바꾸기 */

function FindDialog({ mode }: { mode: 'find' | 'replace' }) {
  const [q, setQ] = useState('');
  const [rep, setRep] = useState('');
  const [mcase, setMcase] = useState(false);
  const [whole, setWhole] = useState(false);
  const [pos, setPos] = useState(-1);
  const pres = useEditor((s) => s.pres);
  const re = useMemo(() => {
    if (!q) return null;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(whole ? `\\b${esc}\\b` : esc, mcase ? 'g' : 'gi');
  }, [q, mcase, whole]);
  const hits = useMemo(() => {
    if (!re) return [] as { slide: number; id: string }[];
    const out: { slide: number; id: string }[] = [];
    pres.slides.forEach((s, si) => {
      const walk = (els: SlideElement[]) =>
        els.forEach((e) => {
          if (e.type === 'shape' && re.test(htmlToText(e.text.html))) out.push({ slide: si, id: e.id });
          if (e.type === 'table' && e.rows.some((r) => r.some((c) => re.test(htmlToText(c.html))))) out.push({ slide: si, id: e.id });
          if (e.type === 'group') walk(e.children);
          re.lastIndex = 0;
        });
      walk(s.elements);
    });
    return out;
  }, [re, pres]);
  const next = () => {
    if (!hits.length) {
      toast('찾는 항목이 없어요');
      return;
    }
    const n = (pos + 1) % hits.length;
    setPos(n);
    goSlide(hits[n].slide);
    select([hits[n].id]);
  };
  const replaceInHtml = (html: string, all: boolean) => {
    if (!re) return html;
    const d = document.createElement('div');
    d.innerHTML = html;
    const w = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
    let n: Node | null;
    let done = false;
    while ((n = w.nextNode())) {
      if (done) break;
      const v = n.nodeValue ?? '';
      re.lastIndex = 0;
      if (re.test(v)) {
        re.lastIndex = 0;
        n.nodeValue = all ? v.replace(re, rep) : v.replace(new RegExp(re.source, re.flags.replace('g', '')), rep);
        if (!all) done = true;
      }
    }
    return d.innerHTML;
  };
  const replace = (all: boolean) => {
    if (!re) return;
    let count = 0;
    commit((d) => {
      d.slides.forEach((s, si) => {
        if (!all && hits[Math.max(0, pos)]?.slide !== si) return;
        const walk = (els: Draft<SlideElement>[]) =>
          els.forEach((e) => {
            if (!all && hits[Math.max(0, pos)]?.id !== e.id) {
              if (e.type === 'group') walk(e.children);
              return;
            }
            if (e.type === 'shape') {
              const nh = replaceInHtml(e.text.html, all);
              if (nh !== e.text.html) count++;
              e.text.html = nh;
            }
            if (e.type === 'table') e.rows.forEach((r) => r.forEach((c) => { const nh = replaceInHtml(c.html, all); if (nh !== c.html) count++; c.html = nh; }));
            if (e.type === 'group') walk(e.children);
          });
        walk(s.elements);
      });
    });
    toast(all ? `${count}개 항목을 바꿨어요` : '바꿨어요');
    if (!all) next();
  };
  return (
    <div className="find-box" onKeyDown={(e) => e.stopPropagation()}>
      <div className="modal-head">
        <b>{mode === 'replace' ? '바꾸기' : '찾기'}</b>
        <button type="button" className="icon-btn" onClick={() => setState({ dialog: null })}>
          <X size={16} />
        </button>
      </div>
      <div className="modal-body">
        <label className="fp-field col">
          <span>찾을 내용</span>
          <input className="fp-input" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setPos(-1); }} onKeyDown={(e) => { if (e.key === 'Enter') next(); if (e.key === 'Escape') setState({ dialog: null }); }} />
        </label>
        {mode === 'replace' && (
          <label className="fp-field col">
            <span>바꿀 내용</span>
            <input className="fp-input" value={rep} onChange={(e) => setRep(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setState({ dialog: null }); }} />
          </label>
        )}
        <label className="chk"><input type="checkbox" checked={mcase} onChange={(e) => setMcase(e.target.checked)} /> 대/소문자 구분</label>
        <label className="chk"><input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} /> 단어 단위로</label>
        <p className="muted">{q ? `${hits.length}개 개체에서 찾음` : ''}</p>
      </div>
      <div className="modal-foot">
        {mode === 'find' && <button type="button" className="btn" onClick={() => setState({ dialog: { kind: 'find', data: 'replace' } })}>바꾸기...</button>}
        {mode === 'replace' && (
          <>
            <button type="button" className="btn" onClick={() => replace(false)} disabled={!hits.length}>바꾸기</button>
            <button type="button" className="btn" onClick={() => replace(true)} disabled={!hits.length}>모두 바꾸기</button>
          </>
        )}
        <button type="button" className="btn primary" onClick={next}>다음 찾기</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ 링크 */

function LinkDialog() {
  const st = getState();
  const el = st.sel[0] ? findEl(curSlide().elements, st.sel[0]) : null;
  const [url, setUrl] = useState(el?.link && !el.link.startsWith('#slide:') ? el.link : '');
  const [slideId, setSlideId] = useState(el?.link?.startsWith('#slide:') ? el.link.slice(7) : '');
  const [text, setText] = useState(window.getSelection()?.toString() ?? '');
  const [mode, setMode] = useState<'web' | 'slide'>(slideId ? 'slide' : 'web');
  const pres = useEditor((s) => s.pres);
  const apply = () => {
    let target = mode === 'slide' ? (slideId ? `#slide:${slideId}` : '') : url.trim();
    if (target && mode === 'web' && !/^(https?:|mailto:|#)/.test(target)) target = 'https://' + target;
    setState({ dialog: null });
    requestAnimationFrame(() => insertLink(target, text));
  };
  return (
    <Modal
      title="링크 삽입"
      footer={
        <>
          {el?.link && <button type="button" className="btn" onClick={() => { updateEls(st.sel, (e) => { e.link = undefined; }); setState({ dialog: null }); }}>링크 제거</button>}
          <button type="button" className="btn" onClick={() => setState({ dialog: null })}>취소</button>
          <button type="button" className="btn primary" onClick={apply}>확인</button>
        </>
      }
    >
      <div className="seg">
        <button type="button" className={mode === 'web' ? 'on' : ''} onClick={() => setMode('web')}>기존 파일/웹 페이지</button>
        <button type="button" className={mode === 'slide' ? 'on' : ''} onClick={() => setMode('slide')}>현재 문서</button>
      </div>
      {st.editing && (
        <label className="fp-field col">
          <span>표시할 텍스트</span>
          <input className="fp-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        </label>
      )}
      {mode === 'web' ? (
        <label className="fp-field col">
          <span>주소</span>
          <input className="fp-input" autoFocus placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') apply(); }} />
        </label>
      ) : (
        <div className="link-slides">
          {pres.slides.map((s, i) => {
            const t = s.elements.find((e) => e.type === 'shape' && e.placeholder === 'title');
            return (
              <button key={s.id} type="button" className={slideId === s.id ? 'on' : ''} onClick={() => setSlideId(s.id)}>
                {i + 1}. {t && t.type === 'shape' ? htmlToText(t.text.html) || '슬라이드' : '슬라이드'}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------ 차트 데이터 */

function ChartDataDialog({ id }: { id: string }) {
  const el = findEl(curSlide().elements, id) as ChartEl | null;
  const [data, setData] = useState(() => (el ? { categories: [...el.categories], series: el.series.map((s) => ({ ...s, values: [...s.values] })) } : null));
  if (!el || !data) return null;
  const theme = getState().pres.theme;
  const palette = [theme.colors.accent1, theme.colors.accent2, theme.colors.accent3, theme.colors.accent4, theme.colors.accent5, theme.colors.accent6];
  const apply = (d: NonNullable<typeof data> = data) =>
    updateEls([id], (e) => {
      if (e.type === 'chart') {
        e.categories = d.categories;
        e.series = d.series as never;
      }
    }, 'chartdata');
  type Data = NonNullable<typeof data>;
  const upd = (fn: (d: Data) => void) => {
    const n: Data = structuredClone(data);
    fn(n);
    setData(n);
    apply(n);
  };
  const onPaste = (e: React.ClipboardEvent) => {
    const t = e.clipboardData.getData('text/plain');
    if (!t.includes('\t')) return;
    e.preventDefault();
    // 엑셀에서 복사한 표 붙여넣기: 첫 행 = 계열 이름, 첫 열 = 항목
    const rows = t.trim().split(/\r?\n/).map((r) => r.split('\t'));
    const head = rows[0].slice(1);
    const cats = rows.slice(1).map((r) => r[0]);
    const series = head.map((name, si) => ({ name, color: data.series[si]?.color ?? palette[si % 6], values: rows.slice(1).map((r) => parseFloat(r[si + 1]) || 0) }));
    upd((d) => {
      d.categories = cats;
      d.series = series;
    });
  };
  return (
    <Modal title="차트 데이터 편집" wide footer={<button type="button" className="btn primary" onClick={() => setState({ dialog: null })}>닫기</button>}>
      <p className="muted">값을 고치면 바로 반영돼요. 엑셀에서 표를 복사해 아래 칸에 붙여 넣을 수도 있어요.</p>
      <div className="chart-sheet" onPaste={onPaste} onKeyDown={(e) => e.stopPropagation()}>
        <table>
          <thead>
            <tr>
              <th />
              {data.series.map((s, si) => (
                <th key={si}>
                  <input type="color" value={toHex(resolveColor(s.color, theme))} onChange={(e) => upd((d) => { d.series[si].color = e.target.value; })} />
                  <input value={s.name} onChange={(e) => upd((d) => { d.series[si].name = e.target.value; })} />
                  <button type="button" className="icon-btn" title="계열 삭제" onClick={() => upd((d) => { d.series.splice(si, 1); })}>✕</button>
                </th>
              ))}
              <th>
                <button type="button" className="mini-btn" onClick={() => upd((d) => { d.series.push({ name: `계열 ${d.series.length + 1}`, color: palette[d.series.length % 6], values: d.categories.map(() => 0) }); })}>+ 계열</button>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.categories.map((c, ci) => (
              <tr key={ci}>
                <th>
                  <input value={c} onChange={(e) => upd((d) => { d.categories[ci] = e.target.value; })} />
                </th>
                {data.series.map((s, si) => (
                  <td key={si}>
                    <input type="number" value={s.values[ci] ?? 0} onChange={(e) => upd((d) => { d.series[si].values[ci] = parseFloat(e.target.value) || 0; })} />
                  </td>
                ))}
                <td>
                  <button type="button" className="icon-btn" title="항목 삭제" onClick={() => upd((d) => { d.categories.splice(ci, 1); d.series.forEach((s) => s.values.splice(ci, 1)); })}>✕</button>
                </td>
              </tr>
            ))}
            <tr>
              <th>
                <button type="button" className="mini-btn" onClick={() => upd((d) => { d.categories.push(`항목 ${d.categories.length + 1}`); d.series.forEach((s) => s.values.push(0)); })}>+ 항목</button>
              </th>
            </tr>
          </tbody>
        </table>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------ 기타 */

const SHORTCUTS: [string, [string, string][]][] = [
  ['자주 쓰는 단축키', [
    ['새 프레젠테이션', 'Ctrl+N'], ['열기', 'Ctrl+O'], ['저장', 'Ctrl+S'], ['다른 이름으로 저장', 'F12'], ['인쇄 / PDF', 'Ctrl+P'],
    ['실행 취소', 'Ctrl+Z'], ['다시 실행', 'Ctrl+Y'], ['찾기', 'Ctrl+F'], ['바꾸기', 'Ctrl+H'], ['리본 축소/펼치기', 'Ctrl+F1'],
    ['리본 탭 이동', 'Alt+H / N / G / K / A / S / W'], ['도움말 (이 창)', 'F1'],
  ]],
  ['슬라이드', [
    ['새 슬라이드', 'Ctrl+M'], ['슬라이드/개체 복제', 'Ctrl+D'], ['슬라이드 이동 (패널)', 'Ctrl+↑ / Ctrl+↓'], ['처음/끝으로 이동 (패널)', 'Ctrl+Shift+↑/↓'],
    ['다음/이전 슬라이드', 'PageDown / PageUp'], ['처음/마지막 슬라이드', 'Home / End'],
  ]],
  ['개체', [
    ['모두 선택', 'Ctrl+A'], ['복사 / 잘라내기 / 붙여넣기', 'Ctrl+C / X / V'], ['삭제', 'Delete'], ['그룹 / 그룹 해제', 'Ctrl+G / Ctrl+Shift+G'],
    ['서식 복사 / 붙여넣기', 'Ctrl+Shift+C / Ctrl+Shift+V'], ['맨 앞으로 / 맨 뒤로', 'Ctrl+Shift+] / Ctrl+Shift+['], ['조금씩 이동', '방향키 (Ctrl: 더 조금)'],
    ['크기 조절', 'Shift+방향키'], ['15° 회전', 'Alt+← / Alt+→'], ['다음 개체 선택', 'Tab / Shift+Tab'], ['텍스트 편집 시작/끝', 'F2 / Enter / Esc'],
    ['끌어서 복사', 'Ctrl+끌기'], ['비율 유지 / 수평·수직', 'Shift+끌기'], ['가운데에서 크기 조절', 'Ctrl+크기 조절'], ['스냅 끄기', 'Alt+끌기'],
    ['링크', 'Ctrl+K'], ['선택 창', 'Alt+F10'], ['눈금선 / 안내선', 'Shift+F9 / Alt+F9'], ['확대/축소', 'Ctrl+마우스 휠'],
  ]],
  ['글자', [
    ['굵게 / 기울임꼴 / 밑줄', 'Ctrl+B / I / U'], ['가운데 / 왼쪽 / 오른쪽 / 양쪽 맞춤', 'Ctrl+E / L / R / J'], ['글꼴 크기 크게 / 작게', 'Ctrl+Shift+> / <, Ctrl+] / ['],
    ['위 첨자 / 아래 첨자', 'Ctrl+Shift+= / Ctrl+='], ['서식 지우기', 'Ctrl+Space'], ['대/소문자 바꾸기', 'Shift+F3'], ['글꼴 / 크기 상자로', 'Ctrl+Shift+F / Ctrl+Shift+P'],
    ['목록 수준 늘림/줄임', 'Tab / Shift+Tab'], ['글꼴 서식 창', 'Ctrl+T'], ['서식 없이 붙여넣기', 'Ctrl+Shift+V'],
  ]],
  ['슬라이드 쇼', [
    ['처음부터', 'F5'], ['현재 슬라이드부터', 'Shift+F5'], ['발표자 보기', 'Alt+F5'], ['다음', 'N, Space, →, ↓, Enter, PageDown, 클릭'],
    ['이전', 'P, Backspace, ←, ↑, PageUp'], ['n번 슬라이드로', '번호 입력 + Enter'], ['검은/흰 화면', 'B 또는 . / W 또는 ,'], ['모든 슬라이드 보기', 'G 또는 Ctrl+S'],
    ['펜 / 형광펜 / 지우개 / 레이저', 'Ctrl+P / Ctrl+I / Ctrl+E / Ctrl+L'], ['화살표 포인터', 'Ctrl+A'], ['그린 것 모두 지우기', 'E'], ['포인터 숨기기', 'Ctrl+H'],
    ['확대 / 축소', '+ / -'], ['끝내기', 'Esc'],
  ]],
];

function ShortcutsDialog() {
  return (
    <Modal title="단축키 (PowerPoint 와 같아요)" wide>
      <div className="shortcut-cols">
        {SHORTCUTS.map(([t, list]) => (
          <div key={t}>
            <h4>{t}</h4>
            <table className="sc-table">
              <tbody>
                {list.map(([a, b]) => (
                  <tr key={a}>
                    <td>{a}</td>
                    <td><kbd>{b}</kbd></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <p className="muted">Mac 에서는 Ctrl 대신 ⌘ 를 누르세요. 브라우저가 먼저 쓰는 일부 키(Ctrl+N, Ctrl+W 등)는 설치형 앱(주소창 오른쪽 '설치')으로 쓰면 그대로 동작해요.</p>
    </Modal>
  );
}

function HeaderFooterDialog() {
  const f = useEditor((s) => s.pres.footer) ?? { text: '', showNumber: false, showDate: false, hideOnTitle: true };
  const set = (p: Partial<typeof f>) => commit((d) => { d.footer = { ...f, ...p }; }, { merge: 'footer' });
  return (
    <Modal title="머리글/바닥글" footer={<button type="button" className="btn primary" onClick={() => setState({ dialog: null })}>모두 적용</button>}>
      <label className="chk"><input type="checkbox" checked={f.showDate} onChange={(e) => set({ showDate: e.target.checked })} /> 날짜 및 시간</label>
      <label className="chk"><input type="checkbox" checked={f.showNumber} onChange={(e) => set({ showNumber: e.target.checked })} /> 슬라이드 번호</label>
      <label className="chk"><input type="checkbox" checked={!!f.text} onChange={(e) => set({ text: e.target.checked ? '바닥글' : '' })} /> 바닥글</label>
      {!!f.text && <input className="fp-input" value={f.text} onChange={(e) => set({ text: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />}
      <label className="chk"><input type="checkbox" checked={f.hideOnTitle} onChange={(e) => set({ hideOnTitle: e.target.checked })} /> 제목 슬라이드에는 표시 안 함</label>
    </Modal>
  );
}

function SlideSizeDialog() {
  const pres = useEditor((s) => s.pres);
  const [w, setW] = useState(ptToCm(pres.width));
  const [h, setH] = useState(ptToCm(pres.height));
  const [mode, setMode] = useState<'scale' | 'fit'>('scale');
  return (
    <Modal
      title="슬라이드 크기"
      footer={
        <>
          <button type="button" className="btn" onClick={() => setState({ dialog: null })}>취소</button>
          <button type="button" className="btn primary" onClick={() => { changeSlideSize(cmToPt(w), cmToPt(h), mode); setState({ dialog: null }); }}>확인</button>
        </>
      }
    >
      <label className="fp-field col">
        <span>슬라이드 크기</span>
        <select onChange={(e) => { const v = SLIDE_SIZES[e.target.value as keyof typeof SLIDE_SIZES]; if (v) { setW(ptToCm(v.w)); setH(ptToCm(v.h)); } }} defaultValue="">
          <option value="">사용자 지정</option>
          {Object.entries(SLIDE_SIZES).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
      </label>
      <div className="fp-field"><span>너비</span><NumField value={w} step={0.1} min={2} max={140} suffix="cm" width={100} onChange={setW} /></div>
      <div className="fp-field"><span>높이</span><NumField value={h} step={0.1} min={2} max={140} suffix="cm" width={100} onChange={setH} /></div>
      <div className="fp-radios">
        <label><input type="radio" checked={mode === 'scale'} onChange={() => setMode('scale')} /> 맞춤 확인 (내용이 잘리지 않게 축소)</label>
        <label><input type="radio" checked={mode === 'fit'} onChange={() => setMode('fit')} /> 최대화 (슬라이드를 가득 채움)</label>
      </div>
    </Modal>
  );
}

function ThemeColorsDialog() {
  const theme = useEditor((s) => s.pres.theme);
  const names: [keyof ThemeColors, string][] = [
    ['dk1', '텍스트/배경 - 어둡게 1'], ['lt1', '텍스트/배경 - 밝게 1'], ['dk2', '텍스트/배경 - 어둡게 2'], ['lt2', '텍스트/배경 - 밝게 2'],
    ['accent1', '강조 1'], ['accent2', '강조 2'], ['accent3', '강조 3'], ['accent4', '강조 4'], ['accent5', '강조 5'], ['accent6', '강조 6'],
    ['hlink', '하이퍼링크'], ['folHlink', '열어 본 하이퍼링크'],
  ];
  return (
    <Modal title="테마 색 사용자 지정" footer={<button type="button" className="btn primary" onClick={() => setState({ dialog: null })}>저장</button>}>
      {names.map(([k, l]) => (
        <div key={k} className="fp-field">
          <span>{l}</span>
          <input type="color" value={theme.colors[k]} onChange={(e) => commit((d) => { d.theme.colors[k] = e.target.value; }, { merge: 'tc' + k })} />
        </div>
      ))}
      <div className="fp-field">
        <span>제목 글자 색</span>
        <input type="color" value={theme.titleColor ?? theme.colors.dk1} onChange={(e) => commit((d) => { d.theme.titleColor = e.target.value; }, { merge: 'ttc' })} />
      </div>
      <div className="fp-field">
        <span>본문 글자 색</span>
        <input type="color" value={theme.textColor ?? theme.colors.dk1} onChange={(e) => commit((d) => { d.theme.textColor = e.target.value; }, { merge: 'txc' })} />
      </div>
    </Modal>
  );
}

function FontsDialog() {
  const fonts = useFonts();
  useEffect(() => {
    if (fonts.localStatus === 'idle') loadLocalFonts(false);
  }, [fonts.localStatus]);
  return (
    <Modal title="글꼴 관리" wide>
      <p>
        <b>내 PC 글꼴 자동 연동:</b>{' '}
        {localFontsSupported()
          ? fonts.localStatus === 'granted'
            ? `연동됨 – 설치된 글꼴 ${fonts.local.length}개를 쓸 수 있어요. 새 글꼴을 설치하면 다음에 열 때 자동으로 나타나요.`
            : '아래 [내 PC 글꼴 불러오기] 를 누르고 권한을 허용하면, 이후에는 자동으로 연동돼요.'
          : `이 브라우저는 글꼴 목록 API 를 지원하지 않아, 흔한 글꼴 중 설치된 ${fonts.local.length}개를 찾았어요. 크롬·엣지에서는 전체 목록이 자동 연동돼요.`}
      </p>
      <p className="muted">PC 에 없는 글꼴을 쓰려면 글꼴 파일(.ttf/.otf/.woff)을 올리세요. 이 브라우저에 보관되어 다음에도 자동으로 쓸 수 있어요. 다른 PC 에서 같은 모양으로 보이게 하려면 ‘웹 글꼴’을 쓰는 게 가장 안전해요.</p>
      {fonts.uploaded.length > 0 && (
        <div className="uploaded-fonts">
          {fonts.uploaded.map((f) => (
            <span key={f.family} className="chip" style={{ fontFamily: f.family }}>
              {f.family}
              <button type="button" onClick={() => removeUploadedFont(f.family)}>✕</button>
            </span>
          ))}
        </div>
      )}
      <div className="fonts-browser">
        <FontList filter="" current="" onPick={(f) => toast(`'${f}' – 글자를 선택한 뒤 [홈] 글꼴 상자에서 고르세요`)} />
      </div>
    </Modal>
  );
}

export const _esc = escapeHtml;
