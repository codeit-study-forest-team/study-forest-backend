-- CreateTable
CREATE TABLE "Study" (
    "id" SERIAL NOT NULL,
    "nickname" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "backgroundKey" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Study_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Habit" (
    "id" SERIAL NOT NULL,
    "studyId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "activeFrom" DATE NOT NULL,
    "inactiveFrom" DATE,

    CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HabitCheck" (
    "habitId" INTEGER NOT NULL,
    "checkedOn" DATE NOT NULL,

    CONSTRAINT "HabitCheck_pkey" PRIMARY KEY ("habitId","checkedOn")
);

-- CreateTable
CREATE TABLE "StudyEmoji" (
    "studyId" INTEGER NOT NULL,
    "emoji" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "StudyEmoji_pkey" PRIMARY KEY ("studyId","emoji")
);

-- CreateTable
CREATE TABLE "FocusSession" (
    "id" SERIAL NOT NULL,
    "studyId" INTEGER NOT NULL,
    "plannedSeconds" INTEGER NOT NULL,
    "earnedPoints" INTEGER NOT NULL,
    "completedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FocusSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Study_createdAt_id_idx" ON "Study"("createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Study_points_idx" ON "Study"("points" DESC);

-- CreateIndex
CREATE INDEX "Habit_studyId_idx" ON "Habit"("studyId");

-- CreateIndex
CREATE INDEX "FocusSession_studyId_completedAt_idx" ON "FocusSession"("studyId", "completedAt");

-- AddForeignKey
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitCheck" ADD CONSTRAINT "HabitCheck_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudyEmoji" ADD CONSTRAINT "StudyEmoji_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FocusSession" ADD CONSTRAINT "FocusSession_studyId_fkey" FOREIGN KEY ("studyId") REFERENCES "Study"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CHECK 제약 (Prisma 스키마로는 표현할 수 없어 직접 추가)
ALTER TABLE "Study" ADD CONSTRAINT "Study_points_check" CHECK ("points" >= 0);
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_inactiveFrom_check" CHECK ("inactiveFrom" IS NULL OR "inactiveFrom" >= "activeFrom");
ALTER TABLE "StudyEmoji" ADD CONSTRAINT "StudyEmoji_count_check" CHECK ("count" >= 0);
ALTER TABLE "FocusSession" ADD CONSTRAINT "FocusSession_plannedSeconds_check" CHECK ("plannedSeconds" > 0);
ALTER TABLE "FocusSession" ADD CONSTRAINT "FocusSession_earnedPoints_check" CHECK ("earnedPoints" >= 0);
