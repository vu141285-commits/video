import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Header } from './components/Header';
import { LoginModal } from './components/LoginModal';
import { PlayerControls } from './components/PlayerControls';
import { PlayerStage } from './components/PlayerStage';
import { PlaylistSidebar } from './components/PlaylistSidebar';
import { ReposModal } from './components/ReposModal';
import { RepoScannerBar } from './components/RepoScannerBar';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SourceModal } from './components/SourceModal';
import { ToastContainer } from './components/ToastContainer';
import type {
  EqPreset,
  FilterMode,
  GitHubRepo,
  GitHubUser,
  MediaTrack,
  RepeatMode,
  RepoHistoryEntry,
  SavedGitHubAccount,
  ToastMessage,
} from './types/media';
import {
  fetchRepoReleasesApi,
  fetchUserReposApi,
  getGitHubHeaders,
  scanGitHubRepoMedia,
  verifyGitHubToken,
} from './utils/githubApi';
import {
  getEqualizerPresetGains,
  normalizeReleaseTag,
  parseGitHubInput,
  parseJsonPlaylist,
  parseRawUrls,
} from './utils/media';
import { removeSavedAccount, resolveAutoLoginAccount, upsertSavedAccount } from './utils/savedAuth';
import { safeStorageGet, safeStorageGetAsync, safeStorageRemove, safeStorageSet } from './utils/storage';
import {
  buildChunkRanges,
  CHUNK_UPLOAD_CONCURRENCY,
  CHUNK_UPLOAD_THRESHOLD,
  createLocalMediaTracks,
  FILE_UPLOAD_CONCURRENCY,
  formatTransferRate,
  GITHUB_UPLOAD_CONCURRENCY,
  summarizeBatchProgress,
  UPLOAD_CHUNK_SIZE,
  type BatchUploadItemState,
} from './utils/upload';

