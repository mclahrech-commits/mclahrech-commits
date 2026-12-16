// Reads public data from the GitHub GraphQL API and saves it to profile/data/github.json.
// With no GITHUB_TOKEN it prints a message and exits cleanly (cards then use labelled sample data).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const login = config.github.username;
const token = process.env.GITHUB_TOKEN;

// Avatar (public): used for the header photo when profile/photo.png is not in the repo.
try {
  const r = await fetch(`https://github.com/${login}.png?size=460`);
  if (r.ok) {
    fs.mkdirSync(path.join(here, 'data'), { recursive: true });
    fs.writeFileSync(path.join(here, 'data', 'avatar.png'), Buffer.from(await r.arrayBuffer()));
    console.log('Saved profile/data/avatar.png');
  }
} catch (err) {
  console.log(`Could not fetch avatar: ${err.message}`);
}

if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping fetch. Cards will use sample data.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    login
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
  }
}`;

try {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards'
    },
    body: JSON.stringify({ query, variables: { login } })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const json = await res.json();
  if (json.errors) throw new Error(json.errors.map((e) => e.message).join('; '));
  const u = json.data.user;
  if (!u) throw new Error(`User "${login}" not found`);

  const repos = u.repositories.nodes;
  const langMap = new Map();
  for (const r of repos) {
    for (const e of r.languages.edges) {
      const cur = langMap.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langMap.set(e.node.name, cur);
    }
  }
  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
  const cc = u.contributionsCollection;
  const days = cc.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday }))
  );

  const out = {
    login: u.login,
    totals: {
      commits: cc.totalCommitContributions,
      pullRequests: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
      repos: u.repositories.totalCount,
      followers: u.followers.totalCount,
      allTimePullRequests: u.pullRequests.totalCount,
      allTimeIssues: u.issues.totalCount
    },
    calendar: { total: cc.contributionCalendar.totalContributions, days },
    languages
  };

  fs.mkdirSync(path.join(here, 'data'), { recursive: true });
  fs.writeFileSync(path.join(here, 'data', 'github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json (${days.length} days, ${languages.length} languages).`);
} catch (err) {
  console.error(`Fetch failed: ${err.message}`);
  console.error('Keeping any previously saved data.');
  process.exit(0);
}
