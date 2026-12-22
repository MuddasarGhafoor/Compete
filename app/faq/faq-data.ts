import { Dumbbell, Gauge, Sprout, Users, type LucideIcon } from "lucide-react";

export type FaqItem = { id: string; q: string; a: string };

export type FaqGroup = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  items: FaqItem[];
};

export const faqGroups: FaqGroup[] = [
  {
    id: "getting-started",
    title: "Getting started",
    description: "What you need, and how to set up your first habits.",
    icon: Sprout,
    items: [
      {
        id: "install",
        q: "Do I need to install an app?",
        a: "No. Compete runs in your browser. It's built for phones first and works just as well on a laptop.",
      },
      {
        id: "habit-types",
        q: "What kind of habits can I track?",
        a: "Anything you can mark as done or not done, like \"Go for a run\", \"Read 20 pages\" or \"No sugar\". You can also set a number target, like 8 glasses of water or 30 minutes, and count up through the day.",
      },
      {
        id: "how-many",
        q: "How many habits should I start with?",
        a: "Three to five is a good start. Your score is a percentage, so a short list you actually finish beats a long one you don't.",
      },
      {
        id: "reminders",
        q: "Can Compete remind me?",
        a: "Yes. Turn on reminders in Settings and pick a time. You'll get a notification with what's left that day, and nothing if you're already done. You can also hear about friend requests, challenge invites and your weekly result. On an iPhone, add Compete to your Home Screen first.",
      },
      {
        id: "forgot-password",
        q: "What if I forget my password?",
        a: "Choose \"Forgot password?\" on the sign-in page and enter your email. We'll send you a link to set a new one. It works once, for an hour.",
      },
      {
        id: "solo",
        q: "Do I need friends to use it?",
        a: "No. On your own you still get your daily list, scores and streaks. Friends add the weekly leaderboard.",
      },
    ],
  },
  {
    id: "scores-and-streaks",
    title: "Scores and streaks",
    description: "How your day and your week are scored.",
    icon: Gauge,
    items: [
      {
        id: "score",
        q: "How is my score calculated?",
        a: "Each day, your score is the percentage of that day's scheduled habits you completed. Your weekly score is the average of your daily scores, and that's what the leaderboard ranks. Today joins the average once you hit 100% or the day ends, so checking off a habit never lowers your score.",
      },
      {
        id: "empty-days",
        q: "Do days with nothing scheduled count against me?",
        a: "No. If a habit only runs on weekdays, it isn't part of your weekend score.",
      },
      {
        id: "streaks",
        q: "How do streaks work?",
        a: "Every day you check in and hit your target adds one to your streak. Miss a day and it starts over.",
      },
      {
        id: "forgot",
        q: "What if I forget to check in?",
        a: "You can still log yesterday's habits. Anything older is locked, so nobody can fill in last week after the fact.",
      },
    ],
  },
  {
    id: "home-gym",
    title: "Home gym",
    description: "30-day workout plans you can follow at home.",
    icon: Dumbbell,
    items: [
      {
        id: "gym-equipment",
        q: "Do I need equipment for the workouts?",
        a: "No. Every plan works with nothing but the floor. If you have a chair, a wall, dumbbells or resistance bands, mark them in your gym setup and your plans will use them too.",
      },
      {
        id: "gym-level",
        q: "Which level should I pick?",
        a: "There are six, from Starter (you've never exercised) to Beast (one-leg squats). Each one says who it's for, and a short check of three questions can suggest one. You can change the level in the middle of a plan and keep the days you've done.",
      },
      {
        id: "gym-boys-girls",
        q: "What's different between the plans for boys and girls?",
        a: "The figures, the mix of exercises and the order of the plans. The levels are the same, and every plan and exercise is open to everyone.",
      },
      {
        id: "gym-missed",
        q: "What if I miss a workout?",
        a: "Nothing is lost. The plan waits, and you carry on with the next day when you're ready.",
      },
      {
        id: "gym-safe",
        q: "Are the plans made by a trainer?",
        a: "No. They follow common training advice: warm up first, rest between hard days and add a little each week. Stop if something hurts, and ask your doctor first if you're pregnant, injured or have a health condition.",
      },
      {
        id: "gym-privacy",
        q: "Can friends see my workouts?",
        a: "No. Your gym plans and workouts are only visible to you.",
      },
    ],
  },
  {
    id: "friends-and-competition",
    title: "Friends and competition",
    description: "Leaderboards, privacy and playing fair.",
    icon: Users,
    items: [
      {
        id: "add-friends",
        q: "How do I add friends?",
        a: "Search for their username or name on the Friends page and send a request. Once they accept, you'll both show up on each other's weekly leaderboard.",
      },
      {
        id: "privacy",
        q: "Can my friends see all my habits?",
        a: "Only what you allow. For each habit you choose whether friends can see its name. Hidden habits still count toward your score.",
      },
      {
        id: "fairness",
        q: "Isn't it unfair if someone has fewer habits?",
        a: "No. Everyone is scored on the share of their own habits they finish, so a longer list doesn't earn more points.",
      },
      {
        id: "reset",
        q: "When does the leaderboard reset?",
        a: "Every Monday, so everyone starts the new week from zero.",
      },
      {
        id: "challenges",
        q: "What are challenges?",
        a: "Someone picks one thing to stick to and a length (7 to 30 days), then invites friends. Everyone checks in once a day, and the standings show who kept it up the most.",
      },
    ],
  },
];
