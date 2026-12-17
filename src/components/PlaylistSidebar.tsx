import { Film, Heart, ListMusic, Music, Search, Tag, Upload } from 'lucide-react';
import type { FilterMode, MediaTrack } from '../types/media';
import { formatBytes } from '../utils/media';

interface PlaylistSidebarProps {
  playlist: MediaTrack[];
  currentIndex: number;
  filter: FilterMode;
  selectedReleaseTag: string;
  searchQuery: string;
  sourceLabel: string;
  autoplay: boolean;
  favorites: string[];
  isScanning: boolean;
  onSearchChange: (q: string) => void;
  onFilterChange: (f: FilterMode) => void;
  onReleaseTagChange: (tag: string) => void;
  onAutoplayChange: (v: boolean) => void;
  onSelectTrack: (idx: number) => void;
  onToggleFavorite: (url: string) => void;
  onOpenSourceModal: () => void;
}

export function PlaylistSidebar({
  playlist,
  currentIndex,
  filter,
  selectedReleaseTag,
  searchQuery,
  sourceLabel,
  autoplay,
  favorites,
  isScanning,
  onSearchChange,
  onFilterChange,
  onReleaseTagChange,
  onAutoplayChange,
  onSelectTrack,
  onToggleFavorite,
  onOpenSourceModal,
}: PlaylistSidebarProps) {
  const releaseTags = Array.from(
    new Set(playlist.map((item) => item.releaseTag).filter((t): t is string => Boolean(t)))
  );

  const query = searchQuery.toLowerCase();
  const filtered = playlist
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (filter === 'video' && item.type !== 'video') return false;
      if (filter === 'audio' && item.type !== 'audio') return false;
      if (filter === 'fav' && !favorites.includes(item.url)) return false;
      if (selectedReleaseTag && item.releaseTag !== selectedReleaseTag) return false;
      if (query && !item.name.toLowerCase().includes(query)) return false;
      return true;
    });

  const tabs: Array<{ id: FilterMode; label: string }> = [
    { id: 'all', label: 'Tất cả' },
    { id: 'video', label: 'Video' },
    { id: 'audio', label: 'Nhạc' },
    { id: 'fav', label: 'Đã thích' },
  ];

  return (
    <aside className="flex h-[580px] xl:h-[calc(100vh-6.5rem)] xl:sticky xl:top-20 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#121824]">
      <div className="flex flex-col gap-3 border-b border-slate-800 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ListMusic className="h-4 w-4 text-cyan-400 shrink-0" />
            <h2 className="truncate font-display text-sm sm:text-base font-bold text-white">
              Danh sách phát
            </h2>
          </div>
          <span
            data-testid="playlist-count"
            className="font-mono text-xs text-cyan-300 tabular-nums shrink-0"
          >
            {filtered.length} tệp
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="truncate text-slate-400">{sourceLabel}</span>
          <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer select-none shrink-0">
            <input
              type="checkbox"
              checked={autoplay}
              onChange={(e) => onAutoplayChange(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-cyan-500"
            />
            <span>Tự động chuyển bài</span>
          </label>
        </div>

        <div className="relative">
          <label htmlFor="search-playlist" className="sr-only">
            Tìm tên video hoặc bài hát
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            id="search-playlist"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Tìm tên video hoặc bài hát..."
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-8 pr-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-[#0B0F17] p-1 text-xs font-medium">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`rounded-md py-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {releaseTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <Tag className="h-3 w-3 text-slate-400 shrink-0" />
            <button
              type="button"
              onClick={() => onReleaseTagChange('')}
              className={`rounded-md border px-2 py-0.5 transition-colors cursor-pointer ${
                selectedReleaseTag === ''
                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300 font-semibold'
                  : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-white'
              }`}
            >
              Tất cả Tag
            </button>
            {releaseTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onReleaseTagChange(tag)}
                className={`rounded-md border px-2 py-0.5 font-mono transition-colors cursor-pointer ${
                  selectedReleaseTag === tag
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300 font-semibold'
                    : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:border-slate-600'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2" data-testid="playlist-items">
        {isScanning ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-14 animate-pulse rounded-lg border border-slate-800 bg-[#0B0F17]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
            <p className="text-sm font-medium text-slate-300">
              {playlist.length === 0
                ? 'Danh sách phát đang trống'
                : 'Không có tệp nào khớp bộ lọc'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {playlist.length === 0
                ? 'Quét kho lưu trữ GitHub hoặc nhập danh sách JSON / URL thủ công.'
                : 'Thử thay đổi từ khóa tìm kiếm hoặc tab lọc khác.'}
            </p>
            {playlist.length === 0 && (
              <button
                type="button"
                onClick={onOpenSourceModal}
                className="mt-4 flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-cyan-300 transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Tải file lên / Nhập URL</span>
              </button>
            )}
          </div>
        ) : (
          filtered.map(({ item, idx }) => {
            const isActive = idx === currentIndex;
            const isFav = favorites.includes(item.url);

            return (
              <div
                key={item.id}
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 transition-colors ${
                  isActive
                    ? 'border-cyan-500/60 bg-cyan-500/10'
                    : 'border-slate-800/90 bg-[#0B0F17] hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTrack(idx)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-800 bg-[#121824]">
                    {isActive ? (
                      <div className="flex h-4 w-5 items-end justify-center gap-0.5" aria-hidden="true">
                        <span className="w-1 rounded-full bg-cyan-400 eq-bar-1" />
                        <span className="w-1 rounded-full bg-cyan-300 eq-bar-2" />
                        <span className="w-1 rounded-full bg-cyan-400 eq-bar-3" />
                      </div>
                    ) : item.type === 'video' ? (
                      <Film className="h-4 w-4 text-cyan-400" />
                    ) : (
                      <Music className="h-4 w-4 text-cyan-300" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-xs sm:text-sm font-medium ${
                        isActive ? 'text-cyan-300' : 'text-slate-100'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      <span className="font-mono">{item.ext}</span>
                      {item.releaseTag ? (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono text-cyan-300/90">{item.releaseTag}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">{formatBytes(item.size)}</span>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFavorite(item.url)}
                  aria-label={`Yêu thích ${item.name}`}
                  className="shrink-0 rounded-md p-2 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
