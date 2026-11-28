import { useEffect, useState } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { setState, useEditor } from '../model/store';
import { useSelection } from './selinfo';
import { HomeTab, InsertTab } from './HomeInsert';
import { AnimationsTab, ChartDesignTab, DesignTab, PictureFormatTab, ShapeFormatTab, SlideShowTab, TableDesignTab, TableLayoutTab, TransitionsTab, ViewTab } from './OtherTabs';

const TABS: { id: string; label: string; key: string }[] = [
  { id: 'file', label: '파일', key: 'F' },
  { id: 'home', label: '홈', key: 'H' },
  { id: 'insert', label: '삽입', key: 'N' },
  { id: 'design', label: '디자인', key: 'G' },
  { id: 'transitions', label: '전환', key: 'K' },
  { id: 'animations', label: '애니메이션', key: 'A' },
  { id: 'slideshow', label: '슬라이드 쇼', key: 'S' },
  { id: 'view', label: '보기', key: 'W' },
];

export function Ribbon() {
  const tab = useEditor((s) => s.tab);
  const { first, table } = useSelection();
  const [collapsed, setCollapsed] = useState(false);
  const [keytips, setKeytips] = useState(false);

  useEffect(() => {
    const t = () => setCollapsed((c) => !c);
    window.addEventListener('ws-toggle-ribbon', t);
    // Alt 키만 누르면 탭 단축키 표시
    let altAlone = false;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Alt') altAlone = true;
      else {
        altAlone = false;
        setKeytips(false);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altAlone) {
        e.preventDefault();
        setKeytips((k) => !k);
      }
    };
    const blur = () => setKeytips(false);
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('pointerdown', blur, true);
    return () => {
      window.removeEventListener('ws-toggle-ribbon', t);
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('pointerdown', blur, true);
    };
  }, []);

  const ctxTabs: { id: string; label: string }[] = [];
  if (first?.type === 'shape' || first?.type === 'line' || first?.type === 'group') ctxTabs.push({ id: 'shapeFormat', label: '도형 서식' });
  if (first?.type === 'image') ctxTabs.push({ id: 'pictureFormat', label: '그림 서식' });
  if (table) ctxTabs.push({ id: 'tableDesign', label: '테이블 디자인' }, { id: 'tableLayout', label: '레이아웃' });
  if (first?.type === 'chart') ctxTabs.push({ id: 'chartDesign', label: '차트 디자인' });
  const activeTab = tab.startsWith('shape') || tab.startsWith('picture') || tab.startsWith('table') || tab.startsWith('chart') ? (ctxTabs.some((t) => t.id === tab) ? tab : 'home') : tab;

  const body = (() => {
    switch (activeTab) {
      case 'home':
        return <HomeTab />;
      case 'insert':
        return <InsertTab />;
      case 'design':
        return <DesignTab />;
      case 'transitions':
        return <TransitionsTab />;
      case 'animations':
        return <AnimationsTab />;
      case 'slideshow':
        return <SlideShowTab />;
      case 'view':
        return <ViewTab />;
      case 'shapeFormat':
        return <ShapeFormatTab />;
      case 'pictureFormat':
        return <PictureFormatTab />;
      case 'tableDesign':
        return <TableDesignTab />;
      case 'tableLayout':
        return <TableLayoutTab />;
      case 'chartDesign':
        return <ChartDesignTab />;
      default:
        return null;
    }
  })();

  return (
    <div className={`ribbon ${collapsed ? 'collapsed' : ''}`}>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className={`tab ${t.id === 'file' ? 'file' : ''} ${activeTab === t.id ? 'on' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (t.id === 'file') setState({ dialog: { kind: 'backstage' } });
              else setState({ tab: t.id });
              setKeytips(false);
            }}
            onDoubleClick={() => setCollapsed((c) => !c)}
          >
            {t.label}
            {keytips && <span className="keytip">{t.key}</span>}
          </button>
        ))}
        {ctxTabs.map((t) => (
          <button key={t.id} type="button" className={`tab ctx ${activeTab === t.id ? 'on' : ''}`} onMouseDown={(e) => e.preventDefault()} onClick={() => setState({ tab: t.id })}>
            {t.label}
          </button>
        ))}
        <div className="tabs-spacer" />
        <button type="button" className="tab collapse-btn" title={collapsed ? '리본 펼치기 (Ctrl+F1)' : '리본 축소 (Ctrl+F1)'} onClick={() => setCollapsed((c) => !c)}>
          {collapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
      </div>
      {!collapsed && <div className="ribbon-body">{body}</div>}
    </div>
  );
}
