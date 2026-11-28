# ☁ 힐링 월드 (Healing World)

🌐 **https://asmr-healingworld.com/**

귀여운 3D 미니어처 캐릭터들이 사는 디오라마 공간을 둘러보며 ASMR 사운드를 믹싱해 듣는 힐링 웹 앱 (MVP).

- **React 18 + TypeScript + Vite**
- **Three.js + React Three Fiber + drei**: 모든 캐릭터와 오브젝트는 코드로 만든 3D 형태 (외부 모델 파일 없음)
- **Web Audio API**: 여러 루프 동시 재생, 개별 볼륨, 페이드 인/아웃, 전체 음소거

## 기능 (v2)

로그인 없이 동작하며, 개인 데이터는 이 브라우저(localStorage)에만 저장됩니다. 서버 비용 0원.

| 분류 | 기능 |
|---|---|
| 쉬는 시간 | ⏰ 수면 타이머(마지막 1분 페이드아웃) · 🍅 집중 타이머(25/5, 50/10) · 🌬️ 호흡 가이드(편안한/4-7-8/상자) · 🌙 수면 모드 · 🧭 월드 여행 모드 |
| 나만의 공간 | ♥ 즐겨찾기 · 최근 월드 · 💾 믹스 프리셋 · 🔗 믹스 공유 링크(`#/world/<id>/mix/<코드>`) · 🧸 내 캐릭터 꾸미기(월드에 함께 등장) · 📅 힐링 기록/연속 방문/월드 스탬프 · 💌 오늘의 한마디 · 🙂 기분 체크인 → 추천 월드 |
| 재미 | 📸 장면 사진 카드(1080×1920) · 🔍 월드마다 숨은 친구 · 🍂 계절 효과(낙엽/눈/벚꽃) · 🌅 시간대별 하늘(메인·월드맵) |
| 앱처럼 | 📱 홈 화면 설치(PWA) + 오프라인 · 잠금화면 재생 컨트롤(Media Session) · 소리만 듣기(저사양 모드) · 익명 방문자 통계 자리(`src/config.ts`) |

화면 주소: `#/` 메인 · `#/map` 월드맵 · `#/world/<id>` 월드 · `#/me` 마이 힐링 (`/avatar`, `/settings`)

## 실행 방법

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/ 에 프로덕션 빌드
npm run preview    # 빌드 결과 미리보기
```

## GitHub Pages 로 무료 배포

1. GitHub 에 **Public** 저장소를 만들고 이 코드를 `main` 브랜치에 push 합니다.
2. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 바꿉니다.
3. 1~2분 뒤 `https://<아이디>.github.io/<저장소이름>/` 에서 열립니다.
   저장소 이름을 `<아이디>.github.io` 로 지으면 `https://<아이디>.github.io/` 로 바로 열립니다 (이 저장소가 그 방식).
   이후에는 `main` 에 push 할 때마다 `.github/workflows/deploy.yml` 이 자동으로 다시 배포합니다.

## 화면 구성

| 화면 | 경로 | 내용 |
|---|---|---|
| 메인 | `#/` | 떠 있는 섬 위의 대표 캐릭터, 로고, 소개 문구, “힐링하러 가기” |
| 월드맵 | `#/map` | 6개 월드를 미니어처 섬으로 한눈에 보기 (데스크톱 3×2 격자). 마우스를 올리면 섬이 떠오르고, 클릭하면 이동. 모바일에서는 스와이프 캐러셀 |
| 월드 상세 | `#/world/:id` | 큰 3D 공간, 캐릭터 애니메이션, 사운드 믹서, 이전/다음 월드 이동 |

## 사운드

`src/data/worlds.ts` 에 사운드마다 `src`(실제 파일 경로)와 `synth`(대체 사운드 종류)가 정의돼 있습니다.

1. `public/sounds/<월드>/<사운드>.mp3` 를 먼저 불러오고
2. 파일이 없거나 디코딩에 실패하면 `src/audio/synth.ts` 가 만든 **절차적 ASMR 사운드**로 자동 대체합니다.

그래서 실제 녹음 파일을 폴더에 넣기만 하면 코드 수정 없이 교체됩니다. 필요한 파일 목록은 `public/sounds/README.md` 를 참고하세요.

## 인터랙션

- 캐릭터를 탭하면 콩 뛰면서 이모지가 떠오름
- 모닥불을 탭하면 장작이 들어가며 불꽃이 커지고 불티가 튐
- 물고기를 탭하면 휙 달아나고, 해파리는 딸랑
- 서점의 책을 탭하면 책이 쏙 빠졌다가 들어가고, 고양이는 꼬리를 흔듦
- 구름 섬의 윈드차임은 크게 흔들리며 딸랑, 새는 짹짹, 하늘을 지나는 구름 버스는 빵
- 이끼 정원의 요정·토끼·딱따구리·대나무 풍경이 반응
- 기차역의 기차는 36초마다 도착 → 문 열림 → 출발을 반복하고, 탭하면 기적 소리. 역 시계의 초침은 실제 시간으로 똑딱
- 드래그로 공간 회전, 휠/핀치로 확대

