# 🌲 공부의 숲 - Backend

공부의 숲 API 서버.

- 배포 URL: (배포 후 추가)
- 프론트 레포: [study-forest-frontend](../study-forest-frontend) (GitHub 주소로 교체)

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 런타임 | Node.js |
| 프레임워크 | Express 5 |
| ORM / DB | Prisma, PostgreSQL |
| 기타 | bcrypt (비밀번호 해시), cors, dotenv |
| 배포 | Render |

## 실행 방법

```bash
npm install
cp .env.example .env      # Windows PowerShell: copy .env.example .env
npm run dev               # http://localhost:3000
```

| 환경 변수 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 접속 주소 |
| `PORT` | 서버 포트 (기본 3000) |
| `CORS_ORIGIN` | 허용할 프론트 주소. 로컬은 `http://localhost:5173` |
| `WEATHER_API_KEY` | 공공데이터포털 기상청 단기예보 일반 인증키(Decoding). 랜딩 날씨 위젯용 |

## DB (Prisma)

Node.js 22.18 이상이 필요하다 (Prisma 7이 만드는 `.ts` 클라이언트를 Node가 바로 읽는다).

```bash
npm install          # postinstall에서 prisma generate가 자동 실행됨
npm run db:migrate   # prisma/migrations를 내 DB에 적용 (처음 한 번 + 스키마 바뀔 때마다)
npm run db:seed      # 더미 데이터 넣기 (기존 데이터는 모두 지워짐)
npx prisma studio    # DB 데이터 보기
```

- 로컬 PostgreSQL이 없으면 `npx prisma dev`로 임시 DB를 띄우고, 출력된 `DATABASE_URL`을 `.env`에 넣는다.
- 코드에서는 `import { prisma } from '../utils/prisma.js'` 하나만 쓴다.
- DB 테이블·컬럼은 snake_case(`studies.created_at`), 코드는 camelCase(`study.createdAt`)다. 매핑은 schema.prisma의 `@map`이 해준다. 습관 체크는 `habit_checks`에 날짜로 저장하고, 요일은 날짜에서 계산한다.
- 더미 데이터: 스터디 20개(최신 1개는 빈 화면 예시), 습관 20개(2개 숨김), 습관 체크 100개(최근 2주), 집중 기록 100개, 이모지 100개. 모든 데모 스터디 비밀번호는 `ForestDemo2026!`
- 스키마 변경: `schema.prisma` 수정 → `npx prisma migrate dev --name 변경내용` → 생성된 migrations 폴더까지 커밋. 이 PR은 한 번에 하나씩 머지한다.
- 배포(Render) Build Command: `npm install && npx prisma migrate deploy`

## API

전체 명세는 노션 Endpoint 명세서를 본다. 에러는 모두 `{ "message": "..." }` 형식으로 응답한다.

### 오늘의 습관

기본 경로는 `/studies/:studyId/habits`다. 오늘은 서버의 한국 날짜(KST) 기준이며 날짜 값은 `YYYY-MM-DD`로 응답한다.

| 메서드 | 기본 경로 뒤에 붙는 경로 | 요청 본문 | 정상 응답 |
| --- | --- | --- | --- |
| GET | `/` | 없음 | 200, `{ date, habits }` |
| POST | `/` | `{ "name": "영단어 30개" }` | 201, 추가한 습관 |
| PATCH | `/:habitId` | `{ "name": "영단어 50개" }` | 200, 수정한 습관 |
| DELETE | `/:habitId` | 없음 | 204, 오늘부터 숨김 |
| PUT | `/:habitId/check` | 없음 | 200, `{ habitId, date, checked: true }` |
| DELETE | `/:habitId/check` | 없음 | 200, `{ habitId, date, checked: false }` |

- 습관 응답 필드: `id`, `studyId`, `name`, `activeFrom`, `inactiveFrom`, `checked`.
- 목록은 오늘 활성화된 습관만 ID 오름차순으로 내려준다. `checked`는 오늘의 체크 여부다.
- 이름은 앞뒤 공백을 제거한 뒤 1~30자여야 한다. 잘못된 ID나 이름은 400으로 응답한다.
- 없는 스터디·습관, 다른 스터디의 습관은 404다. 숨긴 습관의 수정·체크·해제도 404다.
- 숨김은 `inactiveFrom`만 변경해 기존 체크 기록을 보존한다. 체크·해제와 숨김은 반복 요청할 수 있다.

로컬 DB가 실행된 상태에서 `npm run test:habit`으로 통합 테스트를 실행한다. 테스트는 전용 스터디를 생성하고 종료 시 해당 데이터만 삭제한다.

## 협업 규칙

- 브랜치: `main`(배포) ← `dev`(통합) ← `feat/기능명-api`, `fix/버그명`
- `main`, `dev`에 직접 push 금지. `dev`로 PR을 올리고 1명 이상 승인 후 머지한다.
- 커밋: `feat`, `fix`, `refactor`, `style`, `docs`, `chore` + 한 줄 설명
- 자세한 규칙은 노션 규칙 페이지를 본다.

## 팀원

| 이름 | 담당 |
| --- | --- |
| | |
