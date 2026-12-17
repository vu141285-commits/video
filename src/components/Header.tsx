import { CheckCircle2, FolderGit2, Keyboard, LogIn, LogOut, PlaySquare, Upload } from 'lucide-react';
import type { GitHubUser } from '../types/media';

interface HeaderProps {
  user: GitHubUser | null;
  savedAccountsCount: number;
  isRestoringAuth: boolean;
  onOpenSource: () => void;
  onOpenRepos: () => void;
  onOpenShortcuts: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

export function Header({
  user,
  savedAccountsCount,
  isRestoringAuth,
  onOpenSource,
  onOpenRepos,
  onOpenShortcuts,
  onOpenLogin,
  onLogout,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B0F17]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
        {/* Zone 1: Brand wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500 text-slate-950">
            <PlaySquare className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            GitStream MV
          </span>
        </div>

        {/* Zone 2: Clean single-line navigation links/actions */}
        <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <button
            type="button"
            onClick={onOpenSource}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-cyan-400" />
            <span>Nguồn JSON / URL</span>
          </button>
          {user && (
            <button
              type="button"
              onClick={onOpenRepos}
              className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderGit2 className="h-4 w-4 text-cyan-400" />
              <span>Kho lưu trữ</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Keyboard className="h-4 w-4 text-slate-400" />
            <span>Phím tắt</span>
          </button>
        </nav>

        {/* Zone 3: Auth & Saved Login Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Mobile quick access button */}
          <button
            type="button"
            onClick={onOpenSource}
            aria-label="Nhập nguồn Media"
            className="md:hidden rounded-lg border border-slate-800 bg-[#121824] p-2 text-slate-300 hover:text-white transition-colors"
          >
            <Upload className="h-4 w-4 text-cyan-400" />
          </button>

          {user ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#121824] p-1 pl-2">
              <button
                type="button"
                onClick={onOpenLogin}
                title="Quản lý tài khoản đã lưu"
                className="flex items-center gap-2 pr-1 text-left hover:text-cyan-300 transition-colors cursor-pointer"
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.name || user.login}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-md border border-slate-700 object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-800 text-xs font-bold text-cyan-300 shrink-0">
                    {user.login.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="hidden sm:inline max-w-[130px] truncate text-xs font-semibold text-slate-100 whitespace-nowrap">
                  {user.name || user.login}
                </span>
                <CheckCircle2 className="hidden sm:inline h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenRepos}
                className="md:hidden rounded-md px-2 py-1.5 text-xs font-medium text-cyan-300 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Repo
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Đăng xuất GitHub"
                title="Đăng xuất phiên hiện tại"
                className="rounded-md border border-slate-800 bg-[#0B0F17] p-1.5 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              disabled={isRestoringAuth}
              className="flex items-center gap-1.5 sm:gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span className="sm:hidden">
                {isRestoringAuth
                  ? 'Đang tải...'
                  : savedAccountsCount > 0
                    ? `Đã lưu (${savedAccountsCount})`
                    : 'Đăng nhập'}
              </span>
              <span className="hidden sm:inline">
                {isRestoringAuth
                  ? 'Đang khôi phục...'
                  : savedAccountsCount > 0
                    ? `Đăng nhập (${savedAccountsCount} đã lưu)`
                    : 'Đăng nhập GitHub'}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