## 파일 구조

```
healing-world/
├─ index.html
├─ public/sounds/              # 실제 음원을 넣는 곳 (없으면 자동 대체)
└─ src/
   ├─ main.tsx / App.tsx       # 진입점, 해시 라우팅 + 화면 전환 커튼
   ├─ types.ts                 # WorldDef, SoundDef 등 공용 타입
   ├─ data/worlds.ts           # ★ 월드/사운드 데이터 (문구, 테마 색, 카메라, 사운드 목록)
   ├─ audio/
   │  ├─ AudioEngine.ts        # 멀티 루프 믹서 (파일 → 절차적 사운드 대체, 페이드, 음소거, 효과음)
   │  └─ synth.ts              # 32종 ASMR 루프 + 효과음 절차적 생성기
   ├─ hooks/
   │  ├─ useSoundStore.tsx     # 재생/음소거/월드별 믹스 상태 (localStorage 저장) → 엔진 동기화
   │  ├─ useHashRoute.ts       # 의존성 없는 해시 라우터
   │  └─ useMediaQuery.ts
   ├─ three/
   │  ├─ Character.tsx         # 이등신 캐릭터 (헤어스타일·의상·포즈·소품·스노클, 탭 반응)
   │  ├─ common.tsx            # 섬 바닥, 구름, 카메라 인트로, 재질, 이모지 팝 등
   │  ├─ creatures.tsx         # 새, 요정, 토끼
   │  └─ props.tsx             # 나무, 덤불, 바위, 버섯, 꽃, 떠다니는 빛
   ├─ worlds/
   │  ├─ registry.ts           # ★ 월드 id → 3D 씬 매핑
   │  ├─ CampfireWorld.tsx     # WORLD 01 별빛 아래 모닥불
   │  ├─ OceanWorld.tsx        # WORLD 02 파란빛이 머무는 바닷속
   │  ├─ BookstoreWorld.tsx    # WORLD 03 오후 네 시의 작은 서점
   │  ├─ CloudWorld.tsx        # WORLD 04 구름 위 낮잠 정거장
   │  ├─ MossWorld.tsx         # WORLD 05 비밀의 이끼 정원
   │  └─ StationWorld.tsx      # WORLD 06 달빛 기차역
   ├─ scenes/
   │  ├─ HomeScene.tsx         # 메인 화면 3D
   │  └─ MapScene.tsx          # 월드맵 3D (미니어처 섬 3개)
   ├─ screens/                 # HomeScreen / WorldMapScreen / WorldDetailScreen
   ├─ components/              # SoundMixer, MuteButton, Icons
   └─ styles/global.css
```

## 새 월드 추가하기

1. `src/worlds/MyWorld.tsx` 에 `MyDiorama`(공간)와 `MyEnvironment`(배경·조명)를 만듭니다.
2. `src/worlds/registry.ts` 에 `{ mine: { Diorama, Environment, mapScale } }` 를 등록합니다.
3. `src/data/worlds.ts` 의 `WORLDS` 에 제목, 테마 색, 카메라, 사운드 목록을 추가합니다.
4. 음원은 `public/sounds/mine/` 에 넣습니다. 없으면 기존 `synth` 종류 중 하나를 지정하면 됩니다.

월드맵, 이전/다음 이동, 믹서는 데이터를 읽어 자동으로 늘어납니다.

---

# 🖥 웹 슬라이드 (무료 프레젠테이션 편집기)

🌐 **https://asmr-healingworld.com/slides/** — 설치·로그인 없이 브라우저에서 쓰는 PowerPoint 스타일 편집기 (`slides/` 폴더, 힐링 월드와 별개 페이지)

