import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { initFonts } from './model/fonts';
import { restoreAutosave, startAutosave } from './io/files';
import { toast } from './model/store';

async function boot() {
  const restored = await restoreAutosave();
  startAutosave();
  initFonts();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  if (restored) setTimeout(() => toast('지난번에 작업하던 문서를 불러왔어요'), 400);
}
boot();
