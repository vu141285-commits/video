import {
  CloudUpload,
  FileJson,
  FileUp,
  FolderUp,
  HardDrive,
  Link2,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type DragEvent } from 'react';
import type { GitHubReleaseSummary } from '../types/media';
import { formatBytes, parseGitHubInput } from '../utils/media';
import { LOCAL_UPLOAD_ACCEPT } from '../utils/upload';

type SourceTab = 'upload' | 'urls' | 'json';
type UploadDestination = 'local' | 'github';
type GitHubUploadMode = 'auto' | 'contents' | 'release';

interface SourceModalProps {
  isOpen: boolean;
  isLoggedIn: boolean;
  defaultRepo: string;
  defaultBranch: string;
  defaultPath: string;
  defaultReleaseTag: string;
  isUploading: boolean;
  uploadProgressText: string | null;
  uploadPercent?: number | null;
  uploadError?: string | null;
  onClose: () => void;
  onOpenLogin: () => void;
  onFetchRepoReleases: (owner: string, repo: string) => Promise<GitHubReleaseSummary[]>;
  onAddLocalFiles: (files: File[]) => void;
  onUploadToGitHub: (params: {
    files: File[];
    owner: string;
    repo: string;
    branch: string;
    path: string;
    releaseTag: string;
    mode: GitHubUploadMode;
    onFileUploaded?: (file: File) => void;
  }) => Promise<boolean>;
  onCancelUpload: () => void;
  onImportJsonFile: (file: File) => void;
  onImportRawUrls: (rawText: string) => void;
}

