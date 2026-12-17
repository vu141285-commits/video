import type { SavedGitHubAccount } from '../types/media';

export function normalizeToken(rawToken: string): string {
  return String(rawToken || '').trim().replace(/\s+/g, '');
}

export function maskToken(token: string): string {
  const clean = normalizeToken(token);
  if (clean.length <= 10) return '••••••••';
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

export function upsertSavedAccount(
  accounts: SavedGitHubAccount[],
  incoming: SavedGitHubAccount
): SavedGitHubAccount[] {
  const filtered = accounts.filter(
    (acc) => acc.login.toLowerCase() !== incoming.login.toLowerCase()
  );
  return [incoming, ...filtered].slice(0, 8);
}

export function removeSavedAccount(
  accounts: SavedGitHubAccount[],
  login: string
): SavedGitHubAccount[] {
  return accounts.filter((acc) => acc.login.toLowerCase() !== login.toLowerCase());
}

export function resolveAutoLoginAccount(
  accounts: SavedGitHubAccount[],
  activeLogin: string | null,
  autoLoginEnabled: boolean
): SavedGitHubAccount | null {
  if (!autoLoginEnabled || accounts.length === 0) return null;
  if (activeLogin) {
    const matched = accounts.find((a) => a.login.toLowerCase() === activeLogin.toLowerCase());
    if (matched) return matched;
  }
  const sorted = [...accounts].sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  return sorted[0] ?? null;
}
