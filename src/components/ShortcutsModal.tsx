import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { label: 'Phát / Dừng', key: 'Space' },
  { label: 'Toàn màn hình', key: 'F' },
  { label: 'Tua lùi 5s', key: '←' },
  { label: 'Tua tới 5s', key: '→' },
  { label: 'Tăng âm lượng', key: '↑' },
  { label: 'Giảm âm lượng', key: '↓' },
  { label: 'Bài tiếp theo', key: 'N' },
  { label: 'Bài trước đó', key: 'P' },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-800 bg-[#121824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 id="shortcuts-modal-title" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <Keyboard className="h-5 w-5 text-cyan-400" />
            <span>Phím tắt điều khiển</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại phím tắt"
            className="rounded-md p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 p-5 text-xs">
          {SHORTCUTS.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F17] p-2.5"
            >
              <span className="text-slate-300">{s.label}</span>
              <kbd className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-cyan-300">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
