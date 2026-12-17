# 🧭 Knowledge Atlas — 나만의 지식 지도

PC에서 개념을 정리·연결하고, PC와 모바일 웹 어디서나 읽을 수 있는 개인용 지식 그래프 웹 앱입니다.  
기존 `memo-app`의 **Supabase 프로젝트(Auth & PostgreSQL)**를 공유하며, 전용 테이블(`knowledge_nodes`, `knowledge_edges`)로 데이터를 분리합니다.

---

## ✨ 주요 기능 (MVP)

- **공유 계정 인증**: `비밀메모장(memo-app)`에서 사용하는 Supabase 이메일 계정 그대로 로그인
- **지식 노트 & 양방향 링크 (`[[개념명]]`)**: 본문에 `[[다른 개념]]`을 적으면 클릭 가능한 링크와 역참조(Backlinks) 자동 연결
- **시각적 지식 그래프 (`@xyflow/react`)**:
  - 분야(물리학·철학·경제·컴퓨터·신경과학·직접 입력)별 색상 노드
  - 노드 드래그 위치 저장 (`pos_x`, `pos_y`)
  - 노드 간 드래그로 관계선(`knowledge_edges`) 연결 및 라벨 지정
  - `[[위키링크]]` 자동 점선 표시
- **PC / 모바일 반응형 UI**: PC에서는 2단(목록 + 노트/그래프) 작업, 모바일에서는 하단 탭(목록/노트/그래프)으로 편리한 열람

---

## 🗄️ Supabase 테이블 생성 (최초 1회)

기존 Supabase 대시보드 **[SQL Editor] > [New Query]**에서 아래 SQL을 실행하세요:

```sql
create table if not exists public.knowledge_nodes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  content text default '',
  domain text default '기타',
  pos_x double precision default 0,
  pos_y double precision default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.knowledge_edges (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  source_id uuid references public.knowledge_nodes(id) on delete cascade not null,
  target_id uuid references public.knowledge_nodes(id) on delete cascade not null,
  label text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.knowledge_nodes enable row level security;
alter table public.knowledge_edges enable row level security;

drop policy if exists "Users can only access their own knowledge nodes" on public.knowledge_nodes;
create policy "Users can only access their own knowledge nodes"
on public.knowledge_nodes for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can only access their own knowledge edges" on public.knowledge_edges;
create policy "Users can only access their own knowledge edges"
on public.knowledge_edges for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

---

## 🚀 로컬 실행 방법

`.env.local`에 기존 Supabase URL/Key가 설정되어 있으므로 바로 실행할 수 있습니다:

```bash
cd D:\Develop\app_devlop\knowledge-atlas
npm run dev
```

브라우저에서 `http://localhost:3000` 접속 후 기존 메모장 계정으로 로그인하면 됩니다.

