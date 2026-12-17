import React, { useEffect, useState } from 'react';
import {
  Activity,
  AudioLines,
  AudioWaveform,
  Headphones,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_DSP_CONFIG,
  DSP_CHANNELS,
  DSP_PRESETS,
  applyDspPreset,
  matchingPresetId,
  type DspBandValues,
  type DspConfig,
  type DspPresetId,
} from '../utils/dsp';

interface EqualizerModalProps {
  open: boolean;
  config: DspConfig;
  hasFfmpeg?: boolean;
  onClose: () => void;
  onApply: (nextConfig: DspConfig) => void;
}

const PRESET_ICONS: Record<Exclude<DspPresetId, 'custom'>, React.ReactNode> = {
  'event-test': <Volume2 className="w-3.5 h-3.5 shrink-0" />,
  'bass-boost': <Activity className="w-3.5 h-3.5 shrink-0" />,
  'bolero-vocal': <AudioLines className="w-3.5 h-3.5 shrink-0" />,
  '3d-stage': <Headphones className="w-3.5 h-3.5 shrink-0" />,
  flat: <RotateCcw className="w-3.5 h-3.5 shrink-0" />,
};

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  open,
  config,
  hasFfmpeg = true,
  onClose,
  onApply,
}) => {
  const [draft, setDraft] = useState<DspConfig>(config);

  useEffect(() => {
    if (open) {
      setDraft(config);
    }
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleEnabled = (checked: boolean) => {
    setDraft((prev) => ({ ...prev, enabled: checked }));
  };

  const handleSelectPreset = (presetId: Exclude<DspPresetId, 'custom'>) => {
    setDraft((prev) => applyDspPreset(presetId, prev.enabled));
  };

  const handleBandChange = (key: keyof DspBandValues, rawVal: number) => {
    const val = Math.max(0, Math.min(100, Math.round(rawVal)));
    setDraft((prev) => {
      const nextValues: DspBandValues = {
        clarity: prev.clarity,
        ambience: prev.ambience,
        surround: prev.surround,
        motion: prev.motion,
        dynamic: prev.dynamic,
        bass: prev.bass,
        [key]: val,
      };
      return {
        ...prev,
        ...nextValues,
        presetId: matchingPresetId(nextValues),
      };
    });
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_DSP_CONFIG });
  };

  const handleConfirm = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="equalizer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[860px] bg-[#16161B] border border-zinc-800/90 rounded-xl shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-zinc-800/80 flex items-center justify-between gap-4 bg-[#1A1A20]">
          <h2
            id="equalizer-modal-title"
            className="text-base sm:text-lg font-semibold text-zinc-100 tracking-tight"
          >
            Equalizer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Equalizer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 max-h-[calc(100vh-11rem)] overflow-y-auto yt-scroll">
          {/* DSP Title & Enable Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-rose-500">
              <AudioWaveform className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold tracking-wide">
                BỘ TỰ CHỈNH HIỆU ỨNG ÂM THANH DSP (FFMPEG REAL-TIME &amp; EXPORT)
              </span>
            </div>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-200 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => handleToggleEnabled(e.target.checked)}
                className="w-4 h-4 rounded accent-rose-600 cursor-pointer"
              />
              <span>Kích hoạt bộ lọc DSP</span>
            </label>
          </div>

          {/* Presets Row */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-400 mr-1">
                Cấu hình mẫu (Presets):
              </span>
              {DSP_PRESETS.map((preset) => {
                const isSelected = draft.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'border-rose-500 bg-rose-950/40 text-white'
                        : 'border-zinc-700/80 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600 hover:text-white'
                    }`}
                  >
                    {PRESET_ICONS[preset.id]}
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 DSP Channel Sliders */}
          <div
            className={`space-y-2 transition-opacity duration-150 ${
              draft.enabled ? 'opacity-100' : 'opacity-55'
            }`}
          >
            {DSP_CHANNELS.map((ch) => {
              const val = draft[ch.key];
              const inputId = `dsp-slider-${ch.key}`;
              return (
                <div
                  key={ch.key}
                  className="border border-zinc-800/85 bg-[#101014] rounded-lg px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                >
                  <label
                    htmlFor={inputId}
                    className="sm:w-[350px] md:w-[375px] shrink-0 text-xs sm:text-sm font-medium text-zinc-200 leading-snug"
                  >
                    {ch.label}
                  </label>

                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="relative flex-1 flex items-center h-5">
                      <div className="absolute inset-x-0 h-[4px] bg-zinc-700/75 rounded-full overflow-hidden pointer-events-none">
                        <div
                          className={`h-full transition-[width] duration-75 ${
                            draft.enabled ? 'bg-rose-600' : 'bg-zinc-500'
                          }`}
                          style={{ width: `${val}%` }}
                        />
                      </div>
                      <input
                        id={inputId}
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={val}
                        onChange={(e) => handleBandChange(ch.key, Number(e.target.value))}
                        aria-label={ch.label}
                        className="cinema-slider relative z-10 w-full h-5"
                      />
                    </div>

                    <span
                      className={`w-11 text-right text-xs sm:text-sm font-mono tabular-nums font-semibold shrink-0 ${
                        val > 0 && draft.enabled ? 'text-rose-400' : 'text-zinc-400'
                      }`}
                    >
                      {val}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Mẹo: Cấu hình DSP được đồng bộ giữa trình phát trực tiếp và tính năng tải về kèm DSP 6 kênh.
            {!hasFfmpeg &&
              ' (Máy chủ hiện chưa có FFmpeg — trình phát đang dùng bộ xử lý Web Audio trực tiếp trên trình duyệt.)'}
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-800/80 bg-[#141418] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 transition-colors cursor-pointer whitespace-nowrap"
          >
            Đặt lại
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
