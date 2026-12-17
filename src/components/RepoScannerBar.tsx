import { FolderGit2, FolderOpen, GitBranch, History, Loader2, Search, Tag } from 'lucide-react';
import type { FormEvent } from 'react';
import type { RepoHistoryEntry } from '../types/media';

interface RepoScannerBarProps {
  repoInput: string;
  branchInput: string;
  pathInput: string;
  releaseTagInput: string;
  recursive: boolean;
  isScanning: boolean;
  isLoggedIn: boolean;
  repoHistory: RepoHistoryEntry[];
  onRepoChange: (v: string) => void;
  onBranchChange: (v: string) => void;
  onPathChange: (v: string) => void;
  onReleaseTagChange: (v: string) => void;
  onRecursiveChange: (v: boolean) => void;
  onSubmit: (e: FormEvent) => void;
  onOpenMyRepos: () => void;
  onSelectHistory: (entry: RepoHistoryEntry) => void;
  onClearHistory: () => void;
}

export function RepoScannerBar({
  repoInput,
  branchInput,
  pathInput,
  releaseTagInput,
  recursive,
  isScanning,
  isLoggedIn,
  repoHistory,
  onRepoChange,
  onBranchChange,
  onPathChange,
  onReleaseTagChange,
  onRecursiveChange,
  onSubmit,
  onOpenMyRepos,
  onSelectHistory,
  onClearHistory,
}: RepoScannerBarProps) {
  return (
    <div className="rounded-xl border border-slate-800 bg-[#121824] p-4">
      <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <div className="md:col-span-4 relative">
          <label htmlFor="input-repo" className="sr-only">
            Kho lưu trữ GitHub (owner/repo hoặc URL Release)
          </label>
          <FolderGit2 className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            id="input-repo"
            type="text"
            value={repoInput}
            onChange={(e) => onRepoChange(e.target.value)}
            placeholder="owner/repo hoặc URL Release"
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="md:col-span-2 relative">
          <label htmlFor="input-branch" className="sr-only">
            Nhánh (Branch)
          </label>
          <GitBranch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            id="input-branch"
            type="text"
            value={branchInput}
            onChange={(e) => onBranchChange(e.target.value)}
            placeholder="Nhánh (main)"
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-8 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="md:col-span-2 relative">
          <label htmlFor="input-path" className="sr-only">
            Thư mục con
          </label>
          <FolderOpen className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            id="input-path"
            type="text"
            value={pathInput}
            onChange={(e) => onPathChange(e.target.value)}
            placeholder="Thư mục con"
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-8 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="md:col-span-2 relative">
          <label htmlFor="input-release-tag" className="sr-only">
            Tag Release
          </label>
          <Tag className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            id="input-release-tag"
            type="text"
            value={releaseTagInput}
            onChange={(e) => onReleaseTagChange(e.target.value)}
            placeholder="Tag Release"
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-8 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none transition-colors"
          />
        </div>

        <button
          type="submit"
          disabled={isScanning}
          className="md:col-span-2 flex items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {isScanning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang quét...</span>
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              <span>Quét Repo</span>
            </>
          )}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={recursive}
            onChange={(e) => onRecursiveChange(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-cyan-500"
          />
          <span>Quét đệ quy toàn bộ thư mục con</span>
        </label>

        {isLoggedIn && (
          <button
            type="button"
            onClick={onOpenMyRepos}
            className="flex items-center gap-1.5 font-medium text-cyan-400 hover:text-cyan-300 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FolderGit2 className="h-3.5 w-3.5" />
            <span>Chọn từ Repo của tôi</span>
          </button>
        )}
      </div>

      {repoHistory.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-800/80 pt-2.5 text-xs">
          <span className="flex items-center gap-1 text-slate-400 shrink-0">
            <History className="h-3.5 w-3.5" />
            <span>Gần đây:</span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {repoHistory.map((item, idx) => (
              <button
                key={`${item.repo}-${item.branch}-${item.path}-${item.releaseTag || ''}-${idx}`}
                type="button"
                onClick={() => onSelectHistory(item)}
                className="text-slate-300 hover:text-cyan-300 underline decoration-slate-700 underline-offset-4 transition-colors cursor-pointer"
              >
                {item.releaseTag
                  ? `${item.repo} · ${item.releaseTag}`
                  : item.path
                    ? `${item.repo}/${item.path}`
                    : item.repo}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClearHistory}
            className="ml-auto text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
          >
            Xóa lịch sử
          </button>
        </div>
      )}
    </div>
  );
}