_(추후 GitHub + Vercel 배포 시에는 Vercel 프로젝트 환경변수에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`를 등록하세요.)_

전체적으로 방향성은 좋지만, 질문자님 말씀대로 웹과 데스크톱을 명확히 분리해야 하는 부분과, 기획안
특유의 "과대설계·기술적 모순"을 걸러내고 보셔야 합니다.

핵심부터 솔직하게 짚어드릴게요.  
 ──────

1. 아래 6개, 전부 데스크톱 앱이 좋을까요? ➔ 아닙니다!  


"내 PC의 대용량 파일/폴더를 직접 건드려야 하느냐 vs 어디서나 접속해 기록·조회해야 하느냐"로 나누면
딱 절반으로 갈립니다.

프로젝트 │ 추천 플랫폼 │ 솔직한 이유
─────────────────────────┼───────────────────┼────────────────────────────────────────────────────
③ Offline Media Toolkit │ 🖥 데스크톱 최우선 │ 수백 장 이미지 변환, 대용량 영상 FFmpeg 압축, PDF
│ ⭐ │ 병합/분할은 브라우저 메모리 한계 때문에 데스크톱이
│ │ 압도적으로 빠르고 편함.
④ Photo & Video Studio │ 🖥 데스크톱 (③에 │ 로컬 파일·FFmpeg 기반이라면 별도 앱보다 ③ Media
│ 통합 권장) │ Toolkit 안의 편집 탭으로 점진 확장하는 게 현실적.
① Personal File Manager │ 🖥 데스크톱 전용 │ 브라우저는 보안상 PC 전체 폴더를 스캔/이름 변경 못
│ │ 함. (단, 윈도우 탐색기·Everything·WizTree가 워낙
│ │ 강력해, 나만의 특수 목적 없으면 금방 안 쓰게 됨)
⑤ Knowledge Atlas │ 🌐 웹(+모바일) │ 공부한 지식은 출퇴근길 폰·회사 PC에서도 보고 싶음.
│ 유리 (로컬 파일 │ Obsidian처럼 내 PC .md/PDF 파일을 직접 관리할 거면
│ 중심이면 🖥) │ 데스크톱, DB에 저장하고 어디서나 볼 거면 웹(PWA)이
│ │ 훨씬 실용적.
② Investment Dashboard │ 🌐 웹(+모바일) │ 로컬 파일 접근이 필요 없고, 외출 중 폰으로도
│ 압승 │ 자산·배당·시세를 열어보는 게 훨씬 편함.
⑥ Travel Archive │ 🌐 웹 + 📱 모바일 │ 여행 중 폰으로 바로 사진·경비·메모를 올리고
│ 압승 │ 공유해야 하므로 데스크톱 전용은 오히려 불편함.
──────  
 2. 공유해주신 글에서 주의해야 할 함정 3가지

① 기술 스택 모순 (Tauri 2.0 + Sharp)

• 글에 Tauri 2.0(Rust) 을 쓰면서 이미지 라이브러리에 Sharp를 적었는데, Sharp는 Node.js 전용  
 네이티브 라이브러리라 Rust 기반 Tauri 백엔드에서는 바로 돌아가지 않습니다.  
 • 실제로 구현하려면 선택지가 둘로 나뉩니다:  
 • Tauri 2.0: Rust(image 크레이트) 또는 FFmpeg 바이너리(Sidecar) 실행, PDF는 JS(pdf-lib / PDF.
js)로 처리  
 • Electron: 익숙한 Node.js 환경 그대로 Sharp, fluent-ffmpeg, fs를 100% 바로 가져다 쓸 수 있어
개발 속도가 훨씬 빠름

② 심각한 "스펙 인플레이션" (완성 못 하고 지칠 위험)

• Personal Desktop Hub로 6개 앱을 연결하고, Knowledge Atlas 하나에 Canvas + Graph + Outline +  
 Timeline + Rich Editor(수식/코드/표) + Backlink + AI Assistant를 다 넣는 것은 상용 앱(Notion +  
 Obsidian) 2~3개를 혼자 만드는 수준입니다.  
 • 처음부터 "통합 허브" 구조를 의식하기보다 작은 단일 유틸리티 하나를 1~2주 안에 끝까지 완성해서  
 내가 실제로 매일 쓰는 것이 훨씬 중요합니다.

③ File Manager의 실사용성 함정

• 2순위로 File Manager를 추천했지만, 막상 만들면 윈도우 기본 탐색기를 대체하기 어렵습니다. 차라리
③ Media Toolkit 안에 "폴더 드래그해서 일괄 리네이밍 / 중복 이미지 찾기" 정도를 기능으로 녹이는  
 편이 실사용률이 훨씬 높습니다.  
 ──────  
 3. 질문자님께 가장 추천하는 깔끔한 이원화 전략

1. 🖥 첫 데스크톱 앱은 무조건 Offline Document & Media Toolkit으로 시작  
   • 기능: PDF 병합·분할·회전 / 이미지 일괄 변환·압축(WebP 등) / FFmpeg 영상 압축·오디오 추출  
   • 확장 팁: 여기에 질문자님의 Three.js / R3F 경력을 살려 3D(.glb/.gltf) 모델 미리보기 & 용량  
   압축 탭 하나를 추가하면, 남들이 못 만드는 본인만의 시그니처 데스크톱 툴이 됩니다!
2. 🌐 나머지(지식 노트, 투자, 여행, 이력 관리)는 웹(Next.js + Supabase)  
   • 이미 Supabase 세팅까지 해보셨으니, 어디서든 폰/PC로 열어볼 수 있는 데이터 앱은 웹(또는 지금
   만든 React Native 앱 확장)으로 두는 것이 맞습니다.

이 기준대로라면 "로컬 파일·고성능 연산 = 데스크톱(Media Toolkit)", "어디서나 보는 개인 데이터 =  
 웹/모바일(Supabase)"로 역할이 딱 떨어져서 중복 개발 없이 깔끔하게 쌓아갈 수 있습니다!
