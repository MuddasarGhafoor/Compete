// Development only: does the job of the online schedule. Calls /api/reminders once a minute while
// the dev server runs, so reminders arrive at their time. Start with `pnpm reminders`, stop with Ctrl+C.
// `pnpm reminders --once` checks a single time.
const url = `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/api/reminders`;

async function check() {
  const time = new Date().toLocaleTimeString();
  try {
    const response = await fetch(url, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    const result = await response.json();
    console.log(time, response.ok ? `${result.due} due, ${result.sent} sent, ${result.failed} failed` : result.error);
  } catch {
    console.log(time, "No answer. Is the dev server running?");
  }
}

await check();
if (!process.argv.includes("--once")) setInterval(check, 60_000);
