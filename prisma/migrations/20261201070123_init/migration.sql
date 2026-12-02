-- CreateTable
CREATE TABLE "studies" (
    "id" SERIAL NOT NULL,
    "nickname" VARCHAR(20) NOT NULL,
    "name" VARCHAR(30) NOT NULL,
    "description" VARCHAR(500) NOT NULL,
    "background_key" VARCHAR(20) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "studies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habits" (
    "id" SERIAL NOT NULL,
    "study_id" INTEGER NOT NULL,
    "name" VARCHAR(30) NOT NULL,
    "active_from" DATE NOT NULL,
    "inactive_from" DATE,

    CONSTRAINT "habits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "habit_checks" (
    "habit_id" INTEGER NOT NULL,
    "checked_on" DATE NOT NULL,

    CONSTRAINT "habit_checks_pkey" PRIMARY KEY ("habit_id","checked_on")
);

-- CreateTable
CREATE TABLE "study_emojis" (
    "study_id" INTEGER NOT NULL,
    "emoji" VARCHAR(16) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "study_emojis_pkey" PRIMARY KEY ("study_id","emoji")
);

-- CreateTable
CREATE TABLE "focus_sessions" (
    "id" SERIAL NOT NULL,
    "study_id" INTEGER NOT NULL,
    "planned_seconds" INTEGER NOT NULL,
    "earned_points" INTEGER NOT NULL,
    "completed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "focus_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "studies_created_at_id_idx" ON "studies"("created_at" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "studies_points_idx" ON "studies"("points" DESC);

-- CreateIndex
CREATE INDEX "habits_study_id_idx" ON "habits"("study_id");

-- CreateIndex
CREATE INDEX "focus_sessions_study_id_completed_at_idx" ON "focus_sessions"("study_id", "completed_at");

-- AddForeignKey
ALTER TABLE "habits" ADD CONSTRAINT "habits_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "habit_checks" ADD CONSTRAINT "habit_checks_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "habits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_emojis" ADD CONSTRAINT "study_emojis_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CHECK 제약 (Prisma 스키마로는 표현할 수 없어 직접 추가)
ALTER TABLE "studies" ADD CONSTRAINT "studies_points_check" CHECK ("points" >= 0);
ALTER TABLE "habits" ADD CONSTRAINT "habits_inactive_from_check" CHECK ("inactive_from" IS NULL OR "inactive_from" >= "active_from");
ALTER TABLE "study_emojis" ADD CONSTRAINT "study_emojis_count_check" CHECK ("count" >= 0);
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_planned_seconds_check" CHECK ("planned_seconds" > 0);
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_earned_points_check" CHECK ("earned_points" >= 0);

-- 테이블·컬럼 설명
COMMENT ON TABLE "studies" IS '스터디';
COMMENT ON COLUMN "studies"."id" IS '스터디 ID';
COMMENT ON COLUMN "studies"."nickname" IS '만든 사람 닉네임';
COMMENT ON COLUMN "studies"."name" IS '스터디 이름';
COMMENT ON COLUMN "studies"."description" IS '스터디 소개';
COMMENT ON COLUMN "studies"."background_key" IS '배경 (green, yellow, blue, pink, image1~image4)';
COMMENT ON COLUMN "studies"."password_hash" IS '스터디 비밀번호 bcrypt 해시';
COMMENT ON COLUMN "studies"."points" IS '누적 포인트';
COMMENT ON COLUMN "studies"."created_at" IS '생성 시각';

COMMENT ON TABLE "habits" IS '습관';
COMMENT ON COLUMN "habits"."id" IS '습관 ID';
COMMENT ON COLUMN "habits"."study_id" IS '스터디 ID';
COMMENT ON COLUMN "habits"."name" IS '습관 이름';
COMMENT ON COLUMN "habits"."active_from" IS '추가한 날 (KST)';
COMMENT ON COLUMN "habits"."inactive_from" IS '숨긴 날 (KST), NULL이면 사용 중';

COMMENT ON TABLE "habit_checks" IS '습관 체크 기록';
COMMENT ON COLUMN "habit_checks"."habit_id" IS '습관 ID';
COMMENT ON COLUMN "habit_checks"."checked_on" IS '체크한 날 (KST), 요일은 이 날짜에서 계산';

COMMENT ON TABLE "study_emojis" IS '응원 이모지';
COMMENT ON COLUMN "study_emojis"."study_id" IS '스터디 ID';
COMMENT ON COLUMN "study_emojis"."emoji" IS '이모지';
COMMENT ON COLUMN "study_emojis"."count" IS '받은 횟수';

COMMENT ON TABLE "focus_sessions" IS '집중 완료 기록';
COMMENT ON COLUMN "focus_sessions"."id" IS '집중 기록 ID';
COMMENT ON COLUMN "focus_sessions"."study_id" IS '스터디 ID';
COMMENT ON COLUMN "focus_sessions"."planned_seconds" IS '설정한 집중 시간 (초)';
COMMENT ON COLUMN "focus_sessions"."earned_points" IS '획득 포인트';
COMMENT ON COLUMN "focus_sessions"."completed_at" IS '집중 완료 시각';