| 분류 | 기능 |
|---|---|
| 파일 | 새로 만들기(테마 10종) · **.pptx 열기/저장** · .wslides(모든 기능 보존) · PDF(인쇄) · PNG/JPG · 개요 txt · 최근 문서 · 이 브라우저에 자동 저장 · 파일 끌어다 놓기 |
| 홈 | 붙여넣기/잘라내기/복사/서식 복사 · 새 슬라이드·레이아웃 10종 · 글꼴/크기/굵게/기울임/밑줄/취소선/위·아래 첨자/문자 간격/대소문자/형광펜/글꼴 색 · 글머리 기호·번호(가나다 포함)·수준·줄 간격·맞춤·단·텍스트 방향 · 도형·정렬·빠른 스타일·채우기·윤곽선·효과 · 찾기/바꾸기/선택 |
| 삽입 | 표 · 그림(파일/URL/붙여넣기) · 도형 100여 종 · 아이콘 · 차트 10종(데이터 편집, 엑셀 붙여넣기) · 링크(웹/슬라이드) · 텍스트 상자(가로/세로) · 머리글/바닥글 · WordArt · 날짜 · 슬라이드 번호 · 기호 · 동영상(파일/YouTube) · 오디오 |
| 디자인 | 테마 · 색 변형 · 테마 글꼴 · 슬라이드 크기(16:9, 4:3, 사용자 지정) · 배경 서식(단색/그라데이션/그림) |
| 전환 / 애니메이션 | 전환 20종(모핑 포함) · 나타내기/강조/끝내기/이동 경로 40여 종 · 효과 옵션 · 시작(클릭/함께/다음)·재생 시간·지연·반복 · 애니메이션 창 · 미리 보기 |
| 슬라이드 쇼 | 처음부터/현재부터/발표자 보기(다음 슬라이드·노트·타이머·청중 창) · 펜/형광펜/지우개/레이저 · 검은/흰 화면 · 모든 슬라이드 보기 · 확대 · 예행 연습 · 반복 실행 · 숨긴 슬라이드 |
| 보기 | 기본 · 개요 · 여러 슬라이드(끌어서 순서 바꾸기) · 슬라이드 노트 · 읽기용 보기 · 눈금자/눈금선/안내선/스마트 가이드 · 확대/축소 |
| 상황별 탭 | 도형 서식 · 그림 서식(밝기/대비/색/자르기/스타일) · 테이블 디자인/레이아웃(행·열 삽입/삭제, 병합/분할) · 차트 디자인 · 오른쪽 서식 창 · 선택 창 |

- **단축키는 PowerPoint 와 동일** (F1 로 목록 보기): Ctrl+N/O/S/P, F12, Ctrl+Z/Y, Ctrl+C/X/V/D, Ctrl+M, Ctrl+G/Shift+G, Ctrl+B/I/U, Ctrl+E/L/R/J, Ctrl+Shift+>/<, Ctrl+]/[, Ctrl+Shift+C/V, Ctrl+K, Ctrl+F/H, F2, Tab/Shift+Tab, 방향키·Shift·Alt+방향키, F5/Shift+F5/Alt+F5, 쇼 안에서 N/P/B/W/G/E/숫자+Enter/Ctrl+P/Ctrl+L … , Alt+H/N/G/K/A/S/W 탭 이동
- **내 PC 글꼴 자동 연동**: 크롬·엣지는 Local Font Access API 로 설치된 글꼴 전체를 읽어 와요(처음 한 번 권한 허용 → 이후 자동). 파이어폭스·사파리는 흔한 글꼴 300여 개를 검사해 설치된 것만 보여 줘요. 글꼴 파일(.ttf/.otf/.woff)을 올리면 브라우저에 보관돼 계속 쓸 수 있어요. 기본 글꼴(맑은 고딕 등)과 웹 글꼴(본고딕·나눔·Pretendard 등)도 제공.
- 제외: 3D 도형/3D 모델, AI 기능(디자이너·Copilot 등)
- 알아둘 점: .pptx 로 저장하면 이 앱의 애니메이션은 빠지고(전환은 저장), 테마 장식 모양도 빠져요. 모든 것을 보관하려면 .wslides 로도 저장하세요.

```
slides/
├─ index.html
└─ src/
   ├─ model/      # 문서 모델(types), 테마·레이아웃(defaults), 도형 경로(shapes), 상태·실행 취소(store), 동작(actions), 글꼴(fonts)
   ├─ render/     # 슬라이드 그리기 (도형 SVG, 텍스트, 표, 차트)
   ├─ editor/     # 캔버스(선택·이동·크기·회전·그리기·텍스트 편집), 글자 서식 명령, 단축키
   ├─ ribbon/     # 리본 탭, 글꼴 선택, 색 선택
   ├─ panels/     # 슬라이드 패널, 서식/애니메이션/선택 창, 보기, 상태 표시줄
   ├─ dialogs/    # 파일(백스테이지), 저장, 인쇄, 찾기/바꾸기, 링크, 차트 데이터, 단축키
   ├─ show/       # 슬라이드 쇼·발표자 보기·전환/애니메이션 실행기·인쇄
   └─ io/         # .pptx 가져오기/내보내기, 파일·자동 저장, 그림 내보내기
```

개발 중에는 `npm run dev` 후 http://localhost:5173/slides/ 에서 열 수 있어요.
