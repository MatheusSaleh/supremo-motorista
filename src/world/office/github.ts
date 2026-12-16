import { CommitScreen, type Commit, type GithubActivity } from './screens';

/** Valida e limita os textos antes de desenhar os commits nas telas do escritório. */
export function parseGithubCommits(data: unknown): Commit[] {
  if (!Array.isArray(data)) return [];
  const commits: Commit[] = [];
  for (const c of data.slice(0, CommitScreen.MAX)) {
    if (typeof c !== 'object' || c === null) continue;
    const { repo, message, date } = c as Record<string, unknown>;
    const when = new Date(typeof date === 'string' ? date : NaN);
    if (typeof repo !== 'string' || typeof message !== 'string' || Number.isNaN(when.getTime())) continue;
    commits.push({ repo: repo.slice(0, 40), message: message.slice(0, 120), date: when });
  }
  return commits;
}

/** Valida os números do painel do GitHub (vêm de outra página): contagens inteiras, nomes curtos. */
export function parseGithubActivity(data: unknown): GithubActivity | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e7 ? v : null);
  const commits = count(d.commits);
  const pullRequests = count(d.pullRequests);
  const issues = count(d.issues);
  if (commits === null || pullRequests === null || issues === null) return null;
  const commitsByYear: GithubActivity['commitsByYear'] = [];
  for (const y of (Array.isArray(d.commitsByYear) ? d.commitsByYear : []).slice(0, 6) as unknown[]) {
    const { year, count: n } = (typeof y === 'object' && y !== null ? y : {}) as Record<string, unknown>;
    const yy = count(year);
    const nn = count(n);
    if (yy !== null && yy > 1990 && yy < 3000 && nn !== null) commitsByYear.push({ year: yy, count: nn });
  }
  const languages: GithubActivity['languages'] = [];
  for (const l of (Array.isArray(d.languages) ? d.languages : []).slice(0, 4) as unknown[]) {
    const { name, share } = (typeof l === 'object' && l !== null ? l : {}) as Record<string, unknown>;
    const pct = count(share);
    if (typeof name === 'string' && name && pct !== null && pct <= 100) languages.push({ name: name.slice(0, 20), share: pct });
  }
  return { commits, pullRequests, issues, commitsByYear, languages };
}
