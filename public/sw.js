/* 힐링 월드 서비스 워커 — 한 번 열어본 뒤에는 인터넷이 없어도 열 수 있어요.
 * - 페이지(index.html): 네트워크 우선 → 실패하면 저장본
 * - 그 외 파일(js/css/폰트/아이콘): 저장본 우선, 뒤에서 최신으로 갱신
 * 새 버전을 배포하면 VERSION 을 올려 오래된 저장본을 정리하세요. */
const VERSION = 'hw-v4';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;

  if (req.mode === 'navigate') {
    // 페이지마다 따로 저장 (/ 힐링 월드, /slides/ 웹 슬라이드)
    const isSlides = url.pathname.includes('/slides');
    const key = isSlides ? './slides/index.html' : './index.html';
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          if (res.ok) caches.open(VERSION).then((c) => c.put(key, copy));
          return res;
        })
        .catch(() => caches.match(key)),
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => {
          if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    }),
  );
});
