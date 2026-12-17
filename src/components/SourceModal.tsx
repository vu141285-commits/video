import { FileUp, Plus, X } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';

interface SourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportJsonFile: (file: File) => void;
  onImportRawUrls: (rawText: string) => void;
}

export function SourceModal({
  isOpen,
  onClose,
  onImportJsonFile,
  onImportRawUrls,
}: SourceModalProps) {
  const [rawUrls, setRawUrls] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
      e.target.value = '';
    }
  };

  const handleRawImport = () => {
    onImportRawUrls(rawUrls);
    if (rawUrls.trim()) {
      setRawUrls('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-800 bg-[#121824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 id="source-modal-title" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <FileUp className="h-5 w-5 text-cyan-400" />
            <span>Nhập danh sách phát thủ công</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại nhập nguồn"
            className="rounded-md p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-5">
          <div>
            <label htmlFor="input-json-file" className="mb-1.5 block text-xs font-semibold text-slate-200">
              1. Tải lên tệp Playlist (.json)
            </label>
            <input
              id="input-json-file"
              type="file"
              accept=".json"
              onChange={handleFileChange}
              className="w-full cursor-pointer text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-500/20 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-cyan-300 hover:file:bg-cyan-500/30"
            />
            <p className="mt-1.5 text-[11px] text-slate-400">
              Định dạng JSON: mảng các object <code>{`{"name": "...", "url": "..."}`}</code>
            </p>
          </div>

          <div className="border-t border-slate-800" />

          <div>
            <label htmlFor="textarea-raw-urls" className="mb-1.5 block text-xs font-semibold text-slate-200">
              2. Dán danh sách URL (mỗi dòng 1 link)
            </label>
            <textarea
              id="textarea-raw-urls"
              rows={5}
              value={rawUrls}
              onChange={(e) => setRawUrls(e.target.value)}
              placeholder={`https://raw.githubusercontent.com/user/repo/main/mv1.mp4\nhttps://raw.githubusercontent.com/user/repo/main/song.mp3`}
              className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] p-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleRawImport}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Nạp vào danh sách phát</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
