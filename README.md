<div align="center">

<img src="app/icon.svg" alt="Compete logo" width="96" />

# Compete

A habit tracker with friendly competition. Track your daily routine, connect with friends, and see who is keeping their habits best each week, on a weekly leaderboard and in shared challenges.

![Status](https://img.shields.io/badge/Status-In_development-CF9440?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql&logoColor=white)
![Better Auth](https://img.shields.io/badge/Auth-Better_Auth-000000?logo=betterauth&logoColor=white)

</div>

> **Status:** in active development. Solo tracking, the social features, challenges and the extras are built and run locally. Deploying online is next (see [Roadmap](#roadmap)).

## Table of contents

- [About](#about)
- [Features](#features)
- [How scoring works](#how-scoring-works)
- [Pages](#pages)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Database](#database)
- [Getting started](#getting-started)
- [Test data and dev login](#test-data-and-dev-login)
- [Scripts](#scripts)
- [Development notes](#development-notes)
- [Roadmap](#roadmap)
- [License](#license)

## About

Most habit trackers are solo. **Compete** adds a little friendly pressure: you track your own routine, then compare with friends on a weekly leaderboard that resets every Monday, or join a shared challenge where everyone tracks the same habit. It's trust-based (only today and yesterday can be logged), mobile-first, and designed to feel calm rather than gamified: warm neutrals, a muted forest green, and serif headlines.

## Features

### Daily tracking

- Today page with a Today / Yesterday switch, a week strip and a checklist that updates instantly.
- Habits are either done / not done, or a number target with an optional unit (for example 8 glasses).
- Each habit has an icon, a schedule (every day or chosen weekdays) and can be private.
- Only today and yesterday can be logged (for forgotten check-ins).

### Habits and progress

- Habit list with 14-day dots, streaks and 30-day completion rate. Add, edit, reorder, archive, restore or delete.
- Progress page: stat tiles, 7 / 30-day bar chart, 12-week trend, 6-month heatmap, achievements and a per-habit table.

### Home gym

- Three tabs, the same on every gym page: Train (today's workout and your plans), Explore (plans and exercises) and History (results).
- Each plan shows its workouts as numbered days. Tap one and its exercises slide up in a panel, with the Start button.
- Setup asks four short questions, one at a time, and suggests a plan. Each answer can be changed by itself later.
- Eight 4-week plans (full body, chest, arms and shoulders, abs, back, legs, glutes, stretching). Do up to four at once and pick the weekdays for each; it says when two of them leave no rest.
- Six levels from Starter to Beast, each saying who it's for, plus a three-question check that suggests one.
- Different figures and exercise mixes for boys and girls. Every exercise stays open to everyone.
- 169 exercises with a moving figure and steps, by body part, with what suits you first. The figures are real 3D bodies with the trained muscles in color, moved and drawn in the browser, so there are no videos. The bodies are made from [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0).
- Plans and body parts show a full body, front or back, with the trained muscles glowing (boy or girl). The drawings come from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT).
- Works without equipment, or with a chair, a wall, dumbbells and resistance bands.
- Guided workout: sets, timers, rests, next up, how many you really did and your dumbbell weight. It remembers your place if you close it.
- Progress: personal bests, a calendar (trained, planned, missed), minutes per week, a week streak, achievements and private body weight.
- Part of the rest of the app: a Workout habit that ticks itself off, friends' activity, the daily reminder, a weekly gym leaderboard and gym challenges.

### Competing with friends

- Mutual friend requests (both people must accept), search by name or username.
- Weekly leaderboard (this week and last week, change from the week before, comparison chart). It resets every Monday.
- Friend profiles with a head-to-head chart. Private habits only show as "a private habit".
- Shared challenges: invite friends to track the same habit for a set period, with daily check-ins, standings and a day grid. In a gym challenge, finished workouts count by themselves.
- Friends' activity feed on the Today page.

### Account

- Email and password sign-in, with a "Forgot password" link by email.
- Limits on wrong passwords, sign-ups and reset emails.
- Reminders as browser notifications: what's left today (at a time you pick), friend requests, challenge invites and the weekly result.
- **App lock**: lock the app with a PIN instead of signing out (handy on a shared device). Five wrong tries sign you out.
- Settings for profile and username, timezone (auto-detected; it decides when your day starts), app lock, theme, password and deleting the account.
- Light and dark mode (follows the system until you choose).
- Mobile-first: a sidebar on desktop, a top bar and bottom tab bar on phones.

## How scoring works

| Score | Rule |
| --- | --- |
| **Daily score** | The share of the day's scheduled habits you completed. |
| **Weekly score** | The average of the daily scores for finished days. Today only counts once it reaches 100%, so checking things off never lowers your score. Days with nothing scheduled don't count. |
| **Streak** | Consecutive days at 100%. Days with nothing scheduled are skipped, and today doesn't break a streak while it's in progress. |

Scores, streaks and achievements are computed from check-ins, never stored. All rules live in [`lib/stats.ts`](lib/stats.ts).

## Pages

| Route | What it does |
| --- | --- |
| `/` | Landing page with a live demo card |
| `/faq` | Searchable FAQ, filtered by topic |
| `/sign-in`, `/sign-up` | Email and password sign-in and account creation |
| `/forgot-password`, `/reset-password` | Ask for a reset link by email, and choose a new password |
| `/today` | Check-ins for today or yesterday, stat tiles, week strip, mini leaderboard, challenge check-ins and friends' activity |
| `/habits` | Habit list with history dots, streaks and completion rate |
| `/gym` | First-visit setup, then today's workout, the week and your plans |
| `/gym/explore` | All plans, and all exercises by body part with search |
| `/gym/[plan]` | A look at a plan before starting it |
| `/gym/history` | Calendar, personal bests, body weight, achievements |
| `/gym/settings` | Every setup answer, units, sharing and the Workout habit |
| `/progress` | Charts, heatmap, achievements and per-habit stats |
| `/leaderboard` | This week's and last week's standings for habits or gym, with a comparison chart |
| `/friends`, `/friends/[username]` | Search, requests, friend list, and a friend's profile with a head-to-head chart |
| `/challenges`, `/challenges/[id]` | Invites, active / upcoming / finished challenges, and a challenge's standings and day grid |
| `/settings` | Profile, timezone, app lock, theme, password and account deletion |

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Cache Components, Server Actions, Turbopack), React 19 |
| Language | TypeScript |
| UI | [Tailwind CSS v4](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) on Base UI, [lucide](https://lucide.dev) icons, [Motion](https://motion.dev) for animation, [Recharts](https://recharts.org) for charts, [Sonner](https://sonner.emilkowal.ski) toasts |
| Database | PostgreSQL on [Neon](https://neon.com), accessed with [Prisma 7](https://www.prisma.io) through `@prisma/adapter-pg` |
| Auth | [Better Auth](https://www.better-auth.com) (email and password, plus a server-only PIN lock) |
| Email | [Nodemailer](https://nodemailer.com) through a Gmail account |
| Package manager | pnpm |

## Project structure

```text
app/
├── (app)/           # Signed-in pages: today, habits, gym, progress, leaderboard, friends, challenges, settings
├── (auth)/          # Sign-in and sign-up
├── actions/         # Server Actions (habits, check-ins, gym, friends, challenges, profile, app lock)
├── api/auth/        # Better Auth route
├── faq/             # FAQ page
├── icon.svg         # Tab icon (with favicon.ico and apple-icon.png)
└── page.tsx         # Landing page
components/
├── app/             # App shell (sidebar, tab bar) and app UI
├── charts/          # Daily, weekly, comparison and gym charts, and the heatmap
├── gym/             # Exercise figure, setup, plans, workout player, progress and exercise library
└── ui/              # shadcn/ui components
lib/
├── data/            # Data loading (viewer and activity, friends and standings, challenges)
├── gym/             # Exercises, figure drawing, goals, levels, plan builder, weekdays and progress
├── stats.ts         # Scoring, streaks and achievements
├── dates.ts         # Day handling in the user's timezone
├── auth.ts          # Better Auth setup (including the app lock and the try limits)
├── rate-limit.ts    # Limits on sign-in, sign-up and password tries
├── email.ts         # Password reset email
├── reminders.ts     # Who gets which notification, and when
├── push.ts          # Sends notifications to browsers (Web Push)
└── prisma.ts        # Database client
prisma/
├── schema.prisma    # Database schema
├── migrations/      # Migration history
└── seed.ts          # Test data
proxy.ts             # Redirects signed-out visitors away from app pages
```

## Database

```mermaid
erDiagram
    user ||--o{ session : has
    user ||--o{ account : has
    user ||--o{ habit : tracks
    habit ||--o{ check_in : "logged by"
    user ||--o{ check_in : logs
    user ||--o| gym_profile : has
    user ||--o{ gym_plan : follows
    gym_plan |o--o{ gym_workout : has
    user ||--o{ gym_workout : finishes
    gym_workout ||--o{ gym_result : has
    user ||--o{ gym_week : plans
    user ||--o{ body_weight : logs
    user ||--o{ friendship : requests
    user ||--o{ friendship : receives
    user ||--o{ challenge : creates
    challenge ||--o{ challenge_participant : has
    user ||--o{ challenge_participant : joins
    challenge ||--o{ challenge_check_in : has
    user ||--o{ challenge_check_in : logs
```

| Table | Purpose |
| --- | --- |
| `user`, `session`, `account`, `verification` | Better Auth tables, plus username, timezone and the app lock PIN |
| `habit` | A user's habit: name, icon, scheduled weekdays, target and unit, privacy, order, archive date |
| `check_in` | One value per habit per day |
| `gym_profile` | Boy or girl, goal, level, equipment, units, sharing and the linked Workout habit |
| `gym_plan` | The plans a user is doing now, with their weekdays and level |
| `gym_workout` | Finished workouts: plan, number, date, time and number of exercises |
| `gym_result` | What was done of each exercise in a workout: sets and dumbbell weight |
| `gym_week` | How many workouts someone planned in a week (for the gym leaderboard) |
| `body_weight` | Body weight per day, only for the user |
| `friendship` | A friend request between two users, pending or accepted |
| `challenge` | A shared challenge with a title, icon and date range |
| `challenge_participant` | Who is invited to or has joined a challenge |
| `challenge_check_in` | One check-in per participant per challenge day |
| `reminder_settings` | What each user wants to be notified about, and when |
| `push_device` | Browsers that get notifications (removed on sign-out) |
| `rate_limit` | Recent tries on the sign-in and password forms (hashed keys only) |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.9 or newer
- [pnpm](https://pnpm.io/) (`corepack enable` sets it up)
- A PostgreSQL database. The project uses [Neon](https://neon.com), but any Postgres works.

### 1. Clone and install

```bash
git clone https://github.com/MuddasarGhafoor/Compete.git
cd Compete
pnpm install
```

Installing also generates the Prisma client.

### 2. Configure the environment

Create `.env` from the example and fill it in:

```bash
cp .env.example .env
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Pooled connection string, used by the app |
| `DATABASE_URL_UNPOOLED` | Direct connection string, used by Prisma migrations |
| `BETTER_AUTH_SECRET` | A random secret, for example from `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | The app's URL, `http://localhost:3000` locally |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | The Gmail account that sends password reset emails, and its Google [app password](https://myaccount.google.com/apppasswords). Optional in development: without them the link is printed in the terminal |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Keys for sending notifications: `pnpm dlx web-push generate-vapid-keys`. Without them, reminders are hidden |
| `CRON_SECRET` | Password for the schedule that calls `/api/reminders` every 15 minutes. In development, `pnpm reminders` does that job while it runs |
| `DEV_LOGIN` | `"true"` to enable the one-click dev login (development only) |

With Neon, the CLI can link a project and write the database variables for you:

```bash
pnpm dlx neon@latest link
pnpm dlx neon@latest env pull
```

### 3. Create the database tables

```bash
pnpm exec prisma migrate deploy
```

### 4. Add test data (optional)

```bash
pnpm db:seed
```

### 5. Run the app

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Test data and dev login

`pnpm db:seed` creates a Dev User plus five test users (`@compete.test` emails) with habits, about nine weeks of check-ins, friendships, pending requests and challenges. It can be re-run at any time and only replaces those test users. `pnpm db:seed -- gym` only renews the home gym data of two of them. Real accounts are never touched. The shared test password is in [`prisma/seed.ts`](prisma/seed.ts).

With `DEV_LOGIN="true"` and `pnpm run dev`, a wrench icon in the site header signs you in as the Dev User in one click, and the account menu gets a **Switch test user** option. Dev login never works in production builds.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm run dev` | Start the development server |
| `pnpm build` | Build for production |
| `pnpm start` | Run the production build |
| `pnpm lint` | Run ESLint |
| `pnpm db:migrate --name <change>` | Create and apply a migration after editing `prisma/schema.prisma` |
| `pnpm db:seed` | Recreate the test users and data |
| `pnpm db:studio` | Open Prisma Studio to browse the database |
| `pnpm clean` | Delete `.next` (fixes a stale Turbopack cache) |

## Development notes

- Dates are `"YYYY-MM-DD"` strings in the user's own timezone. Weeks start on Monday.
- Mutations are Server Actions: they validate input, check ownership, and return a result that the UI shows as a toast.
- Pages read the session inside `<Suspense>` (required by Cache Components).
- Every page loads its data in one parallel wave of small queries, so it costs a single database round trip. Check-ins are loaded packed, one row per habit, to keep results small. `partialPrefetching` is off in `next.config.ts` because it made every page render, and query, twice.

## Roadmap

- [x] Solo tracking: habits, check-ins, progress
- [x] Social: friends, leaderboard, activity feed, privacy
- [x] Challenges
- [x] Extras: achievements, app lock, dark mode, test data
- [x] Reminders (browser notifications)
- [x] Home gym: plans, guided workouts, exercise library
- [x] Home gym with friends (gym leaderboard, gym challenges, activity)
- [ ] Deploy online
- [ ] Google sign-in (maybe)

## License

No license. This is a personal project and all rights are reserved.

---

<div align="center">

Built by [MuddasarGhafoor](https://github.com/MuddasarGhafoor)

</div>
