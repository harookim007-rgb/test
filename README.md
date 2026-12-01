# Ark Desk

Ark Academy 팀이 같이 쓰는 작업 공간입니다. 첫 화면은 전체 업무입니다. 회사 목표 아래에 사람별 KPI가 있고, 그 일을 움직이는 업무가 연결되어 진행률이 올라갑니다.

화면은 다섯입니다. 홈, 목표, 업무, 멤버, 설정. 문서·트리아지·캘린더·에이전트는 업무 화면에서 이어집니다.

환경 변수가 하나도 없어도 `next build`와 배포가 됩니다. 키가 없는 연동은 연결 안 됨으로 두고, 캘린더와 메일은 예시로만 보여 줍니다.

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 [http://localhost:3000](http://localhost:3000) 을 엽니다.

```bash
npm test
npm run build
```

## 환경 변수

`.env.example`을 `.env.local`로 복사합니다. 비밀은 코드에 넣지 않습니다. 전부 선택입니다.

| 변수 | 쓰임 |
| --- | --- |
| `TEAM_PASSCODE` | 팀 입장. 비우면 열려 있습니다. |
| `DATABASE_URL` | Postgres. 없으면 로컬 SQLite, Vercel은 브라우저 저장. |
| `ARK_API_KEY` | `/api/v1` 인증. 없으면 API는 503. |
| `WEBHOOK_URL` | 업무·체크인을 JSON으로 받을 주소. |
| `NOTION_TOKEN` | Notion 통합 토큰. |
| `NOTION_PARENT_PAGE_ID` | DB를 만들 페이지. |
| `NOTION_ISSUES_DATABASE_ID` | 이슈 DB. |
| `NOTION_DOCS_PARENT_PAGE_ID` | 문서 페이지. |
| `NOTION_KPIS_DATABASE_ID` | KPI 정의 DB. 목표, 실적, 단위, 상태. |
| `NOTION_KPI_READINGS_DATABASE_ID` | 월별 실적 DB. |
| `GOOGLE_ACCESS_TOKEN` | Calendar·Gmail. |
| `GOOGLE_REFRESH_TOKEN` `GOOGLE_CLIENT_ID` `GOOGLE_CLIENT_SECRET` | 액세스 토큰 대신 갱신. |
| `GOOGLE_CALENDAR_ID` | 기본 `primary`. |
| `GMAIL_LABEL` | 안 읽은 메일 라벨. 기본 `ARK`. |
| `GOOGLE_CHAT_WEBHOOK_URL` | 체크인 알림을 Chat에 게시. |
| `GOOGLE_CHAT_INBOUND_TOKEN` | Chat → `POST /api/integrations/google-chat`. |
| `SLACK_WEBHOOK_URL` | 같은 알림을 Slack에. |
| `SLACK_BOT_TOKEN` | 연결 상태 표시. |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway. 도우미. |
| `OPENAI_API_KEY` `OPENAI_BASE_URL` | Gateway 대신 OpenAI 호환. |
| `AI_MODEL` | 모델 id. |

## API

데이터베이스가 있을 때 `Authorization: Bearer $ARK_API_KEY` 로 호출합니다.

- `GET/POST /api/v1/kpis`
- `GET/PATCH /api/v1/kpis/:id` 추세 포함
- `GET/POST /api/v1/tasks`
- `PATCH /api/v1/tasks/:id`
- `GET /api/v1/members`
- `GET/POST /api/v1/checkins`

체크인과 업무 변경은 `WEBHOOK_URL`, Google Chat, Slack 웹훅으로도 나갑니다.

도우미는 `POST /api/assistant` 입니다. 키가 없으면 버튼이 숨습니다. 팀 현황, 체크인 초안, 업무 생성·상태 변경을 같은 데이터로 합니다.

## 참고

KPI를 정의와 기간별 실적으로 나누고 Notion 데이터베이스에 두는 구성은 [notion-kpi-tracker](https://github.com/sasrath/notion-kpi-tracker) (MIT, Copyright 2026 Sasanka Sekhar Rath)를 참고했습니다. 그 저장소의 코드를 복사하지는 않았습니다.

## 데이터는 어디에 남나

1. `DATABASE_URL`이 있으면 Postgres에 워크스페이스 전체를 저장합니다. Vercel에서도 이 경로를 씁니다.
2. 연결 문자열이 없고 Vercel이 아니면 프로젝트의 `data/ark.sqlite`에 저장합니다. Node 내장 SQLite입니다.
3. Vercel인데 데이터베이스가 없으면 각 브라우저의 localStorage에 저장합니다. 데모는 이 상태로도 열리고, 새로고침 뒤에도 그 브라우저에서는 남습니다. 팀 전체가 같은 데이터를 보려면 Postgres를 붙이세요.

저장이 겹치면 먼저 저장된 쪽을 다시 불러오고, 화면에 한 줄로 알립니다.

## 패스코드

`TEAM_PASSCODE`가 있으면 나머지 페이지와 API는 쿠키가 있어야 열립니다. 쿠키에는 패스코드 자체가 아니라 HMAC만 담깁니다. 설정 화면에도 값은 나오지 않습니다.

로컬에서 막아 보려면 `.env.local`에 패스코드를 넣고 개발 서버를 다시 시작합니다.

## Notion

통합이 없어도 앱은 그대로 동작합니다. 설정 화면에 이유가 나오고, 버튼은 토큰이 없으면 실패 이유를 보여 줍니다.

1. [Notion 통합](https://www.notion.so/my-integrations)에서 내부 통합을 만들고 시크릿을 `NOTION_TOKEN`에 넣습니다.
2. 워크스페이스에 빈 페이지를 하나 만들고, 페이지의 `⋯` → 연결에서 그 통합을 초대합니다. 페이지를 공유하지 않으면 API가 페이지를 보지 못합니다.
3. 페이지 URL의 32자리 ID를 `NOTION_PARENT_PAGE_ID`에 넣습니다. 문서를 다른 페이지에 두려면 `NOTION_DOCS_PARENT_PAGE_ID`도 넣습니다.
4. 스키마를 만듭니다. 둘 중 하나입니다.
   - 앱 설정에서 **스키마 만들기**
   - 또는 `NOTION_TOKEN`과 `NOTION_PARENT_PAGE_ID`를 둔 뒤 `npm run notion:schema`
5. 출력된 데이터베이스 ID를 `NOTION_ISSUES_DATABASE_ID`에 넣거나, 설정 화면의 칸에 저장합니다. 화면에서 만든 경우에는 워크스페이스에 ID가 저장되어 환경 변수가 없어도 이어서 동기화할 수 있습니다. 환경 변수가 있으면 그 값이 우선입니다.
6. **이슈 동기화**는 양방향입니다. Notion이 더 최근에 고친 속성은 앱으로 가져오고, 앱이 더 최근이면 Notion으로 보냅니다. ID가 없는 Notion 행은 새 이슈가 됩니다. 중간에 끊기면 같은 버튼을 다시 누르면 이어서 합니다.
7. **문서 내보내기**는 위키 페이지를 Notion 하위 페이지로 만들고, **문서 가져오기**는 그 페이지의 하위 페이지를 문서로 들입니다.

데이터베이스 속성은 Title, ID, Status, Team, Assignee, Priority, Due, Labels, Project, Cycle, Agent, Summary, Link 입니다. Status는 Backlog, Todo, In Progress, In Review, Done, Canceled 입니다.

## Vercel

이 환경에서는 Vercel 계정으로 배포하지 못했습니다. 저장소는 GitHub에 있고, 프레임워크는 Next.js라 추가 설정 없이 올라갑니다.

1. [vercel.com/new](https://vercel.com/new) 를 엽니다.
2. **Import Git Repository**에서 이 GitHub 저장소를 고릅니다. 목록에 없으면 GitHub 권한을 허용한 뒤 다시 찾습니다.
3. Framework Preset이 **Next.js**인지 확인합니다. Build Command는 `next build`, Output은 기본값 그대로 둡니다.
4. Environment Variables를 펼치고 위에서 쓰는 변수를 Production에 넣습니다. 공개 주소라면 `TEAM_PASSCODE`를 반드시 넣습니다.
5. 팀을 같은 데이터로 묶으려면 [Neon](https://neon.tech)에서 프로젝트를 만들고 Postgres 연결 문자열을 `DATABASE_URL`에 넣습니다. `sslmode=require`가 있어도 됩니다. 이 값이 없으면 배포된 사이트는 브라우저 저장으로 동작합니다.
6. **Deploy**를 누릅니다. 끝난 뒤 나온 `*.vercel.app` 주소가 서비스 주소입니다.
7. Notion을 쓸 거면 배포 후 환경 변수를 저장하고 **Redeploy** 합니다. 토큰은 Vercel의 환경 변수에만 둡니다.

## 개인정보

저장소와 사이트가 공개라는 전제로 시드를 만들었습니다.

- 전화번호, 이메일, 계좌, 금액, 비밀번호, 토큰은 넣지 않았습니다.
- 학생·학부모 이름은 `이O재`처럼 가렸습니다.
- 스태프는 이름만 둡니다.
- 운영 숫자와 계좌가 필요한 일은 “내부 시트에서 확인”이라고만 적습니다.

위키의 운영 가이드에도 같은 규칙이 있습니다. 내보내기 파일과 Notion에도 이 내용이 그대로 갑니다. 비밀을 이슈 설명에 붙여 넣지 마세요.

## 되는 것

- 이슈 만들기, 수정, 삭제, 상태 이동, 담당·라벨·우선순위·마감·추정
- Board, List, Timeline, Table. Table에서 사용자 속성(텍스트, 숫자, 선택, 날짜, 체크)
- 필터, 저장된 보기, 드래그로 상태 변경
- `⌘/Ctrl+K` 명령 팔레트, `C`로 만들기, 목록에서 `J` `K` `Enter`
- 트리아지, 내 업무, 프로젝트, 사이클, 캘린더, 워크로드
- 댓글, 활동, `@이름` 호출, 체크리스트, 하위 이슈
- 에이전트 맡기, 질문과 보기, 답변, 반납, 24시간 방치
- 중첩 문서, 서식 있는 편집기, 템플릿, 이슈와 문서 연결
- 홈의 진행 막대와 상태 분포
- 라이트·다크, 좁은 화면
- Postgres / SQLite / 브라우저 저장
- 패스코드
- Notion 스키마 생성, 이슈 양방향 동기화, 문서 내보내기·가져오기 (토큰이 있을 때)

## 일부러 두지 않은 것

- Linear API로 실시간 양방향 동기화. 이슈의 Linear 링크는 참고용입니다.
- 사람마다 다른 로그인. 팀 패스코드 하나와, 화면에서 고르는 “지금 기록하는 사람”입니다.
- 이메일 알림, 실시간 커서.
- Notion 토큰을 화면에 입력하는 칸. 공개 사이트에 토큰이 남지 않게 환경 변수만 받습니다.
