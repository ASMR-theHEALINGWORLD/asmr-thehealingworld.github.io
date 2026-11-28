import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  // 상대 경로로 빌드해서 GitHub Pages(https://아이디.github.io/저장소이름/)에서도 그대로 동작
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      // 힐링 월드(/) + 웹 슬라이드(/slides/) 두 페이지
      input: {
        main: resolve(__dirname, 'index.html'),
        slides: resolve(__dirname, 'slides/index.html'),
      },
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id) || id.includes('vite/preload-helper')) return 'react';
          if (/node_modules\/(three|@react-three)/.test(id)) return 'three';
          if (/node_modules\/(pptxgenjs|jszip)/.test(id)) return 'office';
        },
      },
    },
  },
});