export function SourceModal({
  isOpen,
  isLoggedIn,
  defaultRepo,
  defaultBranch,
  defaultPath,
  defaultReleaseTag,
  isUploading,
  uploadProgressText,
  uploadPercent,
  uploadError,
  onClose,
  onOpenLogin,
  onFetchRepoReleases,
  onAddLocalFiles,
  onUploadToGitHub,
  onCancelUpload,
  onImportJsonFile,
  onImportRawUrls,
}: SourceModalProps) {
  const [activeTab, setActiveTab] = useState<SourceTab>('upload');
  const [destination, setDestination] = useState<UploadDestination>('local');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [targetRepo, setTargetRepo] = useState(defaultRepo || 'vu141285-commits/video');
  const [targetBranch, setTargetBranch] = useState(defaultBranch || 'main');
  const [targetPath, setTargetPath] = useState(defaultPath || '');
  const [targetReleaseTag, setTargetReleaseTag] = useState(defaultReleaseTag || 'media-uploads');
  const [uploadMode, setUploadMode] = useState<GitHubUploadMode>('release');
  const [repoReleases, setRepoReleases] = useState<GitHubReleaseSummary[]>([]);
  const [isLoadingTags, setIsLoadingTags] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [rawUrls, setRawUrls] = useState('');

  const handleLoadTagsFor = async (repoValue: string) => {
    const parsed = parseGitHubInput(repoValue);
    if (!parsed) return;
    setIsLoadingTags(true);
    try {
      const list = await onFetchRepoReleases(parsed.owner, parsed.repo);
      setRepoReleases(list);
    } finally {
      setIsLoadingTags(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const parsed = parseGitHubInput(defaultRepo);
    const nextRepo = parsed ? `${parsed.owner}/${parsed.repo}` : defaultRepo;
    if (nextRepo) {
      setTargetRepo(nextRepo);
    }
    if (parsed?.releaseTag) {
      setTargetReleaseTag(parsed.releaseTag);
    } else if (defaultReleaseTag) {
      setTargetReleaseTag(defaultReleaseTag);
    }
    if (defaultBranch) setTargetBranch(defaultBranch);
    setTargetPath(defaultPath || '');

    if (destination === 'github' && isLoggedIn && nextRepo) {
      void handleLoadTagsFor(nextRepo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultBranch, defaultPath, defaultReleaseTag, defaultRepo, destination, isLoggedIn, isOpen]);

  const handleLoadTags = () => handleLoadTagsFor(targetRepo);

  if (!isOpen) return null;

  const appendFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    const incoming = Array.from(fileList);
    setSelectedFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const unique = incoming.filter((f) => !seen.has(`${f.name}:${f.size}`));
      return [...prev, ...unique];
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    appendFiles(e.dataTransfer.files);
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    appendFiles(e.target.files);
    e.target.value = '';
  };

  const handleJsonChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
      e.target.value = '';
    }
  };

  const handleSubmitUpload = async () => {
    setLocalError(null);
    if (selectedFiles.length === 0) {
      setLocalError('Vui lòng chọn ít nhất 1 tệp video hoặc nhạc.');
      return;
    }

    if (destination === 'local') {
      onAddLocalFiles(selectedFiles);
      setSelectedFiles([]);
      return;
    }

    if (!isLoggedIn) {
      setLocalError('Vui lòng đăng nhập GitHub trước khi tải tệp lên kho lưu trữ.');
      return;
    }

    const parsed = parseGitHubInput(targetRepo);
    if (!parsed) {
      setLocalError('Vui lòng nhập đúng định dạng owner/repo hoặc URL GitHub.');
      return;
    }

    const ok = await onUploadToGitHub({
      files: selectedFiles,
      owner: parsed.owner,
      repo: parsed.repo,
      branch: targetBranch.trim() || 'main',
      path: targetPath.trim(),
      releaseTag: targetReleaseTag.trim() || parsed.releaseTag || 'media-uploads',
      mode: uploadMode,
      onFileUploaded: (doneFile) => {
        setSelectedFiles((prev) =>
          prev.filter((f) => !(f.name === doneFile.name && f.size === doneFile.size))
        );
      },
    });
    if (ok) {
      setSelectedFiles([]);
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
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#121824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 id="source-modal-title" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <FileUp className="h-5 w-5 text-cyan-400" />
            <span>Tải file lên &amp; Nguồn Media</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tải file"
            className="rounded-md p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="border-b border-slate-800 px-5 pt-3 pb-3">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-[#0B0F17] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 transition-colors cursor-pointer ${
                activeTab === 'upload'
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Tải file lên</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('urls')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 transition-colors cursor-pointer ${
                activeTab === 'urls'
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Dán URL</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 transition-colors cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileJson className="h-3.5 w-3.5" />
              <span>Nhập JSON</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'upload' && (
            <div className="flex flex-col gap-4">
              {/* Destination Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDestination('local');
                    setLocalError(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    destination === 'local'
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                      : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <HardDrive className="h-4 w-4 shrink-0 text-cyan-400" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">Phát ngay từ máy</p>
                    <p className="truncate text-[11px] text-slate-400">Không cần tải lên mạng</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDestination('github');
                    setLocalError(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    destination === 'github'
                      ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                      : 'border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CloudUpload className="h-4 w-4 shrink-0 text-cyan-400" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">Tải lên GitHub Repo</p>
                    <p className="truncate text-[11px] text-slate-400">Lưu vào Release / Repo</p>
                  </div>
                </button>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center transition-colors ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-700 bg-[#0B0F17] hover:border-slate-600'
                }`}
              >
                <FolderUp className="h-7 w-7 text-cyan-400" />
                <p className="mt-2 text-xs sm:text-sm font-medium text-slate-200">
                  Kéo thả tệp video / nhạc vào đây
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Hỗ trợ MP4, WebM, MOV, MKV, MP3, WAV, FLAC, M4A, AAC, OGG
                </p>
                <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-cyan-300 transition-colors">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Chọn tệp từ máy</span>
                  <input
                    id="input-upload-media"
                    type="file"
                    multiple
                    accept={LOCAL_UPLOAD_ACCEPT}
                    onChange={handleFileInput}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Queued Files List */}
              {selectedFiles.length > 0 && (
                <div className="flex flex-col gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] p-3">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Đã chọn {selectedFiles.length} tệp</span>
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => setSelectedFiles([])}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Xóa tất cả
                    </button>
                  </div>
                  <div className="max-h-32 overflow-y-auto flex flex-col gap-1.5">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={`${file.name}-${file.size}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-800/80 bg-[#121824] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-slate-200">{file.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {formatBytes(file.size)}
                          </span>
                          <button
                            type="button"
                            disabled={isUploading}
                            aria-label={`Bỏ chọn ${file.name}`}
                            onClick={() =>
                              setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-500 hover:text-rose-400 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* GitHub Target Config */}
              {destination === 'github' && (
                <div className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-[#0B0F17] p-3.5">
                  {!isLoggedIn && (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                      <span className="flex items-center gap-1.5">
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>Cần đăng nhập GitHub để tải tệp lên Repo.</span>
                      </span>
                      <button
                        type="button"
                        onClick={onOpenLogin}
                        className="shrink-0 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
                      >
                        Đăng nhập
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="upload-repo" className="mb-1 block text-[11px] font-medium text-slate-400">
                        Repo đích (owner/repo)
                      </label>
                      <input
                        id="upload-repo"
                        type="text"
                        value={targetRepo}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTargetRepo(val);
                          const parsed = parseGitHubInput(val);
                          if (parsed?.releaseTag) {
                            setTargetReleaseTag(parsed.releaseTag);
                          }
                        }}
                        placeholder="vu141285-commits/phim"
                        className="w-full rounded-lg border border-slate-800 bg-[#121824] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="upload-mode" className="mb-1 block text-[11px] font-medium text-slate-400">
                        Phương thức lưu GitHub
                      </label>
                      <select
                        id="upload-mode"
                        value={uploadMode}
                        onChange={(e) => setUploadMode(e.target.value as GitHubUploadMode)}
                        className="w-full rounded-lg border border-slate-800 bg-[#121824] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value="release">GitHub Release Asset (Khuyên dùng)</option>
                        <option value="auto">Tự động (&gt;25MB → Release)</option>
                        <option value="contents">Thư mục Repo (Contents API)</option>
                      </select>
                    </div>
                  </div>

                  {uploadMode !== 'contents' && (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-end gap-2">
                        <div className="flex-1">
                          <label htmlFor="upload-release-tag" className="mb-1 block text-[11px] font-medium text-slate-400">
                            Tag Release (chọn có sẵn hoặc nhập tên mới)
                          </label>
                          <div className="relative">
                            <Tag className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-cyan-400" />
                            <input
                              id="upload-release-tag"
                              type="text"
                              value={targetReleaseTag}
                              onChange={(e) => setTargetReleaseTag(e.target.value)}
                              placeholder="vd: meocuocsong"
                              className="w-full rounded-lg border border-slate-800 bg-[#121824] pl-8 pr-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleLoadTags()}
                          disabled={!isLoggedIn || isLoadingTags}
                          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121824] hover:bg-slate-800 px-3 py-2 text-xs font-medium text-cyan-300 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isLoadingTags ? 'animate-spin' : ''}`} />
                          <span>Tải Tag</span>
                        </button>
                      </div>

                      {repoReleases.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="text-slate-400">Tag có sẵn:</span>
                          {repoReleases.map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => setTargetReleaseTag(rel.tag_name)}
                              className={`rounded-md border px-2 py-0.5 font-mono transition-colors cursor-pointer ${
                                targetReleaseTag === rel.tag_name
                                  ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                                  : 'border-slate-800 bg-[#121824] text-slate-300 hover:border-slate-600'
                              }`}
                            >
                              {rel.tag_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {uploadMode !== 'release' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="upload-branch" className="mb-1 block text-[11px] font-medium text-slate-400">
                          Nhánh (Branch)
                        </label>
                        <input
                          id="upload-branch"
                          type="text"
                          value={targetBranch}
                          onChange={(e) => setTargetBranch(e.target.value)}
                          placeholder="main"
                          className="w-full rounded-lg border border-slate-800 bg-[#121824] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="upload-path" className="mb-1 block text-[11px] font-medium text-slate-400">
                          Thư mục lưu (tùy chọn)
                        </label>
                        <input
                          id="upload-path"
                          type="text"
                          value={targetPath}
                          onChange={(e) => setTargetPath(e.target.value)}
                          placeholder="vd: videos hoặc music"
                          className="w-full rounded-lg border border-slate-800 bg-[#121824] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">
                    Tệp lớn (&gt; 6 MB) tự động chia mảnh 4 MB và truyền thẳng song song đa luồng, hỗ trợ tối đa 2 GB với GitHub Release Asset.
                  </p>
                </div>
              )}

              {(localError || uploadError) && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
                >
                  {localError || uploadError}
                </p>
              )}
            </div>
          )}

          {activeTab === 'urls' && (
            <div className="flex flex-col gap-3">
              <label htmlFor="textarea-raw-urls" className="block text-xs font-semibold text-slate-200">
                Dán danh sách URL (mỗi dòng 1 link)
              </label>
              <textarea
                id="textarea-raw-urls"
                rows={6}
                value={rawUrls}
                onChange={(e) => setRawUrls(e.target.value)}
                placeholder={`https://raw.githubusercontent.com/user/repo/main/mv1.mp4\nhttps://raw.githubusercontent.com/user/repo/main/song.mp3`}
                className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] p-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRawImport}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950 transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Nạp vào danh sách phát</span>
              </button>
            </div>
          )}

          {activeTab === 'json' && (
            <div className="flex flex-col gap-3">
              <label htmlFor="input-json-file" className="block text-xs font-semibold text-slate-200">
                Chọn tệp Playlist (.json)
              </label>
              <input
                id="input-json-file"
                type="file"
                accept=".json"
                onChange={handleJsonChange}
                className="w-full cursor-pointer text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-500/20 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-cyan-300 hover:file:bg-cyan-500/30"
              />
              <p className="text-[11px] text-slate-400">
                Định dạng JSON: mảng các object <code>{`{"name": "...", "url": "..."}`}</code>
              </p>
            </div>
          )}
        </div>

        {activeTab === 'upload' && (
          <div className="flex flex-col gap-2.5 border-t border-slate-800 bg-[#121824] px-5 py-3.5">
            {isUploading && typeof uploadPercent === 'number' && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  data-testid="upload-progress-bar"
                  className="h-full rounded-full bg-cyan-400 transition-all duration-200"
                  style={{ width: `${Math.max(2, Math.min(100, uploadPercent))}%` }}
                />
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => void handleSubmitUpload()}
                className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-2.5 text-sm font-semibold text-slate-950 transition-colors cursor-pointer disabled:opacity-70"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                    <span className="truncate">{uploadProgressText || 'Đang tải tệp lên...'}</span>
                  </>
                ) : destination === 'local' ? (
                  <>
                    <Plus className="h-4 w-4 shrink-0" />
                    <span>Thêm vào danh sách phát</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {uploadMode === 'contents'
                        ? 'Tải lên thư mục Repo'
                        : `Tải lên Release "${targetReleaseTag.trim() || 'media-uploads'}"`}
                    </span>
                  </>
                )}
              </button>
              {isUploading && (
                <button
                  type="button"
                  onClick={onCancelUpload}
                  className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-2.5 text-sm font-semibold text-rose-300 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
