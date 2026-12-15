import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const PROFILE_QUERY = `
  query ProfileStats($login: String!, $cursor: String) {
    user(login: $login) {
      login
      name
      followers {
        totalCount
      }
      pullRequests(states: [OPEN, CLOSED, MERGED]) {
        totalCount
      }
      issues(states: [OPEN, CLOSED]) {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      allPublicRepos: repositories(ownerAffiliations: OWNER, privacy: PUBLIC) {
        totalCount
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

function levelToNumber(level) {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    default:
      return 0;
  }
}

function computeStreaks(days) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const validDays = days.filter((d) => d.date <= todayStr);
  if (validDays.length === 0) {
    return {
      totalContributions: 0,
      currentStreak: { count: 0, startDate: null, endDate: null },
      longestStreak: { count: 0, startDate: null, endDate: null },
    };
  }

  let longest = { count: 0, startDate: null, endDate: null };
  let runCount = 0;
  let runStart = null;

  for (const day of validDays) {
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount > longest.count) {
        longest = { count: runCount, startDate: runStart, endDate: day.date };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  // Current streak: include today if >0, otherwise check backward from yesterday
  let idx = validDays.length - 1;
  if (validDays[idx].count === 0 && idx > 0 && validDays[idx - 1].count > 0) {
    idx -= 1;
  }

  let current = { count: 0, startDate: null, endDate: null };
  if (validDays[idx].count > 0) {
    const endDate = validDays[idx].date;
    let startDate = endDate;
    let count = 0;
    while (idx >= 0 && validDays[idx].count > 0) {
      startDate = validDays[idx].date;
      count += 1;
      idx -= 1;
    }
    current = { count, startDate, endDate };
  }

  return { currentStreak: current, longestStreak: longest };
}

async function graphqlRequest(token, query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-squares',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping live fetch; render.mjs will use sample data.');
    process.exit(0);
  }

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const username = config.username;
  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  let cursor = null;
  let userSnapshot = null;
  const allRepos = [];

  do {
    const data = await graphqlRequest(token, PROFILE_QUERY, { login: username, cursor });
    if (!data?.user) {
      throw new Error(`GitHub user "${username}" not found.`);
    }
    if (!userSnapshot) {
      userSnapshot = data.user;
    }
    const pageRepos = data.user.repositories?.nodes ?? [];
    allRepos.push(...pageRepos);
    const pageInfo = data.user.repositories?.pageInfo;
    cursor = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);

  const cc = userSnapshot.contributionsCollection;
  const calendar = cc.contributionCalendar;

  const weeks = calendar.weeks.map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: levelToNumber(day.contributionLevel),
    }))
  );
  const flatDays = weeks.flat();
  const { currentStreak, longestStreak } = computeStreaks(flatDays);

  const languageMap = new Map();
  let totalStars = 0;

  for (const repo of allRepos) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = languageMap.get(name) ?? { name, size: 0, color: edge.node.color || '#E1141A' };
      prev.size += edge.size ?? 0;
      languageMap.set(name, prev);
    }
  }

  const languages = [...languageMap.values()].sort((a, b) => b.size - a.size);
  const totalCommits = (cc.totalCommitContributions ?? 0) + (cc.restrictedContributionsCount ?? 0);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username,
    isSample: false,
    stats: {
      commits: totalCommits,
      pullRequests: Math.max(
        userSnapshot.pullRequests?.totalCount ?? 0,
        cc.totalPullRequestContributions ?? 0
      ),
      issues: Math.max(
        userSnapshot.issues?.totalCount ?? 0,
        cc.totalIssueContributions ?? 0
      ),
      stars: totalStars,
      repos: userSnapshot.allPublicRepos?.totalCount ?? allRepos.length,
      followers: userSnapshot.followers?.totalCount ?? 0,
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions ?? 0,
      startDate: flatDays[0]?.date ?? null,
      endDate: flatDays[flatDays.length - 1]?.date ?? null,
      weeks,
      currentStreak,
      longestStreak,
    },
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub profile data for @${username} to ${path.relative(ROOT_DIR, OUT_PATH)}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
