import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { toBlob } from 'html-to-image';
import type { Presentation } from '../model/types';
import { SlideView } from '../render/SlideView';

/** 슬라이드 한 장을 그림으로 (2배 해상도) */
export async function renderSlideImage(pres: Presentation, index: number, fmt: 'png' | 'jpg', pixelRatio = 2): Promise<Blob> {
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-20000px;top:0;width:${pres.width}px;height:${pres.height}px;`;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => {
      root.render(createElement(SlideView, { pres, slide: pres.slides[index], index, ctx: { mode: 'thumb' } }));
    });
    await document.fonts.ready;
    await Promise.all(Array.from(host.querySelectorAll('img')).map((img) => (img.complete ? null : img.decode().catch(() => null))));
    const node = host.firstElementChild as HTMLElement;
    const blob = await toBlob(node, {
      pixelRatio,
      width: pres.width,
      height: pres.height,
      backgroundColor: fmt === 'jpg' ? '#ffffff' : undefined,
      type: fmt === 'jpg' ? 'image/jpeg' : 'image/png',
      quality: 0.92,
      cacheBust: false,
    });
    if (!blob) throw new Error('render failed');
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}
