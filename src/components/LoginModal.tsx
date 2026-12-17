import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { SavedGitHubAccount } from '../types/media';
import { maskToken } from '../utils/savedAuth';

interface LoginModalProps {
  isOpen: boolean;
  isAuthenticating: boolean;
  errorMessage: string | null;
  activeLogin: string | null;
  savedAccounts: SavedGitHubAccount[];
  rememberLogin: boolean;
  autoLogin: boolean;
  onRememberLoginChange: (val: boolean) => void;
  onAutoLoginChange: (val: boolean) => void;
  onClose: () => void;
  onSubmitToken: (token: string, remember: boolean) => void;
  onSelectSavedAccount: (account: SavedGitHubAccount) => void;
  onRemoveSavedAccount: (login: string) => void;
}

export function LoginModal({
  isOpen,
  isAuthenticating,
  errorMessage,
  activeLogin,
  savedAccounts,
  rememberLogin,
  autoLogin,
  onRememberLoginChange,
  onAutoLoginChange,
  onClose,
  onSubmitToken,
  onSelectSavedAccount,
  onRemoveSavedAccount,
}: LoginModalProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [showToken, setShowToken] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitToken(tokenInput, rememberLogin);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-800 bg-[#121824] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <h3 id="login-modal-title" className="flex items-center gap-2 font-display text-base font-bold text-white">
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
            <span>Đăng nhập GitHub &amp; Tài khoản đã lưu</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại đăng nhập"
            className="rounded-md p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-5 flex flex-col gap-5">
          {/* Saved Accounts Section */}
          {savedAccounts.length > 0 && (
            <section aria-labelledby="saved-accounts-heading" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 id="saved-accounts-heading" className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <UserCheck className="h-4 w-4 text-emerald-400" />
                  <span>Tài khoản đã lưu ({savedAccounts.length})</span>
                </h4>
                <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={autoLogin}
                    onChange={(e) => onAutoLoginChange(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-cyan-500"
                  />
                  <span>Tự động đăng nhập khi mở trang</span>
                </label>
              </div>

              <div className="flex flex-col gap-2">
                {savedAccounts.map((acc) => {
                  const isCurrent =
                    Boolean(activeLogin) &&
                    acc.login.toLowerCase() === activeLogin?.toLowerCase();

                  return (
                    <div
                      key={acc.login}
                      className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                        isCurrent
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-slate-800 bg-[#0B0F17]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {acc.avatarUrl ? (
                          <img
                            src={acc.avatarUrl}
                            alt={acc.login}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-lg border border-slate-700 object-cover shrink-0"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-cyan-300 shrink-0">
                            {acc.login.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {acc.name || acc.login}
                            <span className="ml-1.5 text-xs font-normal text-slate-400">
                              @{acc.login}
                            </span>
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                            {maskToken(acc.token)}
                            <span aria-hidden="true"> · </span>
                            <span>
                              {new Date(acc.savedAt).toLocaleDateString('vi-VN')}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isCurrent ? (
                          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400 px-2 py-1">
                            <Check className="h-3.5 w-3.5" />
                            <span>Đang dùng</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isAuthenticating}
                            onClick={() => onSelectSavedAccount(acc)}
                            className="rounded-lg bg-cyan-500 hover:bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                          >
                            Đăng nhập ngay
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveSavedAccount(acc.login)}
                          aria-label={`Xóa tài khoản đã lưu ${acc.login}`}
                          title="Xóa khỏi danh sách đã lưu"
                          className="rounded-lg border border-slate-800 bg-[#121824] p-1.5 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* New Token Login Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 border-t border-slate-800 pt-4">
            <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-3 text-xs leading-relaxed text-slate-300">
              <p className="font-semibold text-cyan-300 mb-1">Cách lấy Personal Access Token:</p>
              <ol className="list-inside list-decimal space-y-1 text-slate-400">
                <li>
                  Vào GitHub → <b>Settings</b> → <b>Developer settings</b>.
                </li>
                <li>
                  Chọn <b>Personal access tokens</b> → <b>Tokens (classic)</b> hoặc{' '}
                  <b>Fine-grained tokens</b>.
                </li>
                <li>
                  Classic: tích quyền <code className="text-cyan-300">repo</code>. Fine-grained: cấp{' '}
                  <code className="text-cyan-300">Contents: Read and write</code> (nếu muốn tải file lên Repo/Release).
                </li>
              </ol>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs leading-relaxed text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label htmlFor="input-pat" className="mb-1.5 block text-xs font-semibold text-slate-200">
                GitHub Personal Access Token
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="input-pat"
                  type={showToken ? 'text' : 'password'}
                  required
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_... hoặc github_pat_..."
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] pl-9 pr-10 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? 'Ẩn token' : 'Hiện token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberLogin}
                onChange={(e) => onRememberLoginChange(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-cyan-500"
              />
              <span>
                Ghi nhớ đăng nhập (lưu an toàn trên trình duyệt &amp; Cookie phiên)
              </span>
            </label>

            <button
              type="submit"
              disabled={isAuthenticating}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 py-2.5 text-sm font-semibold text-slate-950 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isAuthenticating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  <span>Xác thực &amp; Đăng nhập</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
