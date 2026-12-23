export const PROJECT_INFO = {
  name: 'MeowBacus · 喵算盘',
  shortName: 'MeowBacus',
  version: '1.1.0',
  license: 'GNU AGPLv3',
  repoUrl: 'https://github.com/GHLYB/MeowBacus',
  issuesUrl: 'https://github.com/GHLYB/MeowBacus/issues',
  readmeUrl: 'https://github.com/GHLYB/MeowBacus#readme',
} as const;

const USAGE_COUNT_KEY = 'meowbacus_usage_actions';
const STAR_NUDGE_DISMISSED_KEY = 'meowbacus_star_nudge_dismissed';

export function incrementUsageActions(): number {
  try {
    const cur = parseInt(localStorage.getItem(USAGE_COUNT_KEY) || '0', 10) || 0;
    const next = cur + 1;
    localStorage.setItem(USAGE_COUNT_KEY, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function getUsageActions(): number {
  try {
    return parseInt(localStorage.getItem(USAGE_COUNT_KEY) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function isStarNudgeDismissed(): boolean {
  try {
    return localStorage.getItem(STAR_NUDGE_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function dismissStarNudge(): void {
  try {
    localStorage.setItem(STAR_NUDGE_DISMISSED_KEY, 'true');
  } catch {
    // ignore
  }
}
