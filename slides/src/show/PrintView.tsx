import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { useEditor } from '../model/store';
import { SlideView } from '../render/SlideView';

type Opts = { notes?: boolean; perPage?: 1 | 2 | 3 | 6 };

/** 인쇄 / PDF: 슬라이드마다 한 페이지 (또는 유인물/노트) */
export function PrintHost() {
  const [opts, setOpts] = useState<Opts | null>(null);
  const pres = useEditor((s) => s.pres);
  useEffect(() => {
    const h = (e: Event) => {
      flushSync(() => setOpts((e as CustomEvent).detail ?? {}));
      const done = () => setOpts(null);
      const run = async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.querySelectorAll('.print-root img')).map((i) => ((i as HTMLImageElement).complete ? null : (i as HTMLImageElement).decode().catch(() => null))));
        window.addEventListener('afterprint', done, { once: true });
        window.print();
        setTimeout(done, 1000);
      };
      setTimeout(run, 50);
    };
    window.addEventListener('ws-print', h);
    return () => window.removeEventListener('ws-print', h);
  }, []);
  if (!opts) return null;
  const slides = pres.slides.map((s, i) => ({ s, i })).filter(({ s }) => !s.hidden);
  const per = opts.notes ? 1 : opts.perPage ?? 1;
  const handout = opts.notes || per > 1;
  const pageCss = handout ? '@page { size: A4 portrait; margin: 12mm; }' : `@page { size: ${pres.width}pt ${pres.height}pt; margin: 0; }`;
  // A4 세로 안쪽 너비 ≈ 186mm = 527pt
  const thumbW = opts.notes ? 480 : per === 2 ? 400 : per === 3 ? 250 : per === 6 ? 250 : pres.width;
  const scale = thumbW / pres.width;
  const pages: { s: typeof slides }[] = [];
  for (let i = 0; i < slides.length; i += per) pages.push({ s: slides.slice(i, i + per) });
  return createPortal(
    <div className="print-root">
      <style>{pageCss}</style>
      {pages.map((p, pi) => (
        <div key={pi} className={`print-page ${handout ? 'handout' : ''} per-${per}`} style={handout ? undefined : { width: `${pres.width}pt`, height: `${pres.height}pt` }}>
          {p.s.map(({ s, i }) => (
            <div key={s.id} className="print-item">
              <div className="print-slide" style={{ width: thumbW, height: pres.height * scale, ...(handout ? {} : { width: `${pres.width}pt`, height: `${pres.height}pt` }) }}>
                <SlideView pres={pres} slide={s} index={i} ctx={{ mode: 'thumb' }} scale={handout ? scale : 1} style={handout ? undefined : { transform: `scale(${4 / 3})` }} />
              </div>
              {opts.notes && <div className="print-notes">{s.notes}</div>}
              {per === 3 && <div className="print-lines">{Array.from({ length: 6 }, (_, k) => <i key={k} />)}</div>}
            </div>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
}
