import {
  Download,
  ExternalLink,
  Heart,
  Link2,
  Maximize,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { EqPreset, MediaTrack, RepeatMode } from '../types/media';
import { formatBytes, formatTime } from '../utils/media';
import { buildTrackDownloadUrl } from '../utils/upload';

interface PlayerControlsProps {
  currentTrack: MediaTrack | null;
  isFavorite: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  eqPreset: EqPreset;
  showEqPanel: boolean;
  eqBass: number;
  eqMid: number;
  eqTreble: number;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  onToggleFav: () => void;
  onCopyUrl: () => void;
  onSeek: (pct: number) => void;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onPlaybackRateChange: (rate: number) => void;
  onEqPresetChange: (preset: EqPreset) => void;
  onToggleEqPanel: () => void;
  onEqBandChange: (band: 'bass' | 'mid' | 'treble', val: number) => void;
  onTogglePip: () => void;
  onToggleFullscreen: () => void;
}

export function PlayerControls({
  currentTrack,
  isFavorite,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playbackRate,
  eqPreset,
  showEqPanel,
  eqBass,
  eqMid,
  eqTreble,
  isShuffle,
  repeatMode,
  onToggleFav,
  onCopyUrl,
  onSeek,
  onTogglePlayPause,
  onPrev,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onPlaybackRateChange,
  onEqPresetChange,
  onToggleEqPanel,
  onEqBandChange,
  onTogglePip,
  onToggleFullscreen,
}: PlayerControlsProps) {
  const seekPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-[#121824] p-4 sm:p-5">
      {/* Track Title + Clean Unboxed Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-base sm:text-lg font-bold text-white">
            {currentTrack ? currentTrack.name : 'Chưa chọn tệp media'}
          </h2>
          <p className="mt-1 truncate text-xs text-slate-400">
            {currentTrack ? (
              <>
                <span className="font-mono text-cyan-300">{currentTrack.ext}</span>
                <span aria-hidden="true"> · </span>
                <span>{currentTrack.source}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{formatBytes(currentTrack.size)}</span>
              </>
            ) : (
              'Sẵn sàng phát trực tiếp từ GitHub hoặc danh sách URL'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFav}
            disabled={!currentTrack}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
            <span className={isFavorite ? 'text-rose-400' : ''}>{isFavorite ? 'Đã thích' : 'Yêu thích'}</span>
          </button>
          <button
            type="button"
            onClick={onCopyUrl}
            disabled={!currentTrack}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Link2 className="h-3.5 w-3.5 text-cyan-400" />
            <span>Copy Link</span>
          </button>
          {currentTrack?.url ? (
            <>
              <a
                href={buildTrackDownloadUrl(currentTrack)}
                download={currentTrack.name}
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-emerald-300 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải về</span>
              </a>
              <a
                href={currentTrack.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-cyan-300 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Tab mới</span>
              </a>
            </>
          ) : null}
        </div>
      </div>

      {/* Seek Bar */}
      <div className="flex items-center gap-3 text-xs font-mono text-slate-400 tabular-nums">
        <span className="w-11 text-right text-cyan-300">{formatTime(currentTime)}</span>
        <input
          type="range"
          aria-label="Thanh tua thời gian"
          min={0}
          max={100}
          step={0.1}
          value={seekPct}
          onChange={(e) => onSeek(parseFloat(e.target.value))}
          className="stream-range flex-1"
        />
        <span className="w-11">{formatTime(duration)}</span>
      </div>

      {/* Transport & Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Phát ngẫu nhiên"
            title="Phát ngẫu nhiên"
            className={`rounded-lg border p-2.5 transition-colors cursor-pointer ${
              isShuffle
                ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-white'
            }`}
          >
            <Shuffle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Bài trước"
            title="Bài trước (P)"
            className="rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 p-2.5 text-slate-200 transition-colors cursor-pointer"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
            title="Phát / Dừng (Space)"
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Bài tiếp theo"
            title="Bài tiếp theo (N)"
            className="rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 p-2.5 text-slate-200 transition-colors cursor-pointer"
          >
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label="Chế độ lặp lại"
            title={
              repeatMode === 'all'
                ? 'Lặp lại danh sách'
                : repeatMode === 'one'
                  ? 'Lặp lại 1 bài'
                  : 'Tắt lặp lại'
            }
            className={`relative rounded-lg border p-2.5 transition-colors cursor-pointer ${
              repeatMode !== 'none'
                ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-white'
            }`}
          >
            <Repeat className="h-4 w-4" />
            {repeatMode === 'one' && (
              <span className="absolute -right-1 -top-1 rounded bg-cyan-500 px-1 text-[9px] font-bold text-slate-950">
                1
              </span>
            )}
          </button>
        </div>

        {/* Volume, Speed, EQ */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0B0F17] px-2.5 py-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
              className="text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              aria-label="Âm lượng"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              className="stream-range w-20 sm:w-24"
            />
          </div>

          <select
            aria-label="Tốc độ phát"
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(parseFloat(e.target.value))}
            className="rounded-lg border border-slate-800 bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value={0.5}>0.5x</option>
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={2}>2.0x</option>
          </select>

          <select
            aria-label="Preset Equalizer"
            value={eqPreset}
            onChange={(e) => onEqPresetChange(e.target.value as EqPreset)}
            className="rounded-lg border border-slate-800 bg-[#0B0F17] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="flat">EQ: Flat</option>
            <option value="bass">EQ: Bass Boost</option>
            <option value="vocal">EQ: Vocal</option>
            <option value="rock">EQ: Rock</option>
            <option value="pop">EQ: Pop</option>
          </select>

          <button
            type="button"
            onClick={onToggleEqPanel}
            aria-label="Chỉnh Equalizer 3 băng tần"
            aria-expanded={showEqPanel}
            className={`rounded-lg border p-2.5 transition-colors cursor-pointer ${
              showEqPanel
                ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>

        {/* PiP & Fullscreen */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePip}
            aria-label="Picture-in-Picture"
            title="Picture-in-Picture"
            className="rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 p-2.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <PictureInPicture2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toàn màn hình"
            title="Toàn màn hình (F)"
            className="rounded-lg border border-slate-800 bg-[#0B0F17] hover:bg-slate-800 p-2.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Maximize className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Expandable 3-Band EQ */}
      {showEqPanel && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-800 pt-3 text-xs">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-slate-300">
              <span>Bass (120Hz)</span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {eqBass > 0 ? `+${eqBass}` : eqBass} dB
              </span>
            </div>
            <input
              type="range"
              aria-label="Bass dB"
              min={-12}
              max={12}
              step={1}
              value={eqBass}
              onChange={(e) => onEqBandChange('bass', parseInt(e.target.value, 10))}
              className="stream-range w-full"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-slate-300">
              <span>Mid (1kHz)</span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {eqMid > 0 ? `+${eqMid}` : eqMid} dB
              </span>
            </div>
            <input
              type="range"
              aria-label="Mid dB"
              min={-12}
              max={12}
              step={1}
              value={eqMid}
              onChange={(e) => onEqBandChange('mid', parseInt(e.target.value, 10))}
              className="stream-range w-full"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-slate-300">
              <span>Treble (6kHz)</span>
              <span className="font-mono text-cyan-300 tabular-nums">
                {eqTreble > 0 ? `+${eqTreble}` : eqTreble} dB
              </span>
            </div>
            <input
              type="range"
              aria-label="Treble dB"
              min={-12}
              max={12}
              step={1}
              value={eqTreble}
              onChange={(e) => onEqBandChange('treble', parseInt(e.target.value, 10))}
              className="stream-range w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
