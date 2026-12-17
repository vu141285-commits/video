import { ChevronRight, FolderGit2, Globe, Loader2, Lock, RefreshCw, Search, X } from 'lucide-react';
import { useState } from 'react';
import type { GitHubRepo } from '../types/media';

interface ReposModalProps {
  isOpen: boolean;
  repos: GitHubRepo[];
  isLoading: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onSelectRepo: (repo: GitHubRepo) => void;
}

export function ReposModal({
  isOpen,
  repos,
  isLoading,
  errorMessage,
  onClose,
  onRefresh,
  onSelectRepo,
}: ReposModalProps) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const q = search.trim().toLowerCase();
  const filtered = repos.filter(
    (r) =>
      r.full_name.toLowerCase().includes(q) ||
      (r.description && r.description.toLowerCase().includes(q))
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="repos-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#121824] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderGit2 className="h-5 w-5 text-cyan-400" />
            <h3 id="repos-modal-title" className="font-display text-base font-bold text-white">
              Kho lưu trữ GitHub của tôi
            </h3>
            <span className="font-mono text-xs text-slate-400 tabular-nums">({filtered.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách Repo"
            className="rounded-md p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 border-b border-slate-800 p-3">
          <div className="relative flex-1">
            <label htmlFor="search-my-repos" className="sr-only">
              Tìm kho lưu trữ
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              id="search-my-repos"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh theo tên kho lưu trữ..."
              className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-8 pr-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 px-3 py-2 text-xs font-medium text-cyan-400 transition-colors cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-xs text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-cyan-400 mb-2" />
              <span>Đang tải danh sách kho lưu trữ...</span>
            </div>
          ) : errorMessage ? (
            <div className="py-8 text-center text-xs text-rose-400">{errorMessage}</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Không tìm thấy kho lưu trữ phù hợp.
            </div>
          ) : (
            filtered.map((repo) => (
              <button
                key={repo.id}
                type="button"
                onClick={() => onSelectRepo(repo)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B0F17] hover:border-cyan-500/50 hover:bg-slate-900 p-3 text-left transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-slate-100">
                      {repo.full_name}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 shrink-0">
                      {repo.private ? (
                        <>
                          <Lock className="h-3 w-3 text-amber-400" />
                          <span className="text-amber-300">Private</span>
                        </>
                      ) : (
                        <>
                          <Globe className="h-3 w-3 text-cyan-400" />
                          <span className="text-cyan-300">Public</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {repo.description || 'Không có mô tả'} · Nhánh:{' '}
                    <span className="font-mono text-slate-300">{repo.default_branch}</span>
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
