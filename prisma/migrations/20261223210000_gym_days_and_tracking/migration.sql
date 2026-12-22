-- AlterTable
ALTER TABLE "challenge" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'check-in';

-- AlterTable
ALTER TABLE "gym_plan" ADD COLUMN     "days" INTEGER[] DEFAULT ARRAY[0, 2, 4]::INTEGER[],
ADD COLUMN     "daysFrom" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "gym_profile" ADD COLUMN     "goal" TEXT NOT NULL DEFAULT 'fit',
ADD COLUMN     "habitId" TEXT,
ADD COLUMN     "shareWorkouts" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "units" TEXT NOT NULL DEFAULT 'kg';

-- AlterTable
ALTER TABLE "gym_workout" RENAME COLUMN "day" TO "number";
ALTER TABLE "gym_workout" ADD COLUMN     "finishedPlan" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "habit" ADD COLUMN     "pastDays" JSONB;

-- AlterTable
ALTER TABLE "reminder_settings" ADD COLUMN     "workouts" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "gym_result" (
    "workoutId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "exercise" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "sets" INTEGER[],
    "weight" DOUBLE PRECISION,

    CONSTRAINT "gym_result_pkey" PRIMARY KEY ("workoutId","exercise")
);

-- CreateTable
CREATE TABLE "gym_week" (
    "userId" TEXT NOT NULL,
    "week" DATE NOT NULL,
    "planned" INTEGER NOT NULL,

    CONSTRAINT "gym_week_pkey" PRIMARY KEY ("userId","week")
);

-- CreateTable
CREATE TABLE "body_weight" (
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "body_weight_pkey" PRIMARY KEY ("userId","date")
);

-- CreateIndex
CREATE INDEX "gym_result_userId_exercise_idx" ON "gym_result"("userId", "exercise");

-- CreateIndex
CREATE UNIQUE INDEX "gym_profile_habitId_key" ON "gym_profile"("habitId");

-- AddForeignKey
ALTER TABLE "gym_profile" ADD CONSTRAINT "gym_profile_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "habit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_result" ADD CONSTRAINT "gym_result_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "gym_workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_result" ADD CONSTRAINT "gym_result_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_week" ADD CONSTRAINT "gym_week_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "body_weight" ADD CONSTRAINT "body_weight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

