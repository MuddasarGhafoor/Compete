-- CreateTable
CREATE TABLE "gym_profile" (
    "userId" TEXT NOT NULL,
    "figure" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "gear" TEXT[],

    CONSTRAINT "gym_profile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "gym_plan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gym_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gym_workout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "gymPlanId" TEXT,
    "plan" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "seconds" INTEGER NOT NULL,
    "exercises" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gym_workout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "gym_plan_userId_plan_key" ON "gym_plan"("userId", "plan");

-- CreateIndex
CREATE INDEX "gym_workout_userId_date_idx" ON "gym_workout"("userId", "date");

-- CreateIndex
CREATE INDEX "gym_workout_gymPlanId_idx" ON "gym_workout"("gymPlanId");

-- AddForeignKey
ALTER TABLE "gym_profile" ADD CONSTRAINT "gym_profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_plan" ADD CONSTRAINT "gym_plan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_workout" ADD CONSTRAINT "gym_workout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gym_workout" ADD CONSTRAINT "gym_workout_gymPlanId_fkey" FOREIGN KEY ("gymPlanId") REFERENCES "gym_plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;