const STORAGE_KEYS = {
  SAVED_ACCOUNTS: 'gitstream_saved_accounts',
  ACTIVE_LOGIN: 'gitstream_active_login',
  AUTO_LOGIN: 'gitstream_auto_login',
  REMEMBER_LOGIN: 'gitstream_remember_login',
  LEGACY_TOKEN: 'gitstream_github_token',
  FAVORITES: 'gitstream_favorites',
  REPO_HISTORY: 'gitstream_repo_history',
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = safeStorageGet(key, '');
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const addToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auth & Saved Login state
  const [savedAccounts, setSavedAccounts] = useState<SavedGitHubAccount[]>(() =>
    loadJsonStorage<SavedGitHubAccount[]>(STORAGE_KEYS.SAVED_ACCOUNTS, [])
  );
  const [rememberLogin, setRememberLogin] = useState<boolean>(
    () => safeStorageGet(STORAGE_KEYS.REMEMBER_LOGIN, 'true') !== 'false'
  );
  const [autoLogin, setAutoLogin] = useState<boolean>(
    () => safeStorageGet(STORAGE_KEYS.AUTO_LOGIN, 'true') !== 'false'
  );
  const [githubToken, setGithubToken] = useState('');
  const [githubAuthScheme, setGithubAuthScheme] = useState<'Bearer' | 'token'>('Bearer');
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isRestoringAuth, setIsRestoringAuth] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Repositories state
  const [userRepos, setUserRepos] = useState<GitHubRepo[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);

  // Repo scanner state
  const [repoInput, setRepoInput] = useState('vu141285-commits/video');
  const [branchInput, setBranchInput] = useState('main');
  const [pathInput, setPathInput] = useState('');
  const [releaseTagInput, setReleaseTagInput] = useState('');
  const [recursive, setRecursive] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [repoHistory, setRepoHistory] = useState<RepoHistoryEntry[]>(() =>
    loadJsonStorage<RepoHistoryEntry[]>(STORAGE_KEYS.REPO_HISTORY, [])
  );

  // Playlist & Playback state
  const [playlist, setPlaylist] = useState<MediaTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [sourceLabel, setSourceLabel] = useState('Nguồn: Chưa chọn nguồn');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [selectedReleaseTag, setSelectedReleaseTag] = useState('');
  const [autoplay, setAutoplay] = useState(true);
  const [favorites, setFavorites] = useState<string[]>(() =>
    loadJsonStorage<string[]>(STORAGE_KEYS.FAVORITES, [])
  );

  // Media element & player state
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const localBlobUrlsRef = useRef<string[]>([]);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const activeUploadIdsRef = useRef<Set<string>>(new Set());
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [loadingText, setLoadingText] = useState('Đang tải luồng phát...');
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);

  // Equalizer & Web Audio refs
  const [eqPreset, setEqPreset] = useState<EqPreset>('flat');
  const [showEqPanel, setShowEqPanel] = useState(false);
  const [eqBass, setEqBass] = useState(0);
  const [eqMid, setEqMid] = useState(0);
  const [eqTreble, setEqTreble] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const eqBassNodeRef = useRef<BiquadFilterNode | null>(null);
  const eqMidNodeRef = useRef<BiquadFilterNode | null>(null);
  const eqTrebleNodeRef = useRef<BiquadFilterNode | null>(null);
  const webAudioReadyRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  // Modals
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isReposOpen, setIsReposOpen] = useState(false);
  const [isSourceOpen, setIsSourceOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  const currentTrack = currentIndex >= 0 && currentIndex < playlist.length ? playlist[currentIndex] : null;

  // Persist savedAccounts list
  const persistSavedAccounts = useCallback((next: SavedGitHubAccount[]) => {
    setSavedAccounts(next);
    safeStorageSet(STORAGE_KEYS.SAVED_ACCOUNTS, JSON.stringify(next));
  }, []);

  // Load user repos
  const loadUserRepos = useCallback(async (token: string, scheme: 'Bearer' | 'token') => {
    setIsLoadingRepos(true);
    setReposError(null);
    try {
      const repos = await fetchUserReposApi(token, scheme);
      setUserRepos(repos);
    } catch (err) {
      setReposError(err instanceof Error ? err.message : 'Không thể tải danh sách Repo.');
    } finally {
      setIsLoadingRepos(false);
    }
  }, []);

  // Sync session cookie on Express server
  const syncServerSession = useCallback(
    async (params: {
      token: string;
      authScheme: 'Bearer' | 'token';
      user: GitHubUser;
      remember: boolean;
      autoLoginFlag: boolean;
    }) => {
      try {
        await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: params.token,
            authScheme: params.authScheme,
            user: {
              login: params.user.login,
              name: params.user.name,
              avatarUrl: params.user.avatar_url,
            },
            remember: params.remember,
            autoLogin: params.autoLoginFlag,
          }),
        });
      } catch {
        // Non-fatal if offline; client storage still preserves saved login
      }
    },
    []
  );

  // Authenticate with GitHub token and save login when remember=true
  const authenticateWithToken = useCallback(
    async (
      rawToken: string,
      remember: boolean,
      options?: { silent?: boolean; closeModal?: boolean }
    ) => {
      setLoginError(null);
      setIsAuthenticating(true);
      try {
        const { token, authScheme, user } = await verifyGitHubToken(rawToken);
        setGithubToken(token);
        setGithubAuthScheme(authScheme);
        setGithubUser(user);

        if (remember) {
          const now = Date.now();
          const newAccount: SavedGitHubAccount = {
            login: user.login,
            name: user.name,
            avatarUrl: user.avatar_url,
            token,
            authScheme,
            savedAt: now,
            lastUsedAt: now,
          };
          setSavedAccounts((prev) => {
            const next = upsertSavedAccount(prev, newAccount);
            safeStorageSet(STORAGE_KEYS.SAVED_ACCOUNTS, JSON.stringify(next));
            return next;
          });
          safeStorageSet(STORAGE_KEYS.ACTIVE_LOGIN, user.login);
          safeStorageSet(STORAGE_KEYS.LEGACY_TOKEN, token);
        } else {
          safeStorageRemove(STORAGE_KEYS.ACTIVE_LOGIN);
          safeStorageRemove(STORAGE_KEYS.LEGACY_TOKEN);
        }

        await syncServerSession({
          token,
          authScheme,
          user,
          remember,
          autoLoginFlag: autoLogin,
        });

        if (options?.closeModal !== false) {
          setIsLoginOpen(false);
        }
        if (!options?.silent) {
          addToast(
            `Xin chào, ${user.name || user.login}! ${
              remember ? 'Đã lưu đăng nhập.' : 'Đã đăng nhập.'
            }`,
            'success'
          );
        }
        void loadUserRepos(token, authScheme);
        return true;
      } catch (err) {
        const status = (err as Error & { status?: number })?.status;
        const isNetwork = err instanceof TypeError && /fetch|network/i.test(err.message);
        const msg = isNetwork
          ? 'Lỗi mạng hoặc CORS khi kết nối tới api.github.com. Hãy kiểm tra kết nối Internet.'
          : err instanceof Error
            ? err.message
            : 'Đăng nhập GitHub thất bại.';

        setLoginError(msg);
        if (!options?.silent) {
          addToast(msg, 'error');
        }
        // Only purge invalid token on definitive 401
        if (status === 401 && options?.silent) {
          safeStorageRemove(STORAGE_KEYS.ACTIVE_LOGIN);
          safeStorageRemove(STORAGE_KEYS.LEGACY_TOKEN);
        }
        return false;
      } finally {
        setIsAuthenticating(false);
      }
    },
    [addToast, autoLogin, loadUserRepos, syncServerSession]
  );

  // Restore saved login on startup (Server HttpOnly cookie -> localStorage -> IndexedDB -> legacy token)
  useEffect(() => {
    let cancelled = false;
    async function restoreSavedLogin() {
      setIsRestoringAuth(true);
      try {
        // 1. Check server encrypted HttpOnly cookie session
        try {
          const res = await fetch('/api/auth/session');
          if (res.ok) {
            const data = (await res.json()) as {
              authenticated?: boolean;
              token?: string;
              authScheme?: 'Bearer' | 'token';
              user?: { login: string; name: string | null; avatarUrl: string };
              autoLogin?: boolean;
              savedAt?: number;
            };
            if (data.authenticated && data.token && data.user?.login && data.autoLogin !== false) {
              if (cancelled) return;
              // Sync into local savedAccounts if missing
              const restoredAccount: SavedGitHubAccount = {
                login: data.user.login,
                name: data.user.name,
                avatarUrl: data.user.avatarUrl,
                token: data.token,
                authScheme: data.authScheme === 'token' ? 'token' : 'Bearer',
                savedAt: data.savedAt || Date.now(),
                lastUsedAt: Date.now(),
              };
              setSavedAccounts((prev) => {
                const next = upsertSavedAccount(prev, restoredAccount);
                safeStorageSet(STORAGE_KEYS.SAVED_ACCOUNTS, JSON.stringify(next));
                return next;
              });
              await authenticateWithToken(data.token, true, { silent: true, closeModal: false });
              return;
            }
          }
        } catch {
          // Server session unavailable, fall back to browser storage
        }

        // 2. Check IndexedDB / localStorage saved accounts
        const autoPref = (await safeStorageGetAsync(STORAGE_KEYS.AUTO_LOGIN, 'true')) !== 'false';
        if (!autoPref || cancelled) return;

        const rawSaved = await safeStorageGetAsync(STORAGE_KEYS.SAVED_ACCOUNTS, '[]');
        let accounts: SavedGitHubAccount[] = [];
        try {
          accounts = JSON.parse(rawSaved) as SavedGitHubAccount[];
        } catch {
          accounts = [];
        }
        if (accounts.length > 0) {
          setSavedAccounts(accounts);
          const activeLogin = await safeStorageGetAsync(STORAGE_KEYS.ACTIVE_LOGIN, '');
          const chosen = resolveAutoLoginAccount(accounts, activeLogin || null, autoPref);
          if (chosen && !cancelled) {
            await authenticateWithToken(chosen.token, true, { silent: true, closeModal: false });
            return;
          }
        }

        // 3. Fallback to legacy single-token key
        const legacyToken = await safeStorageGetAsync(STORAGE_KEYS.LEGACY_TOKEN, '');
        if (legacyToken && !cancelled) {
          await authenticateWithToken(legacyToken, true, { silent: true, closeModal: false });
        }
      } finally {
        if (!cancelled) setIsRestoringAuth(false);
      }
    }

    void restoreSavedLogin();
    return () => {
      cancelled = true;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = useCallback(async () => {
    setGithubToken('');
    setGithubUser(null);
    setUserRepos([]);
    safeStorageRemove(STORAGE_KEYS.ACTIVE_LOGIN);
    safeStorageRemove(STORAGE_KEYS.LEGACY_TOKEN);
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
    } catch {
      // ignore
    }
    addToast('Đã đăng xuất phiên hiện tại. Tài khoản đã lưu vẫn được giữ lại để đăng nhập nhanh.', 'info');
  }, [addToast]);

  const handleSelectSavedAccount = useCallback(
    async (acc: SavedGitHubAccount) => {
      await authenticateWithToken(acc.token, true, { silent: false, closeModal: true });
    },
    [authenticateWithToken]
  );

  const handleRemoveSavedAccount = useCallback(
    async (login: string) => {
      const next = removeSavedAccount(savedAccounts, login);
      persistSavedAccounts(next);
      if (githubUser && githubUser.login.toLowerCase() === login.toLowerCase()) {
        await handleLogout();
      }
      addToast(`Đã xóa tài khoản đã lưu @${login}.`, 'info');
    },
    [addToast, githubUser, handleLogout, persistSavedAccounts, savedAccounts]
  );

  const handleRememberLoginChange = useCallback((val: boolean) => {
    setRememberLogin(val);
    safeStorageSet(STORAGE_KEYS.REMEMBER_LOGIN, String(val));
  }, []);

  const handleAutoLoginChange = useCallback((val: boolean) => {
    setAutoLogin(val);
    safeStorageSet(STORAGE_KEYS.AUTO_LOGIN, String(val));
  }, []);

  // Web Audio Visualizer & 3-band EQ
  const drawVisualizer = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderFrame = () => {
      rafIdRef.current = requestAnimationFrame(renderFrame);
      if (!analyserRef.current || !canvasRef.current) return;

      const c = canvasRef.current;
      const width = (c.width = c.clientWidth || 400);
      const height = (c.height = c.clientHeight || 80);
      const bufferLength = analyserRef.current.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyserRef.current.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, width, height);
      const barWidth = (width / bufferLength) * 1.6;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = Math.max(4, (dataArray[i] / 255) * height);
        const grad = ctx.createLinearGradient(0, height, 0, height - barHeight);
        grad.addColorStop(0, '#06b6d4');
        grad.addColorStop(1, '#38bdf8');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, height - barHeight, Math.max(2, barWidth - 2), barHeight, 3);
        ctx.fill();
        x += barWidth;
        if (x > width) break;
      }
    };

    if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
    renderFrame();
  }, []);

  const initWebAudio = useCallback(() => {
    if (webAudioReadyRef.current || !mediaRef.current) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(mediaRef.current);

      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 120;
      bass.gain.value = eqBass;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1000;
      mid.Q.value = 1;
      mid.gain.value = eqMid;

      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 6000;
      treble.gain.value = eqTreble;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      source.connect(bass);
      bass.connect(mid);
      mid.connect(treble);
      treble.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      eqBassNodeRef.current = bass;
      eqMidNodeRef.current = mid;
      eqTrebleNodeRef.current = treble;
      analyserRef.current = analyser;
      webAudioReadyRef.current = true;
      drawVisualizer();
    } catch {
      // Cross-origin fallback: audio still plays cleanly through <video>
    }
  }, [drawVisualizer, eqBass, eqMid, eqTreble]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
      if (activeBlobUrlRef.current) URL.revokeObjectURL(activeBlobUrlRef.current);
      localBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Track loading & playback
  const loadTrack = useCallback(
    async (index: number, listOverride?: MediaTrack[], shouldAutoPlay = true) => {
      const list = listOverride ?? playlist;
      if (index < 0 || index >= list.length) return;
      const track = list[index];
      setCurrentIndex(index);
      setBlockedMessage(null);
      setCurrentTime(0);
      setDuration(0);

      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }

      const media = mediaRef.current;
      if (!media) return;

      let playUrl = track.url;

      // For Private Repos or Private Release Assets, stream cleanly via our server proxy when logged in
      if (track.isPrivate && githubToken && track.apiUrl) {
        playUrl = `/api/github/stream?url=${encodeURIComponent(track.apiUrl)}${
          track.isReleaseAsset ? '&release=1' : ''
        }`;
      } else if (track.isPrivate && !track.isReleaseAsset && githubToken && track.apiUrl) {
        setLoadingText('Đang tải tệp từ Repo riêng tư...');
        setIsLoadingMedia(true);
        try {
          const res = await fetch(track.apiUrl, {
            headers: getGitHubHeaders('application/vnd.github.raw', githubToken, githubAuthScheme),
          });
          if (!res.ok) throw new Error(`Không thể tải tệp Private (Mã ${res.status}).`);
          const rawBlob = await res.blob();
          const fallbackMime = track.type === 'video' ? 'video/mp4' : 'audio/mpeg';
          const typedBlob = new Blob([rawBlob], {
            type: rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : fallbackMime,
          });
          activeBlobUrlRef.current = URL.createObjectURL(typedBlob);
          playUrl = activeBlobUrlRef.current;
        } catch (err) {
          setIsLoadingMedia(false);
          setBlockedMessage(
            err instanceof Error ? err.message : 'Lỗi tải tệp từ kho lưu trữ riêng tư.'
          );
          return;
        }
      }

      media.src = playUrl;
      media.playbackRate = playbackRate;

      if (shouldAutoPlay) {
        if (track.type === 'audio') {
          initWebAudio();
          if (audioCtxRef.current?.state === 'suspended') {
            void audioCtxRef.current.resume();
          }
        }
        media.play().catch(() => {
          // Autoplay may be blocked by browser policy until user clicks play
        });
      }
    },
    [githubAuthScheme, githubToken, initWebAudio, playbackRate, playlist]
  );

  const togglePlayPause = useCallback(() => {
    const media = mediaRef.current;
    if (!media) return;
    if (!media.src && playlist.length > 0) {
      void loadTrack(0, undefined, true);
      return;
    }
    if (media.paused) {
      initWebAudio();
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      media.play().catch(() => {});
    } else {
      media.pause();
    }
  }, [initWebAudio, loadTrack, playlist.length]);

  const playNext = useCallback(() => {
    if (playlist.length === 0) return;
    if (isShuffle && playlist.length > 1) {
      let rand = currentIndex;
      while (rand === currentIndex) {
        rand = Math.floor(Math.random() * playlist.length);
      }
      void loadTrack(rand, undefined, true);
      return;
    }
    const nextIdx = (currentIndex + 1) % playlist.length;
    if (nextIdx === 0 && repeatMode === 'none') return;
    void loadTrack(nextIdx, undefined, true);
  }, [currentIndex, isShuffle, loadTrack, playlist.length, repeatMode]);

  const playPrev = useCallback(() => {
    if (playlist.length === 0) return;
    const media = mediaRef.current;
    if (media && media.currentTime > 3) {
      media.currentTime = 0;
      return;
    }
    const prevIdx = (currentIndex - 1 + playlist.length) % playlist.length;
    void loadTrack(prevIdx, undefined, true);
  }, [currentIndex, loadTrack, playlist.length]);

  // Attach media element listeners
  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onLoadedMetadata = () => {
      setIsLoadingMedia(false);
      setDuration(Number.isFinite(media.duration) ? media.duration : 0);
    };
    const onCanPlay = () => setIsLoadingMedia(false);
    const onTimeUpdate = () => setCurrentTime(media.currentTime || 0);
    const onEnded = () => {
      if (repeatMode === 'one') {
        media.currentTime = 0;
        media.play().catch(() => {});
      } else if (autoplay) {
        playNext();
      }
    };
    const onError = () => {
      setIsLoadingMedia(false);
      if (currentTrack) {
        setBlockedMessage(
          'Trình duyệt không phát được luồng này trực tiếp. Bạn có thể bấm "Mở ở Tab mới" hoặc "Thử phát lại".'
        );
      }
    };

    media.addEventListener('play', onPlay);
    media.addEventListener('pause', onPause);
    media.addEventListener('loadedmetadata', onLoadedMetadata);
    media.addEventListener('canplay', onCanPlay);
    media.addEventListener('timeupdate', onTimeUpdate);
    media.addEventListener('ended', onEnded);
    media.addEventListener('error', onError);

    return () => {
      media.removeEventListener('play', onPlay);
      media.removeEventListener('pause', onPause);
      media.removeEventListener('loadedmetadata', onLoadedMetadata);
      media.removeEventListener('canplay', onCanPlay);
      media.removeEventListener('timeupdate', onTimeUpdate);
      media.removeEventListener('ended', onEnded);
      media.removeEventListener('error', onError);
    };
  }, [autoplay, currentTrack, playNext, repeatMode]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      const media = mediaRef.current;

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          togglePlayPause();
          break;
        case 'ArrowRight':
          if (media) {
            e.preventDefault();
            media.currentTime = Math.min(media.duration || 0, media.currentTime + 5);
          }
          break;
        case 'ArrowLeft':
          if (media) {
            e.preventDefault();
            media.currentTime = Math.max(0, media.currentTime - 5);
          }
          break;
        case 'ArrowUp':
          if (media) {
            e.preventDefault();
            const nextVol = Math.min(1, media.volume + 0.05);
            media.volume = nextVol;
            setVolume(nextVol);
          }
          break;
        case 'ArrowDown':
          if (media) {
            e.preventDefault();
            const nextVol = Math.max(0, media.volume - 0.05);
            media.volume = nextVol;
            setVolume(nextVol);
          }
          break;
        case 'KeyF':
          e.preventDefault();
          if (!document.fullscreenElement) {
            stageRef.current?.requestFullscreen().catch(() => {});
          } else {
            document.exitFullscreen().catch(() => {});
          }
          break;
        case 'KeyN':
          e.preventDefault();
          playNext();
          break;
        case 'KeyP':
          e.preventDefault();
          playPrev();
          break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [playNext, playPrev, togglePlayPause]);

  // Repo Scanning
  const saveHistoryEntry = useCallback((entry: RepoHistoryEntry) => {
    setRepoHistory((prev) => {
      const filtered = prev.filter(
        (h) =>
          !(
            h.repo === entry.repo &&
            h.branch === entry.branch &&
            h.path === entry.path &&
            (h.releaseTag || '') === (entry.releaseTag || '')
          )
      );
      const next = [entry, ...filtered].slice(0, 6);
      safeStorageSet(STORAGE_KEYS.REPO_HISTORY, JSON.stringify(next));
      return next;
    });
  }, []);

  const runRepoScan = useCallback(
    async (owner: string, repo: string, branch: string, path: string, releaseTag?: string) => {
      setIsScanning(true);
      try {
        const cleanTag = releaseTag ? normalizeReleaseTag(releaseTag) : '';
        const result = await scanGitHubRepoMedia({
          owner,
          repo,
          branch,
          path,
          releaseTag: cleanTag || undefined,
          recursive,
          token: githubToken,
          authScheme: githubAuthScheme,
        });

        if (result.items.length === 0) {
          addToast('Không tìm thấy tệp video/nhạc hỗ trợ trong kho lưu trữ hoặc Releases.', 'warning');
          return;
        }

        setPlaylist(result.items);
        setSelectedReleaseTag('');
        setSourceLabel(
          result.releaseTag
            ? `Nguồn: ${owner}/${repo} · Release ${result.releaseTag}`
            : `Nguồn: ${owner}/${repo} (${result.branch})`
        );
        saveHistoryEntry({
          repo: `${owner}/${repo}`,
          branch: result.branch,
          path: path.trim().replace(/^\/+|\/+$/g, ''),
          ...(result.releaseTag ? { releaseTag: result.releaseTag } : {}),
        });
        addToast(
          result.releaseTag
            ? `Đã tìm thấy ${result.items.length} tệp trong Release "${result.releaseTag}" của ${owner}/${repo}!`
            : `Đã tìm thấy ${result.items.length} tệp media từ ${owner}/${repo}!`,
          'success'
        );
        await loadTrack(0, result.items, true);
      } catch (err) {
        const requiresAuth = (err as Error & { requiresAuth?: boolean })?.requiresAuth;
        const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi kết nối GitHub.';
        if (requiresAuth) {
          setLoginError(msg);
          setIsLoginOpen(true);
        }
        addToast(msg, 'error');
      } finally {
        setIsScanning(false);
      }
    },
    [addToast, githubAuthScheme, githubToken, loadTrack, recursive, saveHistoryEntry]
  );

  const handleScanSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseGitHubInput(repoInput);
    if (!parsed) {
      addToast('Vui lòng nhập đúng định dạng owner/repo hoặc URL GitHub.', 'warning');
      return;
    }

    const effectiveTag = parsed.releaseTag || normalizeReleaseTag(releaseTagInput);
    const effectiveBranch = parsed.branch || branchInput.trim() || 'main';
    const effectivePath = parsed.path !== undefined ? parsed.path : pathInput;

    if (parsed.releaseTag) {
      setRepoInput(`${parsed.owner}/${parsed.repo}`);
      setReleaseTagInput(parsed.releaseTag);
    }
    if (parsed.branch) {
      setBranchInput(parsed.branch);
    }
    if (parsed.path !== undefined) {
      setPathInput(parsed.path);
    }

    void runRepoScan(parsed.owner, parsed.repo, effectiveBranch, effectivePath, effectiveTag);
  };

  // Favorites
  const toggleFavorite = useCallback(
    (url: string) => {
      setFavorites((prev) => {
        const exists = prev.includes(url);
        const next = exists ? prev.filter((u) => u !== url) : [...prev, url];
        safeStorageSet(STORAGE_KEYS.FAVORITES, JSON.stringify(next));
        addToast(
          exists ? 'Đã xóa khỏi danh sách yêu thích.' : 'Đã thêm vào danh sách yêu thích!',
          exists ? 'info' : 'success'
        );
        return next;
      });
    },
    [addToast]
  );

  // Import JSON & Raw URLs
  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = String(ev.target?.result || '');
        const items = parseJsonPlaylist(raw, 'JSON Import');
        setPlaylist(items);
        setSourceLabel(`Nguồn: ${file.name}`);
        setIsSourceOpen(false);
        addToast(`Đã nhập ${items.length} tệp từ JSON!`, 'success');
        void loadTrack(0, items, false);
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Lỗi đọc tệp JSON.', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleImportRawUrls = (rawText: string) => {
    const items = parseRawUrls(rawText);
    if (items.length === 0) {
      addToast('Vui lòng dán ít nhất 1 đường dẫn.', 'warning');
      return;
    }
    setPlaylist(items);
    setSourceLabel('Nguồn: URL Thủ công');
    setIsSourceOpen(false);
    addToast(`Đã nạp ${items.length} đường dẫn!`, 'success');
    void loadTrack(0, items, false);
  };

  const handleAddLocalFiles = (files: File[]) => {
    const descriptors = files.map((file) => {
      const objectUrl = URL.createObjectURL(file);
      localBlobUrlsRef.current.push(objectUrl);
      return {
        name: file.name,
        size: file.size,
        objectUrl,
      };
    });

    const { tracks, skipped } = createLocalMediaTracks(descriptors);
    if (skipped.length > 0) {
      addToast(`Bỏ qua ${skipped.length} tệp không phải video/nhạc được hỗ trợ.`, 'warning');
    }
    if (tracks.length === 0) return;

    const startIdx = playlist.length;
    const nextPlaylist = [...playlist, ...tracks];
    setPlaylist(nextPlaylist);
    if (playlist.length === 0) {
      setSourceLabel('Nguồn: Tệp trên máy');
    }
    setIsSourceOpen(false);
    addToast(`Đã thêm ${tracks.length} tệp từ máy vào danh sách phát!`, 'success');
    void loadTrack(startIdx, nextPlaylist, true);
  };

  const handleCancelUpload = useCallback(async () => {
    uploadAbortRef.current?.abort();
    const uploadIds = Array.from(activeUploadIdsRef.current);
    activeUploadIdsRef.current.clear();
    if (uploadIds.length > 0) {
      await fetch('/api/github/upload/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uploadIds }),
      }).catch(() => {});
    }
    setIsUploading(false);
    setUploadProgressText(null);
    setUploadPercent(null);
    addToast('Đã hủy tải lên.', 'info');
  }, [addToast]);

  const handleUploadToGitHub = async (params: {
    files: File[];
    owner: string;
    repo: string;
    branch: string;
    path: string;
    releaseTag: string;
    mode: 'auto' | 'contents' | 'release';
    onFileUploaded?: (file: File) => void;
  }): Promise<boolean> => {
    const { files, owner, repo, branch, path, releaseTag, mode, onFileUploaded } = params;
    const cleanTag = normalizeReleaseTag(releaseTag) || 'media-uploads';
    const ac = new AbortController();
    uploadAbortRef.current = ac;
    activeUploadIdsRef.current.clear();
    setIsUploading(true);
    setUploadError(null);
    setUploadPercent(0);
    const uploadedTracks: MediaTrack[] = [];

    const parseJsonSafe = async (res: Response) => {
      try {
        return (await res.json()) as {
          ok?: boolean;
          prepareId?: string;
          uploadId?: string;
          chunkSize?: number;
          status?: 'receiving' | 'processing' | 'done' | 'error' | 'cancelled';
          stage?: string;
          githubBytesSent?: number;
          totalBytes?: number;
          track?: MediaTrack;
          error?: string;
        };
      } catch {
        return {};
      }
    };

    const itemStates: BatchUploadItemState[] = files.map((f) => ({
      totalBytes: Math.max(1, f.size),
      serverBytes: 0,
      githubBytes: 0,
      done: false,
    }));

    const speedSamples: Array<{ t: number; bytes: number }> = [];
    let lastUiUpdate = 0;

    const refreshBatchProgress = (activeLabel?: string, force = false) => {
      if (ac.signal.aborted) return;
      const now = Date.now();
      if (!force && now - lastUiUpdate < 160) return;
      lastUiUpdate = now;

      const summary = summarizeBatchProgress(itemStates);
      let combinedTransferred = 0;
      for (const st of itemStates) {
        combinedTransferred += st.done ? st.totalBytes * 2 : st.serverBytes + st.githubBytes;
      }

      speedSamples.push({ t: now, bytes: combinedTransferred });
      while (speedSamples.length > 1 && now - speedSamples[0].t > 3000) {
        speedSamples.shift();
      }
      let rate = 0;
      if (speedSamples.length >= 2) {
        const dt = (now - speedSamples[0].t) / 1000;
        const db = combinedTransferred - speedSamples[0].bytes;
        if (dt > 0.25 && db > 0) rate = db / dt;
      }

      setUploadPercent(summary.overallPercent);
      const rateSuffix = rate > 0 ? ` · ${formatTransferRate(rate)}` : '';
      const countText = `${summary.completedCount}/${summary.totalCount} tệp`;
      setUploadProgressText(
        activeLabel
          ? `${activeLabel} (${countText} · ${summary.overallPercent}%${rateSuffix})`
          : `Đang đẩy song song (${countText} · ${summary.overallPercent}%${rateSuffix})`
      );
    };

    const sendChunkXhr = (
      uploadId: string,
      slice: Blob,
      offset: number,
      chunkIndex: number,
      onProgress: (loaded: number) => void
    ) =>
      new Promise<{ githubBytesSent?: number }>((resolve, reject) => {
        if (ac.signal.aborted) {
          reject(new DOMException('Aborted', 'AbortError'));
          return;
        }
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/github/upload/chunk', true);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('x-upload-id', uploadId);
        xhr.setRequestHeader('x-chunk-offset', String(offset));
        xhr.setRequestHeader('x-chunk-index', String(chunkIndex));

        const onAbort = () => xhr.abort();
        ac.signal.addEventListener('abort', onAbort, { once: true });

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(ev.loaded);
        };
        xhr.onload = () => {
          ac.signal.removeEventListener('abort', onAbort);
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(slice.size);
            let githubBytesSent: number | undefined;
            try {
              const parsed = JSON.parse(xhr.responseText) as { githubBytesSent?: number };
              if (typeof parsed.githubBytesSent === 'number') {
                githubBytesSent = parsed.githubBytesSent;
              }
            } catch {
              // ignore
            }
            resolve({ githubBytesSent });
          } else {
            let errMsg = `Lỗi truyền dữ liệu (Mã ${xhr.status}).`;
            try {
              const parsed = JSON.parse(xhr.responseText) as { error?: string };
              if (parsed.error) errMsg = parsed.error;
            } catch {
              // ignore
            }
            reject(new Error(errMsg));
          }
        };
        xhr.onerror = () => {
          ac.signal.removeEventListener('abort', onAbort);
          reject(new Error('Lỗi kết nối mạng khi truyền mảnh dữ liệu.'));
        };
        xhr.onabort = () => {
          ac.signal.removeEventListener('abort', onAbort);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        xhr.send(slice);
      });

    const recordCompletedTrack = (idx: number, file: File, track: MediaTrack) => {
      itemStates[idx].serverBytes = itemStates[idx].totalBytes;
      itemStates[idx].githubBytes = itemStates[idx].totalBytes;
      itemStates[idx].done = true;
      uploadedTracks.push(track);
      onFileUploaded?.(file);
      setPlaylist((prev) => [...prev, track]);
      refreshBatchProgress(undefined, true);
    };

    try {
      setUploadProgressText(`Kiểm tra Repo & Release...`);
      const prepRes = await fetch('/api/github/upload/prepare', {
        method: 'POST',
        signal: ac.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(githubToken
            ? { 'x-github-token': githubToken, 'x-github-scheme': githubAuthScheme }
            : {}),
        },
        body: JSON.stringify({
          owner,
          repo,
          branch,
          releaseTag: cleanTag,
          mode,
        }),
      });
      const prepPayload = await parseJsonSafe(prepRes);
      if (!prepRes.ok || !prepPayload.prepareId) {
        throw new Error(
          prepPayload.error || `Không thể truy cập ${owner}/${repo} (Mã ${prepRes.status}).`
        );
      }
      const prepareId = prepPayload.prepareId;

      const activeGitHubJobs = new Set<Promise<void>>();

      const waitForGitHubSlot = async () => {
        while (activeGitHubJobs.size >= GITHUB_UPLOAD_CONCURRENCY && !ac.signal.aborted) {
          await Promise.race(activeGitHubJobs);
        }
      };

      const scheduleGitHubJob = (job: Promise<void>) => {
        activeGitHubJobs.add(job);
        const remove = () => {
          activeGitHubJobs.delete(job);
        };
        job.then(remove, remove);
      };

      const processSingleFile = async (idx: number) => {
        if (ac.signal.aborted) return;
        const file = files[idx];

        if (file.size <= CHUNK_UPLOAD_THRESHOLD) {
          await waitForGitHubSlot();
          if (ac.signal.aborted) return;

          const smallJob = (async () => {
            refreshBatchProgress(`Truyền thẳng ${file.name}`, true);
            const res = await fetch('/api/github/upload', {
              method: 'POST',
              signal: ac.signal,
              headers: {
                'Content-Type': 'application/octet-stream',
                'x-github-owner': owner,
                'x-github-repo': repo,
                'x-github-branch': branch,
                'x-github-path': encodeURIComponent(path),
                'x-file-name': encodeURIComponent(file.name),
                'x-release-tag': encodeURIComponent(cleanTag),
                'x-upload-mode': mode,
                ...(githubToken
                  ? { 'x-github-token': githubToken, 'x-github-scheme': githubAuthScheme }
                  : {}),
              },
              body: file,
            });
            const payload = await parseJsonSafe(res);
            if (!res.ok || !payload.track) {
              throw new Error(
                payload.error || `Tải lên "${file.name}" thất bại (Mã ${res.status}).`
              );
            }
            recordCompletedTrack(idx, file, payload.track);
          })();
          scheduleGitHubJob(smallJob);
          return;
        }

        // Bound in-flight GitHub streams so browser & relay stay saturated without saturating memory
        await waitForGitHubSlot();
        if (ac.signal.aborted) return;

        const initialChunkCount = buildChunkRanges(file.size, UPLOAD_CHUNK_SIZE).length;
        refreshBatchProgress(`Khởi tạo luồng ${file.name}`, true);
        const initRes = await fetch('/api/github/upload/init', {
          method: 'POST',
          signal: ac.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(githubToken
              ? { 'x-github-token': githubToken, 'x-github-scheme': githubAuthScheme }
              : {}),
          },
          body: JSON.stringify({
            owner,
            repo,
            branch,
            path,
            fileName: file.name,
            releaseTag: cleanTag,
            mode,
            prepareId,
            totalBytes: file.size,
            totalChunks: initialChunkCount,
          }),
        });
        const initPayload = await parseJsonSafe(initRes);
        if (!initRes.ok || !initPayload.uploadId) {
          throw new Error(
            initPayload.error ||
              `Không thể khởi tạo tải lên "${file.name}" (Mã ${initRes.status}).`
          );
        }

        const uploadId = initPayload.uploadId;
        activeUploadIdsRef.current.add(uploadId);
        const chunkSize = initPayload.chunkSize || UPLOAD_CHUNK_SIZE;
        const ranges = buildChunkRanges(file.size, chunkSize);
        const chunkLoaded = new Array<number>(ranges.length).fill(0);

        let nextRangeIdx = 0;
        const uploadChunkWorker = async () => {
          while (!ac.signal.aborted) {
            const myIdx = nextRangeIdx;
            nextRangeIdx += 1;
            if (myIdx >= ranges.length) return;
            const range = ranges[myIdx];
            const slice = file.slice(range.start, range.end);

            let lastErr: unknown;
            for (let attempt = 0; attempt < 3; attempt++) {
              if (ac.signal.aborted) return;
              try {
                const chunkAck = await sendChunkXhr(uploadId, slice, range.start, range.index, (loaded) => {
                  chunkLoaded[myIdx] = Math.min(slice.size, loaded);
                  let sum = 0;
                  for (let k = 0; k < chunkLoaded.length; k++) sum += chunkLoaded[k];
                  itemStates[idx].serverBytes = sum;
                  refreshBatchProgress(`Truyền thẳng lên GitHub (${CHUNK_UPLOAD_CONCURRENCY} luồng)`);
                });
                if (typeof chunkAck.githubBytesSent === 'number') {
                  itemStates[idx].githubBytes = Math.max(
                    itemStates[idx].githubBytes,
                    chunkAck.githubBytesSent
                  );
                  refreshBatchProgress(`Truyền thẳng lên GitHub (${CHUNK_UPLOAD_CONCURRENCY} luồng)`);
                }
                lastErr = null;
                break;
              } catch (err) {
                lastErr = err;
                if (ac.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
                  throw err;
                }
                chunkLoaded[myIdx] = 0;
                await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
              }
            }
            if (lastErr) throw lastErr;
          }
        };

        const workerCount = Math.min(CHUNK_UPLOAD_CONCURRENCY, ranges.length);
        await Promise.all(Array.from({ length: workerCount }, () => uploadChunkWorker()));

        if (ac.signal.aborted) return;
        itemStates[idx].serverBytes = itemStates[idx].totalBytes;
        refreshBatchProgress(`Hoàn tất đẩy lên GitHub`, true);

        const completeRes = await fetch('/api/github/upload/complete', {
          method: 'POST',
          signal: ac.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadId }),
        });
        const completePayload = await parseJsonSafe(completeRes);
        if (!completeRes.ok) {
          throw new Error(
            completePayload.error ||
              `Hoàn tất tải lên "${file.name}" thất bại (Mã ${completeRes.status}).`
          );
        }

        if (completePayload.track) {
          activeUploadIdsRef.current.delete(uploadId);
          recordCompletedTrack(idx, file, completePayload.track);
        } else {
          const pollJob = (async () => {
            try {
              while (!ac.signal.aborted) {
                await new Promise((r) => setTimeout(r, 450));
                if (ac.signal.aborted) return;
                const statusRes = await fetch(
                  `/api/github/upload/status/${encodeURIComponent(uploadId)}`,
                  { signal: ac.signal }
                );
                const statusPayload = await parseJsonSafe(statusRes);
                if (!statusRes.ok || statusPayload.status === 'error') {
                  throw new Error(
                    statusPayload.error || `Đẩy "${file.name}" lên GitHub thất bại.`
                  );
                }
                if (statusPayload.status === 'cancelled') {
                  return;
                }
                if (statusPayload.status === 'done' && statusPayload.track) {
                  recordCompletedTrack(idx, file, statusPayload.track);
                  return;
                }
                itemStates[idx].githubBytes = Math.max(
                  itemStates[idx].githubBytes,
                  statusPayload.githubBytesSent || 0
                );
                refreshBatchProgress(`Đẩy song song lên GitHub`);
              }
            } finally {
              activeUploadIdsRef.current.delete(uploadId);
            }
          })();
          scheduleGitHubJob(pollJob);
        }
      };

      let nextFileIdx = 0;
      const fileWorkerCount = Math.min(FILE_UPLOAD_CONCURRENCY, files.length);
      const fileWorkers = Array.from({ length: fileWorkerCount }, async () => {
        while (!ac.signal.aborted) {
          const myFileIdx = nextFileIdx;
          nextFileIdx += 1;
          if (myFileIdx >= files.length) return;
          await processSingleFile(myFileIdx);
        }
      });

      await Promise.all(fileWorkers);

      while (activeGitHubJobs.size > 0 && !ac.signal.aborted) {
        await Promise.all(Array.from(activeGitHubJobs));
      }

      if (ac.signal.aborted || uploadedTracks.length === 0) {
        return false;
      }

      const hasReleaseUpload = uploadedTracks.some((t) => Boolean(t.releaseTag));
      setRepoInput(`${owner}/${repo}`);
      setBranchInput(branch);
      setPathInput(path);
      if (hasReleaseUpload) {
        setReleaseTagInput(cleanTag);
        setSelectedReleaseTag('');
        setSourceLabel(`Nguồn: ${owner}/${repo} · Release ${cleanTag}`);
      } else {
        setSourceLabel(`Nguồn: ${owner}/${repo} (${branch})`);
      }
      setIsSourceOpen(false);
      addToast(
        hasReleaseUpload
          ? `Đã tải lên ${uploadedTracks.length} tệp vào Release "${cleanTag}" của ${owner}/${repo}!`
          : `Đã tải lên ${uploadedTracks.length} tệp vào ${owner}/${repo}!`,
        'success'
      );
      if (currentIndex === -1 && uploadedTracks.length > 0) {
        void loadTrack(0, uploadedTracks, true);
      }
      return true;
    } catch (err) {
      ac.abort();
      const pendingIds = Array.from(activeUploadIdsRef.current);
      activeUploadIdsRef.current.clear();
      if (pendingIds.length > 0) {
        void fetch('/api/github/upload/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uploadIds: pendingIds }),
        }).catch(() => {});
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        return false;
      }
      const msg = err instanceof Error ? err.message : 'Lỗi khi tải tệp lên GitHub.';
      setUploadError(msg);
      addToast(msg, 'error');
      return false;
    } finally {
      uploadAbortRef.current = null;
      activeUploadIdsRef.current.clear();
      setIsUploading(false);
      setUploadProgressText(null);
      setUploadPercent(null);
    }
  };

  // Player utility handlers
  const handleEqPresetChange = (preset: EqPreset) => {
    initWebAudio();
    setEqPreset(preset);
    const [b, m, t] = getEqualizerPresetGains(preset);
    setEqBass(b);
    setEqMid(m);
    setEqTreble(t);
    if (eqBassNodeRef.current) eqBassNodeRef.current.gain.value = b;
    if (eqMidNodeRef.current) eqMidNodeRef.current.gain.value = m;
    if (eqTrebleNodeRef.current) eqTrebleNodeRef.current.gain.value = t;
    addToast(`Equalizer: ${preset.toUpperCase()}`, 'info');
  };

  const handleEqBandChange = (band: 'bass' | 'mid' | 'treble', val: number) => {
    initWebAudio();
    if (band === 'bass') {
      setEqBass(val);
      if (eqBassNodeRef.current) eqBassNodeRef.current.gain.value = val;
    } else if (band === 'mid') {
      setEqMid(val);
      if (eqMidNodeRef.current) eqMidNodeRef.current.gain.value = val;
    } else {
      setEqTreble(val);
      if (eqTrebleNodeRef.current) eqTrebleNodeRef.current.gain.value = val;
    }
  };

  const handleCopyUrl = () => {
    if (!currentTrack) return;
    navigator.clipboard?.writeText(currentTrack.url).then(
      () => addToast('Đã sao chép liên kết!', 'success'),
      () => addToast('Không thể sao chép liên kết.', 'warning')
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0F17] text-slate-100">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <Header
        user={githubUser}
        savedAccountsCount={savedAccounts.length}
        isRestoringAuth={isRestoringAuth}
        onOpenSource={() => setIsSourceOpen(true)}
        onOpenRepos={() => {
          setIsReposOpen(true);
          if (userRepos.length === 0 && githubToken) {
            void loadUserRepos(githubToken, githubAuthScheme);
          }
        }}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenLogin={() => {
          setLoginError(null);
          setIsLoginOpen(true);
        }}
        onLogout={() => void handleLogout()}
      />

      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 xl:grid-cols-12">
        <section className="flex flex-col gap-5 xl:col-span-8">
          <RepoScannerBar
            repoInput={repoInput}
            branchInput={branchInput}
            pathInput={pathInput}
            releaseTagInput={releaseTagInput}
            recursive={recursive}
            isScanning={isScanning}
            isLoggedIn={Boolean(githubUser)}
            repoHistory={repoHistory}
            onRepoChange={setRepoInput}
            onBranchChange={setBranchInput}
            onPathChange={setPathInput}
            onReleaseTagChange={setReleaseTagInput}
            onRecursiveChange={setRecursive}
            onSubmit={handleScanSubmit}
            onOpenMyRepos={() => {
              setIsReposOpen(true);
              if (userRepos.length === 0 && githubToken) {
                void loadUserRepos(githubToken, githubAuthScheme);
              }
            }}
            onSelectHistory={(entry) => {
              setRepoInput(entry.repo);
              setBranchInput(entry.branch || 'main');
              setPathInput(entry.path || '');
              setReleaseTagInput(entry.releaseTag || '');
              const parsed = parseGitHubInput(entry.repo);
              if (parsed) {
                void runRepoScan(
                  parsed.owner,
                  parsed.repo,
                  entry.branch || 'main',
                  entry.path || '',
                  entry.releaseTag
                );
              }
            }}
            onClearHistory={() => {
              setRepoHistory([]);
              safeStorageRemove(STORAGE_KEYS.REPO_HISTORY);
            }}
          />

          <PlayerStage
            stageRef={stageRef}
            mediaRef={mediaRef}
            canvasRef={canvasRef}
            currentTrack={currentTrack}
            isPlaying={isPlaying}
            isLoading={isLoadingMedia}
            loadingText={loadingText}
            blockedMessage={blockedMessage}
            onTogglePlayPause={togglePlayPause}
            onRetryTrack={() => {
              if (currentIndex >= 0) void loadTrack(currentIndex, undefined, true);
            }}
          />

          <PlayerControls
            currentTrack={currentTrack}
            isFavorite={Boolean(currentTrack && favorites.includes(currentTrack.url))}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            volume={volume}
            isMuted={isMuted}
            playbackRate={playbackRate}
            eqPreset={eqPreset}
            showEqPanel={showEqPanel}
            eqBass={eqBass}
            eqMid={eqMid}
            eqTreble={eqTreble}
            isShuffle={isShuffle}
            repeatMode={repeatMode}
            onToggleFav={() => {
              if (currentTrack) toggleFavorite(currentTrack.url);
            }}
            onCopyUrl={handleCopyUrl}
            onSeek={(pct) => {
              if (mediaRef.current && duration > 0) {
                mediaRef.current.currentTime = (pct / 100) * duration;
              }
            }}
            onTogglePlayPause={togglePlayPause}
            onPrev={playPrev}
            onNext={playNext}
            onToggleShuffle={() => {
              setIsShuffle((prev) => {
                addToast(!prev ? 'Đã bật phát ngẫu nhiên' : 'Đã tắt phát ngẫu nhiên', 'info');
                return !prev;
              });
            }}
            onCycleRepeat={() => {
              const order: RepeatMode[] = ['all', 'one', 'none'];
              const next = order[(order.indexOf(repeatMode) + 1) % order.length];
              setRepeatMode(next);
              const labels: Record<RepeatMode, string> = {
                all: 'Lặp lại danh sách',
                one: 'Lặp lại 1 bài',
                none: 'Tắt lặp lại',
              };
              addToast(labels[next], 'info');
            }}
            onVolumeChange={(val) => {
              setVolume(val);
              setIsMuted(val === 0);
              if (mediaRef.current) {
                mediaRef.current.volume = val;
                mediaRef.current.muted = val === 0;
              }
            }}
            onToggleMute={() => {
              setIsMuted((prev) => {
                const next = !prev;
                if (mediaRef.current) mediaRef.current.muted = next;
                return next;
              });
            }}
            onPlaybackRateChange={(rate) => {
              setPlaybackRate(rate);
              if (mediaRef.current) mediaRef.current.playbackRate = rate;
              addToast(`Tốc độ phát: ${rate}x`, 'info');
            }}
            onEqPresetChange={handleEqPresetChange}
            onToggleEqPanel={() => setShowEqPanel((v) => !v)}
            onEqBandChange={handleEqBandChange}
            onTogglePip={async () => {
              try {
                if (document.pictureInPictureElement) {
                  await document.exitPictureInPicture();
                } else if (mediaRef.current && document.pictureInPictureEnabled) {
                  await mediaRef.current.requestPictureInPicture();
                } else {
                  addToast('Trình duyệt không hỗ trợ PiP.', 'warning');
                }
              } catch {
                addToast('Không thể bật Picture-in-Picture.', 'warning');
              }
            }}
            onToggleFullscreen={() => {
              if (!document.fullscreenElement) {
                stageRef.current?.requestFullscreen().catch(() => {});
              } else {
                document.exitFullscreen().catch(() => {});
              }
            }}
          />
        </section>

        <div className="xl:col-span-4">
          <PlaylistSidebar
            playlist={playlist}
            currentIndex={currentIndex}
            filter={filter}
            selectedReleaseTag={selectedReleaseTag}
            searchQuery={searchQuery}
            sourceLabel={sourceLabel}
            autoplay={autoplay}
            favorites={favorites}
            isScanning={isScanning}
            onSearchChange={setSearchQuery}
            onFilterChange={setFilter}
            onReleaseTagChange={setSelectedReleaseTag}
            onAutoplayChange={setAutoplay}
            onSelectTrack={(idx) => void loadTrack(idx, undefined, true)}
            onToggleFavorite={toggleFavorite}
            onOpenSourceModal={() => setIsSourceOpen(true)}
          />
        </div>
      </main>

      <LoginModal
        isOpen={isLoginOpen}
        isAuthenticating={isAuthenticating}
        errorMessage={loginError}
        activeLogin={githubUser?.login || null}
        savedAccounts={savedAccounts}
        rememberLogin={rememberLogin}
        autoLogin={autoLogin}
        onRememberLoginChange={handleRememberLoginChange}
        onAutoLoginChange={handleAutoLoginChange}
        onClose={() => setIsLoginOpen(false)}
        onSubmitToken={(token, remember) => void authenticateWithToken(token, remember)}
        onSelectSavedAccount={(acc) => void handleSelectSavedAccount(acc)}
        onRemoveSavedAccount={(login) => void handleRemoveSavedAccount(login)}
      />

      <ReposModal
        isOpen={isReposOpen}
        repos={userRepos}
        isLoading={isLoadingRepos}
        errorMessage={reposError}
        onClose={() => setIsReposOpen(false)}
        onRefresh={() => {
          if (githubToken) void loadUserRepos(githubToken, githubAuthScheme);
        }}
        onSelectRepo={(repo) => {
          setRepoInput(repo.full_name);
          setBranchInput(repo.default_branch || 'main');
          setPathInput('');
          setReleaseTagInput('');
          setIsReposOpen(false);
          void runRepoScan(repo.owner.login, repo.name, repo.default_branch || 'main', '');
        }}
      />

      <SourceModal
        isOpen={isSourceOpen}
        isLoggedIn={Boolean(githubUser)}
        defaultRepo={repoInput}
        defaultBranch={branchInput}
        defaultPath={pathInput}
        defaultReleaseTag={releaseTagInput}
        isUploading={isUploading}
        uploadProgressText={uploadProgressText}
        uploadPercent={uploadPercent}
        uploadError={uploadError}
        onClose={() => {
          setUploadError(null);
          setIsSourceOpen(false);
        }}
        onOpenLogin={() => {
          setUploadError(null);
          setIsSourceOpen(false);
          setLoginError(null);
          setIsLoginOpen(true);
        }}
        onFetchRepoReleases={(owner, repo) =>
          fetchRepoReleasesApi(owner, repo, githubToken, githubAuthScheme)
        }
        onAddLocalFiles={handleAddLocalFiles}
        onUploadToGitHub={handleUploadToGitHub}
        onCancelUpload={() => void handleCancelUpload()}
        onImportJsonFile={handleImportJsonFile}
        onImportRawUrls={handleImportRawUrls}
      />

      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
    </div>
  );
}
