import { seededRandom } from './utils.mjs';

/**
 * Generates deterministic sample GitHub statistics & 52-week calendar when
 * profile/data/github.json has not been fetched yet.
 */
export function buildSampleData(config) {
  const rand = seededRandom(`${config.username || 'user'}-sample-2026`);
  const end = new Date('2026-12-15T00:00:00Z');
  // Align start to Sunday 52 weeks back
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  const weeks = [];
  let cursor = new Date(start);
  let totalContributions = 0;
  const flatDays = [];

  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const iso = cursor.toISOString().slice(0, 10);
      let count = 0;
      let level = 0;
      if (cursor <= end) {
        // Inject a clear 14-day longest streak around week 24-26 + recent 5-day streak
        const isLongestWindow = (w === 24 && d >= 1) || (w === 25) || (w === 26 && d === 0);
        const isCurrentWindow = w === 52 && d <= end.getUTCDay();
        const r = rand();
        if (isLongestWindow || isCurrentWindow) {
          count = 2 + Math.floor(rand() * 8);
        } else if (r > 0.42) {
          count = 1 + Math.floor(Math.pow(rand(), 1.6) * 11);
        }
        level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 8 ? 3 : 4;
        totalContributions += count;
      }
      const cell = { date: iso, count, level };
      week.push(cell);
      if (cursor <= end) flatDays.push(cell);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }

  // Compute exact streak dates from generated days so numbers and grid always match
  let longestStreak = { count: 0, startDate: null, endDate: null };
  let runCount = 0;
  let runStart = null;
  for (const day of flatDays) {
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount > longestStreak.count) {
        longestStreak = { count: runCount, startDate: runStart, endDate: day.date };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  let idx = flatDays.length - 1;
  let curCount = 0;
  let curStart = null;
  const curEnd = flatDays[idx]?.date ?? null;
  while (idx >= 0 && flatDays[idx].count > 0) {
    curStart = flatDays[idx].date;
    curCount += 1;
    idx -= 1;
  }

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: totalContributions,
      pullRequests: 24,
      issues: 14,
      stars: 18,
      repos: 16,
      followers: 4,
    },
    languages: [
      { name: 'TypeScript', size: 420000 },
      { name: 'Dart', size: 220000 },
      { name: 'C#', size: 170000 },
      { name: 'Python', size: 110000 },
      { name: 'JavaScript', size: 80000 },
    ],
    calendar: {
      totalContributions,
      startDate: flatDays[0]?.date ?? null,
      endDate: flatDays[flatDays.length - 1]?.date ?? null,
      weeks,
      currentStreak: { count: curCount, startDate: curStart, endDate: curEnd },
      longestStreak,
    },
  };
}
