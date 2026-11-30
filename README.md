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

## Prisma (ERD 확정 후)

```bash
npx prisma init                     # prisma/schema.prisma 생성 (처음 한 번)
npx prisma migrate dev --name init  # 스키마를 DB에 반영
npx prisma studio                   # DB 데이터 보기
```

- `schema.prisma`를 고치는 PR은 한 번에 하나씩 머지한다.

## API

전체 명세는 노션 Endpoint 명세서를 본다. 에러는 모두 `{ "message": "..." }` 형식으로 응답한다.

## 협업 규칙

- 브랜치: `main`(배포) ← `dev`(통합) ← `feat/기능명-api`, `fix/버그명`
- `main`, `dev`에 직접 push 금지. `dev`로 PR을 올리고 1명 이상 승인 후 머지한다.
- 커밋: `feat`, `fix`, `refactor`, `style`, `docs`, `chore` + 한 줄 설명
- 자세한 규칙은 노션 규칙 페이지를 본다.

## 팀원

| 이름 | 담당 |
| --- | --- |
| | |
