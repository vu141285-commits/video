import { Download, ExternalLink, Loader2, Lock, Music, Pause, Play, RotateCw } from 'lucide-react';
import type { RefObject } from 'react';
import type { MediaTrack } from '../types/media';
import { extractRepoSlugFromSource, formatBytes } from '../utils/media';
import { buildTrackDownloadUrl } from '../utils/upload';

interface PlayerStageProps {
  stageRef: RefObject<HTMLDivElement | null>;
  mediaRef: RefObject<HTMLVideoElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  currentTrack: MediaTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  loadingText: string;
  blockedMessage: string | null;
  onTogglePlayPause: () => void;
  onRetryTrack: () => void;
}

export function PlayerStage({
  stageRef,
  mediaRef,
  canvasRef,
  currentTrack,
  isPlaying,
  isLoading,
  loadingText,
  blockedMessage,
  onTogglePlayPause,
  onRetryTrack,
}: PlayerStageProps) {
  const isAudio = currentTrack?.type === 'audio';
  const repoSlug = currentTrack ? extractRepoSlugFromSource(currentTrack.source) : null;
  const releasesUrl = repoSlug ? `https://github.com/${repoSlug}/releases` : currentTrack?.url || '#';

  return (
    <div
      ref={stageRef}
      data-testid="player-stage"
      className="group relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black"
    >
      <video
        ref={mediaRef}
        className="h-full w-full bg-black object-contain"
        controls
        playsInline
        preload="metadata"
      />

      {/* Audio Mode Overlay */}
      {isAudio && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0B0F17] p-6">
          <div
            className={`relative flex h-32 w-32 sm:h-40 sm:w-40 items-center justify-center rounded-full border-4 border-slate-700 bg-slate-900 vinyl-spin ${
              isPlaying ? '' : 'vinyl-paused'
            }`}
          >
            <div className="absolute inset-3 rounded-full border border-white/10" />
            <div className="absolute inset-7 rounded-full border border-white/10" />
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-cyan-500 text-slate-950">
              <Music className="h-6 w-6" />
            </div>
          </div>

          <div className="mt-4 max-w-lg text-center">
            <p className="truncate font-display text-base sm:text-lg font-bold text-white">
              {currentTrack?.name || 'Chưa chọn bài hát'}
            </p>
            <p className="mt-1 text-xs text-slate-400">Chế độ âm thanh · Audio Visualizer</p>
          </div>

          <canvas ref={canvasRef} className="mt-4 h-16 sm:h-20 w-full max-w-xl rounded-lg" />
        </div>
      )}

      {/* Empty Stage Hint */}
      {!currentTrack && !isLoading && !blockedMessage && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#0B0F17]/95 p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#121824] text-cyan-400">
            <Play className="h-5 w-5 ml-0.5" />
          </div>
          <p className="mt-3 font-display text-sm sm:text-base font-semibold text-slate-100">
            Sẵn sàng phát Video &amp; Nhạc từ GitHub
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-400">
            Nhập kho lưu trữ GitHub ở trên để quét tệp media, hoặc mở Tải file lên để phát từ máy và lưu lên GitHub.
          </p>
        </div>
      )}

      {/* Loading Spinner */}
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 px-4 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-cyan-400" />
          <p className="mt-3 text-xs sm:text-sm font-medium text-slate-200">{loadingText}</p>
        </div>
      )}

      {/* Blocked / Fallback Box */}
      {blockedMessage && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-y-auto bg-[#0B0F17]/95 px-4 py-4 sm:px-6 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-300">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="font-display text-sm sm:text-base font-bold text-white">
            Không thể phát trực tiếp tệp này ({currentTrack ? formatBytes(currentTrack.size) : ''})
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">{blockedMessage}</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {currentTrack?.url && (
              <>
                <a
                  href={buildTrackDownloadUrl(currentTrack)}
                  download={currentTrack.name}
                  className="flex items-center gap-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải về máy</span>
                </a>
                <a
                  href={currentTrack.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-cyan-300 transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Mở ở Tab mới</span>
                </a>
              </>
            )}
            <a
              href={releasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors"
            >
              <span>Mở trang Release</span>
            </a>
            <button
              type="button"
              onClick={onRetryTrack}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Thử phát lại</span>
            </button>
          </div>
        </div>
      )}

      {/* Center Play Overlay */}
      {currentTrack && !blockedMessage && (
        <button
          type="button"
          onClick={onTogglePlayPause}
          aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
          className="absolute inset-0 z-10 m-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
        >
          {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 ml-0.5" />}
        </button>
      )}
    </div>
  );
}
