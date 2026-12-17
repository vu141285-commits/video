export type MediaType = 'video' | 'audio';

export type FilterMode = 'all' | 'video' | 'audio' | 'fav';

export type RepeatMode = 'none' | 'all' | 'one';

export type EqPreset = 'flat' | 'bass' | 'vocal' | 'rock' | 'pop';

export interface MediaTrack {
  id: string;
  name: string;
  url: string;
  apiUrl?: string;
  isReleaseAsset?: boolean;
  releaseTag?: string;
  isPrivate?: boolean;
  type: MediaType;
  ext: string;
  size: number;
  source: string;
}

export interface GitHubReleaseSummary {
  id: number;
  tag_name: string;
  name: string | null;
  assetsCount: number;
}

export interface RepoHistoryEntry {
  repo: string;
  branch: string;
  path: string;
  releaseTag?: string;
}

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url?: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  description: string | null;
  default_branch: string;
  owner: {
    login: string;
  };
}

export interface SavedGitHubAccount {
  login: string;
  name: string | null;
  avatarUrl: string;
  token: string;
  authScheme: 'Bearer' | 'token';
  savedAt: number;
  lastUsedAt: number;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}
