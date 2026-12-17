<!DOCTYPE html>
<html lang="vi" class="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GitStream MV - Xem Video & Nghe Nhạc từ GitHub</title>
    <!-- Tailwind CSS -->
    <script src="https://cdn.tailwindcss.com"></script>
    <!-- Google Fonts: Inter -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
    <!-- Font Awesome Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <script>
        tailwind.config = {
            darkMode: 'class',
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'sans-serif'],
                    },
                    colors: {
                        cyber: {
                            bg: '#06080f',
                            card: '#0f1422',
                            cardHover: '#161e33',
                            border: '#1f2a44',
                            cyan: '#06b6d4',
                            purple: '#a855f7',
                        }
                    }
                }
            }
        }
    </script>
    <style>
        /* Custom Scrollbar */
        ::-webkit-scrollbar {
            width: 6px;
            height: 6px;
        }
        ::-webkit-scrollbar-track {
            background: #06080f;
        }
        ::-webkit-scrollbar-thumb {
            background: #1f2a44;
            border-radius: 9999px;
        }
        ::-webkit-scrollbar-thumb:hover {
            background: #06b6d4;
        }

        /* Neon Glow Effects */
        .neon-border {
            box-shadow: 0 0 15px rgba(6, 182, 212, 0.15), inset 0 0 10px rgba(168, 85, 247, 0.05);
        }
        .neon-text {
            background: linear-gradient(90deg, #22d3ee, #c084fc);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
        }
        .neon-btn {
            background: linear-gradient(135deg, #06b6d4, #9333ea);
            transition: all 0.2s ease;
        }
        .neon-btn:hover {
            filter: brightness(1.15);
            box-shadow: 0 0 20px rgba(6, 182, 212, 0.4);
        }

        /* Custom Range Input (Seek bar & Volume) */
        input[type="range"].cyber-range {
            -webkit-appearance: none;
            appearance: none;
            background: transparent;
            cursor: pointer;
        }
        input[type="range"].cyber-range::-webkit-slider-runnable-track {
            height: 6px;
            border-radius: 999px;
            background: #1f2a44;
        }
        input[type="range"].cyber-range::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            height: 14px;
            width: 14px;
            border-radius: 50%;
            background: #22d3ee;
            margin-top: -4px;
            box-shadow: 0 0 10px rgba(34, 211, 238, 0.8);
            transition: transform 0.15s ease;
        }
        input[type="range"].cyber-range:hover::-webkit-slider-thumb {
            transform: scale(1.25);
        }
        input[type="range"].cyber-range::-moz-range-track {
            height: 6px;
            border-radius: 999px;
            background: #1f2a44;
        }
        input[type="range"].cyber-range::-moz-range-thumb {
            height: 14px;
            width: 14px;
            border: none;
            border-radius: 50%;
            background: #22d3ee;
            box-shadow: 0 0 10px rgba(34, 211, 238, 0.8);
        }

        /* Spinning Vinyl Animation for Audio Mode */
        @keyframes spin-slow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
        }
        .vinyl-spin {
            animation: spin-slow 12s linear infinite;
        }
        .vinyl-paused {
            animation-play-state: paused;
        }

        /* Equalizer Bar Animation for Now Playing Item */
        @keyframes eq-bounce {
            0%, 100% { height: 25%; }
            50% { height: 100%; }
        }
        .eq-bar-1 { animation: eq-bounce 0.7s ease-in-out infinite; }
        .eq-bar-2 { animation: eq-bounce 0.5s ease-in-out infinite 0.15s; }
        .eq-bar-3 { animation: eq-bounce 0.8s ease-in-out infinite 0.3s; }
    </style>
</head>
<body class="bg-cyber-bg text-slate-100 font-sans min-h-screen flex flex-col selection:bg-cyan-500/30 selection:text-cyan-200 overflow-x-hidden">

    <!-- Toast Notification Container -->
    <div id="toast-container" class="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"></div>

    <!-- Header -->
    <header class="sticky top-0 z-40 bg-cyber-bg/85 backdrop-blur-md border-b border-cyber-border">
        <div class="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <!-- Logo -->
            <div class="flex items-center gap-3 shrink-0">
                <div class="w-10 h-10 rounded-xl neon-btn flex items-center justify-center shadow-lg">
                    <i class="fa-brands fa-github text-xl text-white"></i>
                </div>
                <div>
                    <h1 class="text-lg sm:text-xl font-extrabold tracking-tight neon-text leading-none">GitStream MV</h1>
                    <p class="text-[11px] text-slate-400 mt-0.5 hidden sm:block">Trình phát Video & Nhạc trực tiếp từ GitHub</p>
                </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex items-center gap-2 sm:gap-3">
                <button id="btn-open-source-modal" class="px-3 sm:px-4 py-2 rounded-xl bg-cyber-card hover:bg-cyber-cardHover border border-cyber-border text-xs sm:text-sm font-medium flex items-center gap-2 transition">
                    <i class="fa-solid fa-folder-plus text-cyan-400"></i>
                    <span class="hidden md:inline">Nguồn GitHub / Nhập JSON</span>
                    <span class="md:hidden">Nguồn</span>
                </button>
                <button id="btn-open-shortcuts" class="p-2 sm:px-3 sm:py-2 rounded-xl bg-cyber-card hover:bg-cyber-cardHover border border-cyber-border text-xs sm:text-sm text-slate-300 flex items-center gap-2 transition" title="Phím tắt">
                    <i class="fa-solid fa-keyboard text-purple-400"></i>
                    <span class="hidden lg:inline">Phím tắt</span>
                </button>

                <!-- GitHub Auth: Logged Out -->
                <button id="btn-open-login" class="px-3 sm:px-4 py-2 rounded-xl neon-btn text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-lg shrink-0">
                    <i class="fa-brands fa-github text-base"></i>
                    <span class="hidden sm:inline">Đăng nhập GitHub</span>
                    <span class="sm:hidden">Đăng nhập</span>
                </button>

                <!-- GitHub Auth: Logged In Profile -->
                <div id="user-profile-bar" class="hidden items-center gap-2 bg-cyber-card border border-cyber-border rounded-xl p-1 pl-2 shrink-0">
                    <button id="btn-open-repos" class="flex items-center gap-2 hover:text-cyan-300 transition pr-1" title="Mở danh sách Repo của tôi">
                        <img id="user-avatar" src="" alt="Avatar" class="w-7 h-7 rounded-lg border border-cyan-500/50 object-cover">
                        <span id="user-name" class="text-xs sm:text-sm font-semibold max-w-[110px] truncate hidden sm:inline"></span>
                        <i class="fa-solid fa-folder-tree text-xs text-cyan-400 hidden md:inline"></i>
                    </button>
                    <button id="btn-logout" class="p-1.5 rounded-lg bg-cyber-bg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-cyber-border transition" title="Đăng xuất">
                        <i class="fa-solid fa-right-from-bracket text-xs"></i>
                    </button>
                </div>
            </div>
        </div>
    </header>

    <!-- Main Layout -->
    <main class="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 grid grid-cols-1 xl:grid-cols-12 gap-6">

        <!-- Left Column: Player & Controls (8 cols on XL) -->
        <section class="xl:col-span-8 flex flex-col gap-5">

            <!-- Quick GitHub Repo Bar -->
            <div class="bg-cyber-card border border-cyber-border rounded-2xl p-3 sm:p-4 neon-border">
                <form id="quick-repo-form" class="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    <div class="md:col-span-5 relative">
                        <i class="fa-brands fa-github absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"></i>
                        <input id="input-repo" type="text" value="vu141285-commits/video" placeholder="owner/repo hoặc URL GitHub" 
                            class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-10 pr-3 py-2.5 text-sm outline-none transition placeholder:text-slate-500">
                    </div>
                    <div class="md:col-span-2 relative">
                        <i class="fa-solid fa-code-branch absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input id="input-branch" type="text" value="main" placeholder="Nhánh (main)" 
                            class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-8 pr-3 py-2.5 text-sm outline-none transition placeholder:text-slate-500">
                    </div>
                    <div class="md:col-span-3 relative">
                        <i class="fa-solid fa-folder-open absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input id="input-path" type="text" placeholder="Thư mục (vd: music)" 
                            class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-8 pr-3 py-2.5 text-sm outline-none transition placeholder:text-slate-500">
                    </div>
                    <button type="submit" id="btn-fetch-repo" class="md:col-span-2 neon-btn text-white font-semibold rounded-xl py-2.5 px-4 text-sm flex items-center justify-center gap-2">
                        <i class="fa-solid fa-magnifying-glass"></i>
                        <span>Quét Repo</span>
                    </button>
                </form>

                <!-- Recursive & My Repos Quick Row -->
                <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label class="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
                        <input id="checkbox-recursive" type="checkbox" checked class="accent-cyan-500 rounded w-3.5 h-3.5">
                        <span>Quét đệ quy toàn bộ thư mục con (Recursive Scan)</span>
                    </label>
                    <button id="btn-quick-my-repos" type="button" class="hidden text-cyan-400 hover:text-cyan-300 font-medium flex items-center gap-1.5 transition">
                        <i class="fa-solid fa-book-bookmark"></i>
                        <span>Chọn từ Repo của tôi</span>
                    </button>
                </div>

                <!-- Repo History Pills -->
                <div id="repo-history-container" class="hidden mt-3 pt-2.5 border-t border-cyber-border/60 flex items-center gap-2 flex-wrap text-xs">
                    <span class="text-slate-400 flex items-center gap-1"><i class="fa-solid fa-clock-rotate-left"></i> Lịch sử:</span>
                    <div id="repo-history-list" class="flex items-center gap-1.5 flex-wrap"></div>
                    <button id="btn-clear-history" class="ml-auto text-slate-500 hover:text-rose-400 transition">Xóa</button>
                </div>
            </div>

            <!-- Video / Audio Player Stage -->
            <div id="player-stage" class="relative w-full aspect-video bg-black rounded-2xl overflow-hidden border border-cyber-border shadow-2xl group">
                <!-- HTML5 Video Element (used for both video & audio playback) -->
                <video id="media-element" class="w-full h-full object-contain bg-black" controls playsinline preload="metadata"></video>

                <!-- Audio Mode / Visualizer Overlay -->
                <div id="audio-overlay" class="hidden absolute inset-0 bg-gradient-to-br from-[#070b18] via-[#11152c] to-[#1a0f2e] flex flex-col items-center justify-center p-6 pointer-events-none">
                    <!-- Dynamic Background Glow -->
                    <div class="absolute w-72 h-72 rounded-full bg-cyan-500/20 blur-3xl -top-10 -left-10"></div>
                    <div class="absolute w-72 h-72 rounded-full bg-purple-600/20 blur-3xl -bottom-10 -right-10"></div>

                    <!-- Vinyl Disc -->
                    <div id="vinyl-disc" class="relative z-10 w-32 h-32 sm:w-44 sm:h-44 rounded-full bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-900 border-4 border-slate-700/80 shadow-2xl flex items-center justify-center vinyl-spin vinyl-paused">
                        <div class="absolute inset-3 rounded-full border border-white/5"></div>
                        <div class="absolute inset-7 rounded-full border border-white/5"></div>
                        <div class="w-12 h-12 sm:w-16 sm:h-16 rounded-full neon-btn flex items-center justify-center shadow-inner">
                            <i class="fa-solid fa-music text-white text-lg sm:text-2xl"></i>
                        </div>
                    </div>

                    <!-- Track Info in Audio Mode -->
                    <div class="relative z-10 mt-5 text-center max-w-lg">
                        <p id="audio-overlay-title" class="text-base sm:text-xl font-bold text-white truncate">Chưa chọn bài hát</p>
                        <p id="audio-overlay-sub" class="text-xs sm:text-sm text-cyan-300/80 mt-1">Chế độ âm thanh & Visualizer</p>
                    </div>

                    <!-- Canvas Audio Visualizer -->
                    <canvas id="visualizer-canvas" class="relative z-10 w-full max-w-xl h-16 sm:h-24 mt-4 rounded-lg"></canvas>
                </div>

                <!-- Buffering / Loading Spinner -->
                <div id="player-loading" class="hidden absolute inset-0 bg-black/65 backdrop-blur-xs flex flex-col items-center justify-center z-20 pointer-events-none px-4 text-center">
                    <div class="w-12 h-12 rounded-full border-4 border-cyan-500/30 border-t-cyan-400 animate-spin"></div>
                    <p id="player-loading-text" class="text-xs sm:text-sm text-slate-200 mt-3 font-medium">Đang tải luồng phát...</p>
                </div>

                <!-- Private / Blocked Embed Fallback Box -->
                <div id="embed-blocked-box" class="hidden absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center z-20 px-6 text-center">
                    <div class="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 text-xl mb-3">
                        <i class="fa-solid fa-lock"></i>
                    </div>
                    <h3 id="embed-blocked-title" class="text-sm sm:text-base font-bold text-white">Tệp Private Release không hỗ trợ phát trực tiếp trong khung nhúng</h3>
                    <p id="embed-blocked-desc" class="text-xs text-slate-400 max-w-md mt-1.5 leading-relaxed">
                        Do chính sách bảo mật &amp; CORS của GitHub đối với tệp Release riêng tư, trình duyệt chặn phát nhúng trực tiếp. Bạn có thể mở tệp ở tab mới để xem hoặc tải xuống.
                    </p>
                    <div class="mt-4 flex items-center gap-2.5 flex-wrap justify-center">
                        <a id="btn-blocked-open-tab" href="#" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl neon-btn text-white text-xs sm:text-sm font-semibold flex items-center gap-2">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i>
                            <span>Mở ở Tab mới</span>
                        </a>
                        <a id="btn-blocked-open-releases" href="#" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-tag"></i>
                            <span>Mở trang Release</span>
                        </a>
                        <button id="btn-blocked-download-token" type="button" class="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-download"></i>
                            <span>Tải về máy</span>
                        </button>
                        <button id="btn-blocked-copy-curl" type="button" class="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-terminal"></i>
                            <span>Copy lệnh curl</span>
                        </button>
                        <button id="btn-blocked-copy-api" type="button" class="px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-copy"></i>
                            <span>Copy API Link</span>
                        </button>
                        <button id="btn-blocked-retry" type="button" class="px-3.5 py-2 rounded-xl bg-cyber-card hover:bg-cyber-cardHover border border-cyber-border text-xs sm:text-sm text-slate-200 flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-rotate-right"></i>
                            <span>Thử phát lại</span>
                        </button>
                        <button id="btn-blocked-play-demo" type="button" class="px-3.5 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition">
                            <i class="fa-solid fa-film"></i>
                            <span>Xem Video Demo ngay</span>
                        </button>
                    </div>
                </div>

                <!-- Center Play Overlay Button -->
                <button id="center-play-overlay" type="button" aria-label="Phát hoặc tạm dừng"
                    class="absolute inset-0 m-auto w-16 h-16 rounded-full bg-black/55 hover:bg-cyan-500/80 border border-white/25 text-white text-xl flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition z-10 shadow-xl">
                    <i id="center-play-icon" class="fa-solid fa-play ml-1"></i>
                </button>
            </div>

            <!-- Player Info & Main Controls Card -->
            <div class="bg-cyber-card border border-cyber-border rounded-2xl p-4 sm:p-5 flex flex-col gap-4 neon-border">
                <!-- Track Title, Format Badge & Quick Actions -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <span id="current-format-badge" class="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-[11px] font-mono font-bold shrink-0">MP4</span>
                            <h2 id="current-title" class="text-base sm:text-lg font-bold text-white truncate">Chưa chọn tệp media</h2>
                        </div>
                        <p id="current-meta" class="text-xs text-slate-400 truncate mt-1">Sẵn sàng phát trực tiếp từ GitHub hoặc danh sách Demo</p>
                    </div>
                    <div class="flex items-center gap-2 shrink-0 flex-wrap">
                        <button id="btn-toggle-fav-current" type="button" class="px-3 py-1.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-xs font-medium text-slate-300 flex items-center gap-1.5 transition">
                            <i class="fa-regular fa-heart"></i>
                            <span>Yêu thích</span>
                        </button>
                        <button id="btn-copy-url" type="button" class="px-3 py-1.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-xs font-medium text-slate-300 flex items-center gap-1.5 transition" title="Sao chép liên kết">
                            <i class="fa-solid fa-link text-cyan-400"></i>
                            <span>Copy Link</span>
                        </button>
                        <a id="btn-open-external" href="#" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-xs font-medium text-cyan-300 flex items-center gap-1.5 transition" title="Mở trong tab mới">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i>
                            <span>Tab mới</span>
                        </a>
                    </div>
                </div>

                <!-- Seek Bar & Time -->
                <div class="flex items-center gap-3 text-xs font-mono text-slate-400">
                    <span id="time-current" class="w-11 text-right text-cyan-300">00:00</span>
                    <input id="seek-bar" type="range" min="0" max="100" step="0.1" value="0" class="cyber-range flex-1">
                    <span id="time-duration" class="w-11">00:00</span>
                </div>

                <!-- Transport & Utility Controls -->
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <!-- Left: Shuffle, Prev, Play/Pause, Next, Repeat -->
                    <div class="flex items-center gap-1.5 sm:gap-2">
                        <button id="btn-shuffle" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-400 hover:text-white transition" title="Phát ngẫu nhiên">
                            <i class="fa-solid fa-shuffle text-xs sm:text-sm"></i>
                        </button>
                        <button id="btn-prev" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-200 hover:text-cyan-300 transition" title="Bài trước (P)">
                            <i class="fa-solid fa-backward-step text-sm"></i>
                        </button>
                        <button id="btn-play-pause" type="button" class="w-11 h-11 rounded-xl neon-btn text-white flex items-center justify-center shadow-lg" title="Phát / Dừng (Space)">
                            <i id="play-pause-icon" class="fa-solid fa-play ml-0.5"></i>
                        </button>
                        <button id="btn-next" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-200 hover:text-cyan-300 transition" title="Bài tiếp (N)">
                            <i class="fa-solid fa-forward-step text-sm"></i>
                        </button>
                        <button id="btn-repeat" type="button" class="relative p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-cyan-400 hover:text-cyan-300 transition" title="Lặp lại">
                            <i class="fa-solid fa-repeat text-xs sm:text-sm"></i>
                            <span id="repeat-one-badge" class="hidden absolute -top-1 -right-1 px-1 rounded bg-purple-600 text-[9px] font-bold text-white">1</span>
                        </button>
                    </div>

                    <!-- Middle: Volume, Speed & EQ -->
                    <div class="flex items-center gap-2 sm:gap-3 flex-wrap">
                        <div class="flex items-center gap-1.5 bg-cyber-bg border border-cyber-border rounded-xl px-2.5 py-1.5">
                            <button id="btn-mute" type="button" class="text-slate-300 hover:text-cyan-300 transition" title="Tắt/Bật tiếng">
                                <i id="volume-icon" class="fa-solid fa-volume-high text-sm"></i>
                            </button>
                            <input id="volume-bar" type="range" min="0" max="1" step="0.02" value="1" class="cyber-range w-20 sm:w-24">
                        </div>

                        <select id="select-speed" aria-label="Tốc độ phát" class="bg-cyber-bg border border-cyber-border rounded-xl px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-cyan-500">
                            <option value="0.5">0.5x</option>
                            <option value="0.75">0.75x</option>
                            <option value="1" selected>1.0x</option>
                            <option value="1.25">1.25x</option>
                            <option value="1.5">1.5x</option>
                            <option value="2">2.0x</option>
                        </select>

                        <select id="select-eq" aria-label="Preset Equalizer" class="bg-cyber-bg border border-cyber-border rounded-xl px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-purple-500">
                            <option value="flat" selected>EQ: Flat</option>
                            <option value="bass">EQ: Bass Boost</option>
                            <option value="vocal">EQ: Vocal</option>
                            <option value="rock">EQ: Rock</option>
                            <option value="pop">EQ: Pop</option>
                        </select>

                        <button id="btn-toggle-eq-panel" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-300 transition" title="Chỉnh Equalizer 3 băng tần">
                            <i class="fa-solid fa-sliders text-xs sm:text-sm"></i>
                        </button>
                    </div>

                    <!-- Right: PiP & Fullscreen -->
                    <div class="flex items-center gap-1.5">
                        <button id="btn-pip" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-300 hover:text-cyan-300 transition" title="Picture-in-Picture">
                            <i class="fa-solid fa-clone text-xs sm:text-sm"></i>
                        </button>
                        <button id="btn-fullscreen" type="button" class="p-2.5 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-300 hover:text-cyan-300 transition" title="Toàn màn hình (F)">
                            <i class="fa-solid fa-expand text-xs sm:text-sm"></i>
                        </button>
                    </div>
                </div>

                <!-- Expandable 3-Band EQ Panel -->
                <div id="eq-panel" class="hidden pt-3 border-t border-cyber-border/70 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-slate-300">
                            <span><i class="fa-solid fa-wave-square text-cyan-400 mr-1"></i> Bass (120Hz)</span>
                            <span id="eq-bass-val" class="font-mono text-cyan-300">0 dB</span>
                        </div>
                        <input id="eq-bass-slider" type="range" min="-12" max="12" step="1" value="0" class="cyber-range w-full">
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-slate-300">
                            <span><i class="fa-solid fa-microphone-lines text-purple-400 mr-1"></i> Mid (1kHz)</span>
                            <span id="eq-mid-val" class="font-mono text-purple-300">0 dB</span>
                        </div>
                        <input id="eq-mid-slider" type="range" min="-12" max="12" step="1" value="0" class="cyber-range w-full">
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <div class="flex justify-between text-slate-300">
                            <span><i class="fa-solid fa-sparkles text-cyan-400 mr-1"></i> Treble (6kHz)</span>
                            <span id="eq-treble-val" class="font-mono text-cyan-300">0 dB</span>
                        </div>
                        <input id="eq-treble-slider" type="range" min="-12" max="12" step="1" value="0" class="cyber-range w-full">
                    </div>
                </div>
            </div>
        </section>

        <!-- Right Column: Playlist & Search (4 cols on XL) -->
        <aside class="xl:col-span-4 flex flex-col bg-cyber-card border border-cyber-border rounded-2xl overflow-hidden neon-border h-[600px] xl:h-[calc(100vh-7rem)] xl:sticky xl:top-20">
            <!-- Playlist Header -->
            <div class="p-4 border-b border-cyber-border flex flex-col gap-3">
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2 min-w-0">
                        <i class="fa-solid fa-list-ul text-cyan-400"></i>
                        <h2 class="font-bold text-sm sm:text-base text-white truncate">Danh sách phát</h2>
                        <span id="playlist-count" class="px-2 py-0.5 rounded-full bg-cyber-bg border border-cyber-border text-xs text-cyan-300 font-mono shrink-0">0</span>
                    </div>
                    <button id="btn-load-demo" type="button" class="px-2.5 py-1 rounded-lg bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-[11px] font-medium text-purple-300 hover:text-purple-200 transition shrink-0 flex items-center gap-1.5" title="Nạp lại danh sách Demo">
                        <i class="fa-solid fa-rotate-left"></i>
                        <span>Demo</span>
                    </button>
                </div>

                <!-- Source & Autoplay Row -->
                <div class="flex items-center justify-between gap-2 text-[11px]">
                    <span id="status-source" class="text-slate-400 truncate">Nguồn: Demo Playlist</span>
                    <div class="flex items-center gap-3 shrink-0">
                        <button id="btn-quick-play-demo" type="button" class="text-cyan-400 hover:text-cyan-300 font-semibold underline decoration-cyan-500/50 transition">
                            Phát Video Demo
                        </button>
                        <label class="flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
                            <input id="checkbox-autoplay" type="checkbox" checked class="accent-cyan-500 rounded w-3.5 h-3.5">
                            <span>Tự động chuyển bài</span>
                        </label>
                    </div>
                </div>

                <!-- Search Box -->
                <div class="relative">
                    <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input id="search-input" type="text" placeholder="Tìm tên video hoặc bài hát..."
                        class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-8 pr-3 py-2 text-xs sm:text-sm outline-none transition placeholder:text-slate-500">
                </div>

                <!-- Filter Tabs -->
                <div class="grid grid-cols-4 gap-1 bg-cyber-bg p-1 rounded-xl border border-cyber-border text-xs font-medium">
                    <button type="button" data-filter="all" class="filter-tab py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 transition">Tất cả</button>
                    <button type="button" data-filter="video" class="filter-tab py-1.5 rounded-lg text-slate-400 hover:text-white transition">Video</button>
                    <button type="button" data-filter="audio" class="filter-tab py-1.5 rounded-lg text-slate-400 hover:text-white transition">Nhạc</button>
                    <button type="button" data-filter="fav" class="filter-tab py-1.5 rounded-lg text-slate-400 hover:text-white transition">Đã thích</button>
                </div>
            </div>

            <!-- Playlist Items Container -->
            <div id="playlist-container" class="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                <!-- Items rendered dynamically by JS -->
            </div>
        </aside>
    </main>

    <!-- Modal: GitHub Login (PAT) -->
    <div id="login-modal" class="hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-cyber-card border border-cyber-border rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div class="p-4 border-b border-cyber-border flex items-center justify-between">
                <h3 class="font-bold text-base flex items-center gap-2">
                    <i class="fa-brands fa-github text-cyan-400 text-lg"></i>
                    <span>Đăng nhập GitHub (PAT)</span>
                </h3>
                <button data-close="login-modal" class="text-slate-400 hover:text-white transition">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>
            <form id="login-form" class="p-4 flex flex-col gap-4">
                <div class="bg-cyber-bg border border-cyber-border rounded-xl p-3 text-xs text-slate-300 leading-relaxed">
                    <p class="font-semibold text-cyan-300 mb-1"><i class="fa-solid fa-circle-info mr-1"></i> Cách lấy Personal Access Token:</p>
                    <ol class="list-decimal list-inside space-y-1 text-slate-400">
                        <li>Vào GitHub &rarr; <b>Settings</b> &rarr; <b>Developer settings</b>.</li>
                        <li>Chọn <b>Personal access tokens</b> &rarr; <b>Tokens (classic)</b> hoặc <b>Fine-grained tokens</b>.</li>
                        <li>Với Classic: tích quyền <code class="text-purple-300">repo</code>. Với Fine-grained: cấp quyền <code class="text-purple-300">Contents: Read-only</code>.</li>
                    </ol>
                </div>

                <!-- Error box hiển thị chi tiết lỗi đăng nhập ngay trong modal -->
                <div id="login-error-box" class="hidden bg-rose-500/15 border border-rose-500/40 rounded-xl p-3 text-xs text-rose-200 leading-relaxed flex items-start gap-2">
                    <i class="fa-solid fa-triangle-exclamation text-rose-400 mt-0.5 shrink-0"></i>
                    <span id="login-error-text"></span>
                </div>

                <div>
                    <label class="block text-xs font-semibold text-slate-300 mb-1.5">GitHub Personal Access Token</label>
                    <div class="relative">
                        <i class="fa-solid fa-key absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input id="input-pat" type="password" required placeholder="ghp_... hoặc github_pat_..."
                            class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-9 pr-3 py-2.5 text-sm font-mono outline-none transition placeholder:text-slate-600">
                    </div>
                </div>

                <label class="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                    <input id="checkbox-remember-token" type="checkbox" checked class="accent-cyan-500 rounded">
                    <span>Ghi nhớ đăng nhập trên trình duyệt này (localStorage)</span>
                </label>

                <button id="btn-submit-login" type="submit" class="w-full neon-btn text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
                    <i class="fa-solid fa-right-to-bracket"></i>
                    <span>Xác thực &amp; Đăng nhập</span>
                </button>
            </form>
        </div>
    </div>

    <!-- Modal: My Repositories Browser -->
    <div id="repos-modal" class="hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-cyber-card border border-cyber-border rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div class="p-4 border-b border-cyber-border flex items-center justify-between gap-3">
                <h3 class="font-bold text-base flex items-center gap-2">
                    <i class="fa-solid fa-book-bookmark text-purple-400"></i>
                    <span>Kho lưu trữ GitHub của tôi</span>
                    <span id="my-repos-count" class="px-2 py-0.5 rounded-full bg-cyber-bg border border-cyber-border text-xs text-slate-400 font-mono">0</span>
                </h3>
                <button data-close="repos-modal" class="text-slate-400 hover:text-white transition">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>
            <div class="p-3 border-b border-cyber-border flex flex-col sm:flex-row gap-2">
                <div class="relative flex-1">
                    <i class="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                    <input id="search-my-repos" type="text" placeholder="Tìm nhanh theo tên kho lưu trữ..."
                        class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl pl-8 pr-3 py-2 text-xs sm:text-sm outline-none transition placeholder:text-slate-500">
                </div>
                <button id="btn-refresh-repos" class="px-3 py-2 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-xs font-medium text-cyan-400 flex items-center justify-center gap-1.5 transition shrink-0">
                    <i class="fa-solid fa-rotate"></i>
                    <span>Làm mới</span>
                </button>
            </div>
            <p class="px-3 pt-2 text-[11px] text-amber-300/90">
                <i class="fa-solid fa-circle-info mr-1"></i>
                Nếu không thấy repo <b>Private</b> (như <code>video</code>), hãy kiểm tra lại Token GitHub đã tích quyền <code class="text-purple-300">repo</code> (Classic) hoặc <code class="text-purple-300">Contents: Read-only</code> (Fine-grained) chưa.
            </p>
            <div id="my-repos-list" class="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
                <!-- Repos rendered dynamically -->
            </div>
        </div>
    </div>

    <!-- Modal: Advanced Source / Manual JSON & Raw URL Import -->
    <div id="source-modal" class="hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-cyber-card border border-cyber-border rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
            <div class="p-4 border-b border-cyber-border flex items-center justify-between">
                <h3 class="font-bold text-base flex items-center gap-2">
                    <i class="fa-solid fa-file-import text-purple-400"></i>
                    <span>Nhập danh sách phát thủ công</span>
                </h3>
                <button data-close="source-modal" class="text-slate-400 hover:text-white transition">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>
            <div class="p-4 flex flex-col gap-4">
                <!-- Import JSON File -->
                <div>
                    <label class="block text-xs font-semibold text-slate-300 mb-1.5">1. Tải lên tệp Playlist (.json)</label>
                    <input id="input-json-file" type="file" accept=".json" class="w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/20 file:text-cyan-300 hover:file:bg-cyan-500/30 cursor-pointer">
                    <p class="text-[11px] text-slate-500 mt-1">Định dạng JSON: mảng các object <code>{"name": "...", "url": "..."}</code></p>
                </div>

                <div class="border-t border-cyber-border"></div>

                <!-- Paste Raw URLs -->
                <div>
                    <label class="block text-xs font-semibold text-slate-300 mb-1.5">2. Dán danh sách URL (mỗi dòng 1 link)</label>
                    <textarea id="textarea-raw-urls" rows="5" placeholder="https://raw.githubusercontent.com/user/repo/main/mv1.mp4&#10;https://raw.githubusercontent.com/user/repo/main/song.mp3" 
                        class="w-full bg-cyber-bg border border-cyber-border focus:border-cyan-500 rounded-xl p-3 text-xs font-mono outline-none transition placeholder:text-slate-600"></textarea>
                    <button id="btn-import-raw-urls" class="mt-2.5 w-full neon-btn text-white font-semibold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
                        <i class="fa-solid fa-plus"></i>
                        <span>Nạp vào danh sách phát</span>
                    </button>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal: Keyboard Shortcuts -->
    <div id="shortcuts-modal" class="hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-cyber-card border border-cyber-border rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div class="p-4 border-b border-cyber-border flex items-center justify-between">
                <h3 class="font-bold text-base flex items-center gap-2">
                    <i class="fa-solid fa-keyboard text-cyan-400"></i>
                    <span>Phím tắt điều khiển</span>
                </h3>
                <button data-close="shortcuts-modal" class="text-slate-400 hover:text-white transition">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>
            <div class="p-4 grid grid-cols-2 gap-3 text-xs">
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Phát / Dừng</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">Space</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Toàn màn hình</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">F</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Tua lùi 5s</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">←</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Tua tới 5s</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">→</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Tăng âm lượng</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">↑</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Giảm âm lượng</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">↓</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Bài tiếp theo</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">N</kbd>
                </div>
                <div class="flex items-center justify-between bg-cyber-bg p-2.5 rounded-xl border border-cyber-border">
                    <span class="text-slate-300">Bài trước đó</span>
                    <kbd class="px-2 py-0.5 rounded bg-slate-800 border border-slate-600 font-mono text-cyan-300">P</kbd>
                </div>
            </div>
        </div>
    </div>

    <script>
        // ============================================================
        // 0. SAFE STORAGE & HELPER UTILITIES
        // ============================================================
        const memoryStorage = {};
        function safeStorageGet(key, fallback = '') {
            try {
                const val = window.localStorage.getItem(key);
                return val !== null ? val : (key in memoryStorage ? memoryStorage[key] : fallback);
            } catch (e) {
                return key in memoryStorage ? memoryStorage[key] : fallback;
            }
        }
        function safeStorageSet(key, value) {
            memoryStorage[key] = value;
            try {
                window.localStorage.setItem(key, value);
            } catch (e) {
                // Bỏ qua lỗi khi localStorage bị chặn trong iframe sandbox
            }
        }
        function safeStorageRemove(key) {
            delete memoryStorage[key];
            try {
                window.localStorage.removeItem(key);
            } catch (e) {
                // Bỏ qua lỗi khi localStorage bị chặn trong iframe sandbox
            }
        }

        function showToast(message, type = 'info') {
            if (!el || !el.toastContainer) return;
            const styles = {
                success: 'border-emerald-500/50 bg-emerald-950/90 text-emerald-100',
                error: 'border-rose-500/50 bg-rose-950/90 text-rose-100',
                warning: 'border-amber-500/50 bg-amber-950/90 text-amber-100',
                info: 'border-cyan-500/50 bg-slate-900/90 text-cyan-100'
            };
            const icons = {
                success: 'fa-circle-check text-emerald-400',
                error: 'fa-circle-exclamation text-rose-400',
                warning: 'fa-triangle-exclamation text-amber-400',
                info: 'fa-circle-info text-cyan-400'
            };
            const toast = document.createElement('div');
            toast.className = `pointer-events-auto border rounded-xl p-3 text-xs shadow-xl backdrop-blur-md flex items-start gap-2.5 transition-all duration-300 ${styles[type] || styles.info}`;
            toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info} mt-0.5 shrink-0"></i><span class="leading-relaxed">${message}</span>`;
            el.toastContainer.appendChild(toast);
            setTimeout(() => {
                toast.style.opacity = '0';
                toast.style.transform = 'translateX(16px)';
                setTimeout(() => toast.remove(), 300);
            }, 4000);
        }

        function formatTime(sec) {
            if (!Number.isFinite(sec) || sec < 0) return '00:00';
            const m = Math.floor(sec / 60);
            const s = Math.floor(sec % 60);
            return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        }

        function formatBytes(bytes) {
            if (!bytes || bytes <= 0) return 'Không rõ dung lượng';
            const units = ['B', 'KB', 'MB', 'GB'];
            const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
            return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
        }

        function detectMediaType(nameOrUrl) {
            const clean = String(nameOrUrl || '').split('?')[0].split('#')[0];
            const parts = clean.split('.');
            if (parts.length < 2) return null;
            const ext = parts.pop().toLowerCase();
            if (VIDEO_EXTS.includes(ext)) return { type: 'video', ext: ext.toUpperCase() };
            if (AUDIO_EXTS.includes(ext)) return { type: 'audio', ext: ext.toUpperCase() };
            return null;
        }

        function copyTextFallback(text) {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                showToast('Đã sao chép liên kết!', 'success');
            } catch (e) {
                showToast('Không thể sao chép liên kết.', 'warning');
            }
        }

        // ============================================================
        // 1. CONSTANTS & DEMO PLAYLIST
        // ============================================================
        const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'm4v', 'mkv'];
        const AUDIO_EXTS = ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg'];

        const DEMO_PLAYLIST = [
            {
                id: 'demo-1',
                name: 'Big Buck Bunny (Demo Video MP4)',
                url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
                type: 'video',
                ext: 'MP4',
                size: 158008374,
                source: 'Demo'
            },
            {
                id: 'demo-2',
                name: 'Elephants Dream (Demo Video MP4)',
                url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
                type: 'video',
                ext: 'MP4',
                size: 170000000,
                source: 'Demo'
            },
            {
                id: 'demo-3',
                name: 'SoundHelix Song 1 (Demo Audio MP3)',
                url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
                type: 'audio',
                ext: 'MP3',
                size: 8900000,
                source: 'Demo'
            },
            {
                id: 'demo-4',
                name: 'SoundHelix Song 2 (Demo Audio MP3)',
                url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
                type: 'audio',
                ext: 'MP3',
                size: 10200000,
                source: 'Demo'
            }
        ];

        // ============================================================
        // 2. STATE MANAGEMENT
        // ============================================================
        const state = {
            playlist: [],
            currentIndex: -1,
            filter: 'all', // all | video | audio | fav
            searchQuery: '',
            isShuffle: false,
            repeatMode: 'all', // none | all | one
            favorites: JSON.parse(safeStorageGet('gitstream_favorites', '[]') || '[]'),
            repoHistory: JSON.parse(safeStorageGet('gitstream_repo_history', '[]') || '[]'),
            githubToken: safeStorageGet('gitstream_github_token', ''),
            githubAuthScheme: 'Bearer',
            githubUser: null,
            userRepos: [],
            activeBlobUrl: null,
            audioContext: null,
            analyser: null,
            eqBass: null,
            eqMid: null,
            eqTreble: null,
            sourceNode: null,
            isWebAudioReady: false,
            animationFrameId: null
        };

        // ============================================================
        // 3. DOM ELEMENTS
        // ============================================================
        const el = {
            media: document.getElementById('media-element'),
            playerStage: document.getElementById('player-stage'),
            audioOverlay: document.getElementById('audio-overlay'),
            audioOverlayTitle: document.getElementById('audio-overlay-title'),
            vinylDisc: document.getElementById('vinyl-disc'),
            visualizerCanvas: document.getElementById('visualizer-canvas'),
            playerLoading: document.getElementById('player-loading'),
            playerLoadingText: document.getElementById('player-loading-text'),
            embedBlockedBox: document.getElementById('embed-blocked-box'),
            embedBlockedTitle: document.getElementById('embed-blocked-title'),
            embedBlockedDesc: document.getElementById('embed-blocked-desc'),
            btnBlockedOpenTab: document.getElementById('btn-blocked-open-tab'),
            btnBlockedOpenReleases: document.getElementById('btn-blocked-open-releases'),
            btnBlockedDownloadToken: document.getElementById('btn-blocked-download-token'),
            btnBlockedCopyCurl: document.getElementById('btn-blocked-copy-curl'),
            btnBlockedCopyApi: document.getElementById('btn-blocked-copy-api'),
            btnBlockedRetry: document.getElementById('btn-blocked-retry'),
            btnBlockedPlayDemo: document.getElementById('btn-blocked-play-demo'),
            centerPlayOverlay: document.getElementById('center-play-overlay'),
            centerPlayIcon: document.getElementById('center-play-icon'),

            currentTitle: document.getElementById('current-title'),
            currentMeta: document.getElementById('current-meta'),
            currentFormatBadge: document.getElementById('current-format-badge'),
            btnToggleFavCurrent: document.getElementById('btn-toggle-fav-current'),
            btnCopyUrl: document.getElementById('btn-copy-url'),
            btnOpenExternal: document.getElementById('btn-open-external'),

            seekBar: document.getElementById('seek-bar'),
            timeCurrent: document.getElementById('time-current'),
            timeDuration: document.getElementById('time-duration'),
            btnPlayPause: document.getElementById('btn-play-pause'),
            playPauseIcon: document.getElementById('play-pause-icon'),
            btnPrev: document.getElementById('btn-prev'),
            btnNext: document.getElementById('btn-next'),
            btnShuffle: document.getElementById('btn-shuffle'),
            btnRepeat: document.getElementById('btn-repeat'),
            repeatOneBadge: document.getElementById('repeat-one-badge'),
            btnMute: document.getElementById('btn-mute'),
            volumeIcon: document.getElementById('volume-icon'),
            volumeBar: document.getElementById('volume-bar'),
            selectSpeed: document.getElementById('select-speed'),
            selectEq: document.getElementById('select-eq'),
            btnToggleEqPanel: document.getElementById('btn-toggle-eq-panel'),
            eqPanel: document.getElementById('eq-panel'),
            eqBassSlider: document.getElementById('eq-bass-slider'),
            eqMidSlider: document.getElementById('eq-mid-slider'),
            eqTrebleSlider: document.getElementById('eq-treble-slider'),
            eqBassVal: document.getElementById('eq-bass-val'),
            eqMidVal: document.getElementById('eq-mid-val'),
            eqTrebleVal: document.getElementById('eq-treble-val'),
            btnPip: document.getElementById('btn-pip'),
            btnFullscreen: document.getElementById('btn-fullscreen'),

            playlistCount: document.getElementById('playlist-count'),
            playlistContainer: document.getElementById('playlist-container'),
            searchInput: document.getElementById('search-input'),
            filterTabs: document.querySelectorAll('.filter-tab'),
            statusSource: document.getElementById('status-source'),
            btnQuickPlayDemo: document.getElementById('btn-quick-play-demo'),
            checkboxAutoplay: document.getElementById('checkbox-autoplay'),
            btnLoadDemo: document.getElementById('btn-load-demo'),

            quickRepoForm: document.getElementById('quick-repo-form'),
            inputRepo: document.getElementById('input-repo'),
            inputBranch: document.getElementById('input-branch'),
            inputPath: document.getElementById('input-path'),
            checkboxRecursive: document.getElementById('checkbox-recursive'),
            btnQuickMyRepos: document.getElementById('btn-quick-my-repos'),
            btnFetchRepo: document.getElementById('btn-fetch-repo'),
            repoHistoryContainer: document.getElementById('repo-history-container'),
            repoHistoryList: document.getElementById('repo-history-list'),
            btnClearHistory: document.getElementById('btn-clear-history'),

            // Auth & Repo Browser
            btnOpenLogin: document.getElementById('btn-open-login'),
            userProfileBar: document.getElementById('user-profile-bar'),
            userAvatar: document.getElementById('user-avatar'),
            userName: document.getElementById('user-name'),
            btnOpenRepos: document.getElementById('btn-open-repos'),
            btnLogout: document.getElementById('btn-logout'),
            loginModal: document.getElementById('login-modal'),
            loginForm: document.getElementById('login-form'),
            loginErrorBox: document.getElementById('login-error-box'),
            loginErrorText: document.getElementById('login-error-text'),
            inputPat: document.getElementById('input-pat'),
            checkboxRememberToken: document.getElementById('checkbox-remember-token'),
            btnSubmitLogin: document.getElementById('btn-submit-login'),
            reposModal: document.getElementById('repos-modal'),
            myReposCount: document.getElementById('my-repos-count'),
            searchMyRepos: document.getElementById('search-my-repos'),
            btnRefreshRepos: document.getElementById('btn-refresh-repos'),
            myReposList: document.getElementById('my-repos-list'),

            sourceModal: document.getElementById('source-modal'),
            shortcutsModal: document.getElementById('shortcuts-modal'),
            btnOpenSourceModal: document.getElementById('btn-open-source-modal'),
            btnOpenShortcuts: document.getElementById('btn-open-shortcuts'),
            inputJsonFile: document.getElementById('input-json-file'),
            textareaRawUrls: document.getElementById('textarea-raw-urls'),
            btnImportRawUrls: document.getElementById('btn-import-raw-urls'),
            toastContainer: document.getElementById('toast-container')
        };

        // ============================================================
        // 5. GITHUB API, AUTH & REPO BROWSER
        // ============================================================
        function getGitHubHeaders(accept = 'application/vnd.github+json', tokenOverride = null, schemeOverride = null) {
            const headers = {
                'Accept': accept,
                'X-GitHub-Api-Version': '2022-11-28'
            };
            const token = (tokenOverride !== null ? tokenOverride : state.githubToken || '').trim();
            if (token) {
                const scheme = schemeOverride || state.githubAuthScheme || 'Bearer';
                headers['Authorization'] = `${scheme} ${token}`;
            }
            return headers;
        }

        function setLoginError(msg) {
            if (!el.loginErrorBox || !el.loginErrorText) return;
            if (!msg) {
                el.loginErrorBox.classList.add('hidden');
                el.loginErrorText.textContent = '';
            } else {
                el.loginErrorText.textContent = msg;
                el.loginErrorBox.classList.remove('hidden');
            }
        }

        async function authenticateGitHub(rawToken, remember = true) {
            const token = String(rawToken || '').trim().replace(/\s+/g, '');
            if (!token) {
                setLoginError('Vui lòng nhập GitHub Personal Access Token.');
                return;
            }

            setLoginError('');
            el.btnSubmitLogin.disabled = true;
            el.btnSubmitLogin.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i><span>Đang xác thực...</span>`;

            try {
                // Thử Bearer trước (chuẩn cho cả ghp_ và github_pat_)
                let schemeUsed = 'Bearer';
                let res = await fetch('https://api.github.com/user', {
                    headers: getGitHubHeaders('application/vnd.github+json', token, 'Bearer')
                });

                // Fallback sang "token <pat>" nếu gặp 401 trên một số loại token cũ
                if (res.status === 401) {
                    const fallbackRes = await fetch('https://api.github.com/user', {
                        headers: getGitHubHeaders('application/vnd.github+json', token, 'token')
                    });
                    if (fallbackRes.ok) {
                        res = fallbackRes;
                        schemeUsed = 'token';
                    }
                }

                if (!res.ok) {
                    if (res.status === 401) {
                        throw new Error('HTTP 401: Token không đúng, đã hết hạn hoặc bị thu hồi. Vui lòng tạo token mới trên GitHub.');
                    } else if (res.status === 403) {
                        throw new Error('HTTP 403: Vượt giới hạn gọi API (Rate Limit) hoặc token thiếu quyền truy cập.');
                    } else {
                        throw new Error(`HTTP ${res.status}: Không thể xác thực với GitHub API.`);
                    }
                }

                const user = await res.json();
                state.githubToken = token;
                state.githubAuthScheme = schemeUsed;
                state.githubUser = user;

                if (remember) {
                    safeStorageSet('gitstream_github_token', token);
                } else {
                    safeStorageRemove('gitstream_github_token');
                }

                updateAuthUI();
                el.loginModal.classList.add('hidden');
                el.inputPat.value = '';
                showToast(`Xin chào, ${user.name || user.login}! Đã đăng nhập GitHub.`, 'success');
                fetchUserRepos();
            } catch (err) {
                const isNetworkErr = err.name === 'TypeError' && /fetch|network/i.test(err.message);
                const msg = isNetworkErr
                    ? 'Lỗi mạng hoặc CORS khi kết nối tới api.github.com. Hãy kiểm tra kết nối Internet hoặc tiện ích chặn quảng cáo.'
                    : (err.message || 'Đăng nhập GitHub thất bại.');
                setLoginError(msg);
                showToast(msg, 'error');
            } finally {
                el.btnSubmitLogin.disabled = false;
                el.btnSubmitLogin.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i><span>Xác thực &amp; Đăng nhập</span>`;
            }
        }

        function logoutGitHub() {
            state.githubToken = '';
            state.githubUser = null;
            state.userRepos = [];
            safeStorageRemove('gitstream_github_token');
            updateAuthUI();
            showToast('Đã đăng xuất khỏi GitHub.', 'info');
        }

        function updateAuthUI() {
            if (state.githubUser) {
                el.btnOpenLogin.classList.add('hidden');
                el.userProfileBar.classList.remove('hidden');
                el.userProfileBar.classList.add('flex');
                el.userAvatar.src = state.githubUser.avatar_url;
                el.userName.textContent = state.githubUser.name || state.githubUser.login;
                el.btnQuickMyRepos.classList.remove('hidden');
            } else {
                el.btnOpenLogin.classList.remove('hidden');
                el.userProfileBar.classList.add('hidden');
                el.userProfileBar.classList.remove('flex');
                el.btnQuickMyRepos.classList.add('hidden');
            }
        }

        async function fetchUserRepos() {
            if (!state.githubToken) return;
            el.myReposList.innerHTML = `<div class="py-10 text-center text-slate-400 text-xs"><i class="fa-solid fa-spinner animate-spin text-xl text-cyan-400 mb-2 block"></i>Đang tải danh sách kho lưu trữ...</div>`;
            try {
                const res = await fetch('https://api.github.com/user/repos?visibility=all&affiliation=owner,collaborator,organization_member&per_page=100&sort=updated', {
                    headers: getGitHubHeaders()
                });
                if (!res.ok) throw new Error('Không thể tải danh sách Repo.');
                state.userRepos = await res.json();
                renderUserRepos();
            } catch (err) {
                el.myReposList.innerHTML = `<div class="py-8 text-center text-rose-400 text-xs">${err.message}</div>`;
            }
        }

        function renderUserRepos() {
            const q = el.searchMyRepos.value.trim().toLowerCase();
            const filtered = state.userRepos.filter(r =>
                r.full_name.toLowerCase().includes(q) || (r.description && r.description.toLowerCase().includes(q))
            );
            el.myReposCount.textContent = filtered.length;
            el.myReposList.innerHTML = '';

            if (filtered.length === 0) {
                el.myReposList.innerHTML = `<div class="py-10 text-center text-slate-500 text-xs">Không tìm thấy kho lưu trữ phù hợp.</div>`;
                return;
            }

            filtered.forEach(repo => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'w-full text-left p-3 rounded-xl bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border hover:border-cyan-500/50 transition flex items-center justify-between gap-3';
                const badge = repo.private
                    ? `<span class="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-semibold shrink-0"><i class="fa-solid fa-lock mr-1"></i>Private</span>`
                    : `<span class="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold shrink-0"><i class="fa-solid fa-globe mr-1"></i>Public</span>`;

                item.innerHTML = `
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <p class="text-sm font-semibold text-slate-100 truncate">${repo.full_name}</p>
                            ${badge}
                        </div>
                        <p class="text-[11px] text-slate-400 truncate mt-0.5">${repo.description || 'Không có mô tả'} • Nhánh mặc định: <span class="font-mono text-slate-300">${repo.default_branch}</span></p>
                    </div>
                    <i class="fa-solid fa-chevron-right text-xs text-slate-500 shrink-0"></i>
                `;
                item.addEventListener('click', () => {
                    el.inputRepo.value = repo.full_name;
                    el.inputBranch.value = repo.default_branch || 'main';
                    el.inputPath.value = '';
                    el.reposModal.classList.add('hidden');
                    fetchGitHubRepo(repo.owner.login, repo.name, repo.default_branch || 'main', '');
                });
                el.myReposList.appendChild(item);
            });
        }

        function parseGitHubInput(rawInput) {
            const trimmed = rawInput.trim().replace(/\/+$/, '');
            // Handle full URL: https://github.com/owner/repo/...
            const urlMatch = trimmed.match(/github\.com\/([^\/]+)\/([^\/]+)/i);
            if (urlMatch) {
                return { owner: urlMatch[1], repo: urlMatch[2].replace(/\.git$/i, '') };
            }
            // Handle short format: owner/repo
            const shortMatch = trimmed.match(/^([^\/]+)\/([^\/]+)$/);
            if (shortMatch) {
                return { owner: shortMatch[1], repo: shortMatch[2].replace(/\.git$/i, '') };
            }
            return null;
        }

        async function fetchGitHubRepo(owner, repo, branch = 'main', path = '') {
            const cleanPath = path.trim().replace(/^\/+|\/+$/g, '');
            const isRecursive = el.checkboxRecursive.checked;

            el.btnFetchRepo.disabled = true;
            el.btnFetchRepo.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i><span>Đang quét...</span>`;

            try {
                // Check repo metadata to know if it's private
                let isPrivate = false;
                try {
                    const metaRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
                        headers: getGitHubHeaders()
                    });
                    if (metaRes.status === 404 && !state.githubToken) {
                        el.loginModal.classList.remove('hidden');
                        setLoginError(`Repo "${owner}/${repo}" có thể là Private (Riêng tư). Vui lòng đăng nhập bằng GitHub Token (PAT) có quyền truy cập repo này.`);
                        throw new Error(`Không thể truy cập "${owner}/${repo}". Hãy đăng nhập GitHub Token trước.`);
                    }
                    if (metaRes.ok) {
                        const meta = await metaRes.json();
                        isPrivate = Boolean(meta.private);
                        if (!branch) branch = meta.default_branch || 'main';
                    }
                } catch (metaErr) {
                    if (!state.githubToken && metaErr.message && metaErr.message.includes('Không thể truy cập')) {
                        throw metaErr;
                    }
                }

                let mediaItems = [];

                if (isRecursive) {
                    // Recursive Scan using Git Trees API
                    const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
                    const res = await fetch(treeUrl, { headers: getGitHubHeaders() });
                    if (res.status === 403) throw new Error('Đã chạm giới hạn GitHub API (Rate Limit). Hãy đăng nhập GitHub để tăng lên 5000 req/giờ.');
                    if (res.status === 404) throw new Error('Không tìm thấy Repo hoặc nhánh này trên GitHub.');
                    if (res.ok) {
                        const treeData = await res.json();
                        const prefix = cleanPath ? cleanPath + '/' : '';

                        mediaItems = (treeData.tree || [])
                            .filter(node => node.type === 'blob' && (!prefix || node.path.startsWith(prefix)))
                            .map(node => {
                                const fileName = node.path.split('/').pop();
                                const detected = detectMediaType(fileName);
                                if (!detected) return null;
                                const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${node.path}`;
                                const apiContentUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${node.path}?ref=${encodeURIComponent(branch)}`;
                                return {
                                    id: `gh-${node.sha || node.path}`,
                                    name: fileName,
                                    url: rawUrl,
                                    apiUrl: apiContentUrl,
                                    isPrivate,
                                    type: detected.type,
                                    ext: detected.ext,
                                    size: node.size || 0,
                                    source: `${owner}/${repo}${isPrivate ? ' (Private)' : ''}`
                                };
                            })
                            .filter(Boolean);
                    }
                } else {
                    // Single folder scan via Contents API
                    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${cleanPath}?ref=${encodeURIComponent(branch)}`;
                    const res = await fetch(apiUrl, { headers: getGitHubHeaders() });
                    if (res.status === 403) throw new Error('Đã chạm giới hạn GitHub API (Rate Limit). Hãy đăng nhập GitHub để tăng lên 5000 req/giờ.');
                    if (res.status === 404) throw new Error('Không tìm thấy Repo, nhánh hoặc thư mục này trên GitHub.');
                    if (res.ok) {
                        const data = await res.json();
                        const items = Array.isArray(data) ? data : [data];

                        mediaItems = items
                            .filter(item => item.type === 'file')
                            .map(item => {
                                const detected = detectMediaType(item.name);
                                if (!detected) return null;
                                const directUrl = item.download_url || `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${item.path}`;
                                const apiContentUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${item.path}?ref=${encodeURIComponent(branch)}`;
                                return {
                                    id: `gh-${item.sha || item.path}`,
                                    name: item.name,
                                    url: directUrl,
                                    apiUrl: apiContentUrl,
                                    isPrivate,
                                    type: detected.type,
                                    ext: detected.ext,
                                    size: item.size || 0,
                                    source: `${owner}/${repo}${isPrivate ? ' (Private)' : ''}`
                                };
                            })
                            .filter(Boolean);
                    }
                }

                // Quét thêm các tệp video/nhạc đính kèm trong GitHub Releases (Assets)
                try {
                    const relRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=30`, {
                        headers: getGitHubHeaders()
                    });
                    if (relRes.ok) {
                        const releases = await relRes.json();
                        releases.forEach(release => {
                            const tag = release.tag_name || release.name || 'release';
                            (release.assets || []).forEach(asset => {
                                const detected = detectMediaType(asset.name);
                                if (!detected) return;
                                mediaItems.push({
                                    id: `rel-${asset.id}`,
                                    name: asset.name,
                                    url: asset.browser_download_url,
                                    apiUrl: asset.url,
                                    isReleaseAsset: true,
                                    isPrivate,
                                    type: detected.type,
                                    ext: detected.ext,
                                    size: asset.size || 0,
                                    source: `${owner}/${repo} • Release ${tag}${isPrivate ? ' (Private)' : ''}`
                                });
                            });
                        });
                    }
                } catch (_) {}

                if (mediaItems.length === 0) {
                    showToast('Không tìm thấy tệp video/nhạc hỗ trợ trong kho lưu trữ hoặc Releases.', 'warning');
                    return;
                }

                state.playlist = mediaItems;
                state.currentIndex = 0;
                el.statusSource.textContent = `Nguồn: ${owner}/${repo} (${branch})`;
                saveRepoHistory(`${owner}/${repo}`, branch, cleanPath);
                renderPlaylist();
                loadTrack(0, true);
                showToast(`Đã tìm thấy ${mediaItems.length} tệp media từ ${owner}/${repo}!`, 'success');

            } catch (err) {
                showToast(err.message || 'Có lỗi xảy ra khi kết nối GitHub.', 'error');
            } finally {
                el.btnFetchRepo.disabled = false;
                el.btnFetchRepo.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i><span>Quét Repo</span>`;
            }
        }

        function saveRepoHistory(repoStr, branch, path) {
            const entry = { repo: repoStr, branch, path };
            state.repoHistory = state.repoHistory.filter(h => !(h.repo === repoStr && h.branch === branch && h.path === path));
            state.repoHistory.unshift(entry);
            state.repoHistory = state.repoHistory.slice(0, 6);
            safeStorageSet('gitstream_repo_history', JSON.stringify(state.repoHistory));
            renderRepoHistory();
        }

        function renderRepoHistory() {
            if (state.repoHistory.length === 0) {
                el.repoHistoryContainer.classList.add('hidden');
                return;
            }
            el.repoHistoryContainer.classList.remove('hidden');
            el.repoHistoryList.innerHTML = '';
            state.repoHistory.forEach(item => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'px-2 py-0.5 rounded-lg bg-cyber-bg hover:bg-cyber-cardHover border border-cyber-border text-slate-300 hover:text-cyan-300 transition';
                btn.textContent = item.path ? `${item.repo}/${item.path}` : item.repo;
                btn.addEventListener('click', () => {
                    el.inputRepo.value = item.repo;
                    el.inputBranch.value = item.branch || 'main';
                    el.inputPath.value = item.path || '';
                    const parsed = parseGitHubInput(item.repo);
                    if (parsed) fetchGitHubRepo(parsed.owner, parsed.repo, item.branch, item.path);
                });
                el.repoHistoryList.appendChild(btn);
            });
        }

        // ============================================================
        // 6. WEB AUDIO API (3-BAND EQUALIZER & VISUALIZER)
        // ============================================================
        function initWebAudio() {
            if (state.isWebAudioReady) return;
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (!AudioCtx) return;

                state.audioContext = new AudioCtx();
                state.sourceNode = state.audioContext.createMediaElementSource(el.media);

                state.eqBass = state.audioContext.createBiquadFilter();
                state.eqBass.type = 'lowshelf';
                state.eqBass.frequency.value = 120;

                state.eqMid = state.audioContext.createBiquadFilter();
                state.eqMid.type = 'peaking';
                state.eqMid.frequency.value = 1000;
                state.eqMid.Q.value = 1;

                state.eqTreble = state.audioContext.createBiquadFilter();
                state.eqTreble.type = 'highshelf';
                state.eqTreble.frequency.value = 6000;

                state.analyser = state.audioContext.createAnalyser();
                state.analyser.fftSize = 128;

                state.sourceNode.connect(state.eqBass);
                state.eqBass.connect(state.eqMid);
                state.eqMid.connect(state.eqTreble);
                state.eqTreble.connect(state.analyser);
                state.analyser.connect(state.audioContext.destination);

                state.isWebAudioReady = true;
                applyEqualizerPreset(el.selectEq.value);
                drawVisualizer();
            } catch (err) {
                console.warn('Web Audio API fallback (CORS):', err.message);
            }
        }

        function setEQBands(bass, mid, treble) {
            el.eqBassSlider.value = bass;
            el.eqMidSlider.value = mid;
            el.eqTrebleSlider.value = treble;
            el.eqBassVal.textContent = `${bass > 0 ? '+' : ''}${bass} dB`;
            el.eqMidVal.textContent = `${mid > 0 ? '+' : ''}${mid} dB`;
            el.eqTrebleVal.textContent = `${treble > 0 ? '+' : ''}${treble} dB`;
            if (state.eqBass) state.eqBass.gain.value = bass;
            if (state.eqMid) state.eqMid.gain.value = mid;
            if (state.eqTreble) state.eqTreble.gain.value = treble;
        }

        function applyEqualizerPreset(preset) {
            const presets = {
                flat: [0, 0, 0],
                bass: [8, 1, -1],
                vocal: [-2, 6, 3],
                rock: [6, -1, 6],
                pop: [3, 4, 2]
            };
            const [b, m, t] = presets[preset] || [0, 0, 0];
            setEQBands(b, m, t);
        }

        function drawVisualizer() {
            const canvas = el.visualizerCanvas;
            const ctx = canvas.getContext('2d');

            function renderFrame() {
                state.animationFrameId = requestAnimationFrame(renderFrame);
                if (!state.analyser || el.audioOverlay.classList.contains('hidden')) return;

                const width = canvas.width = canvas.clientWidth;
                const height = canvas.height = canvas.clientHeight;
                const bufferLength = state.analyser.frequencyBinCount;
                const dataArray = new Uint8Array(bufferLength);
                state.analyser.getByteFrequencyData(dataArray);

                ctx.clearRect(0, 0, width, height);
                const barWidth = (width / bufferLength) * 1.6;
                let x = 0;

                for (let i = 0; i < bufferLength; i++) {
                    const barHeight = Math.max(4, (dataArray[i] / 255) * height);
                    const grad = ctx.createLinearGradient(0, height, 0, height - barHeight);
                    grad.addColorStop(0, '#06b6d4');
                    grad.addColorStop(1, '#a855f7');

                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.roundRect(x, height - barHeight, barWidth - 2, barHeight, 4);
                    ctx.fill();

                    x += barWidth;
                    if (x > width) break;
                }
            }
            renderFrame();
        }

        // ============================================================
        // 7. PLAYER CORE CONTROLS
        // ============================================================
        async function loadTrack(index, autoPlay = true) {
            if (index < 0 || index >= state.playlist.length) return;
            state.currentIndex = index;
            const track = state.playlist[index];

            // Ẩn khung thông báo chặn nhúng mỗi khi chuyển bài mới
            if (el.embedBlockedBox) {
                el.embedBlockedBox.classList.add('hidden');
            }

            // Revoke previous Blob URL to free memory
            if (state.activeBlobUrl) {
                URL.revokeObjectURL(state.activeBlobUrl);
                state.activeBlobUrl = null;
            }

            el.currentTitle.textContent = track.name;
            el.currentMeta.textContent = `${track.source} • ${formatBytes(track.size)}`;
            el.currentFormatBadge.textContent = track.ext;
            el.audioOverlayTitle.textContent = track.name;
            if (el.btnOpenExternal) {
                el.btnOpenExternal.href = track.url || '#';
            }
            if (el.btnBlockedOpenTab) {
                el.btnBlockedOpenTab.href = track.url || '#';
            }
            if (el.btnBlockedOpenReleases) {
                const repoMatch = String(track.source || '').match(/^([^/\s]+\/[^/\s]+)/);
                el.btnBlockedOpenReleases.href = repoMatch
                    ? `https://github.com/${repoMatch[1]}/releases`
                    : (track.url || '#');
            }

            if (track.type === 'audio') {
                el.audioOverlay.classList.remove('hidden');
            } else {
                el.audioOverlay.classList.add('hidden');
            }

            updateCurrentFavButton();
            renderPlaylist();

            // Với tệp Private Release Asset dung lượng lớn / bị chặn CORS: hiển thị luôn hộp mở tab mới để thao tác nhanh
            if (track.isPrivate && track.isReleaseAsset) {
                el.playerLoading.classList.add('hidden');
                el.media.removeAttribute('src');
                el.media.load();
                if (el.embedBlockedBox) {
                    el.embedBlockedTitle.textContent = `Private Release Asset (${formatBytes(track.size)})`;
                    el.embedBlockedDesc.textContent = 'Tệp nằm trong Release riêng tư của GitHub nên trình duyệt không phát trực tiếp trong khung nhúng được. Nhấn "Mở ở Tab mới" để xem hoặc tải tệp.';
                    el.embedBlockedBox.classList.remove('hidden');
                }
                return;
            }

            let playUrl = track.url;

            // Private Repo (file trong thư mục Code): Fetch using GitHub API + Bearer Token -> Blob URL
            if (track.isPrivate && state.githubToken && track.apiUrl) {
                el.playerLoadingText.textContent = 'Đang tải tệp từ Repo riêng tư (Private)...';
                el.playerLoading.classList.remove('hidden');
                try {
                    const acceptHeader = track.isReleaseAsset
                        ? 'application/octet-stream'
                        : 'application/vnd.github.raw';

                    if (track.isReleaseAsset) {
                        // Thử lấy signed redirect URL (Location) để gán trực tiếp cho <video> tránh lỗi CORS/blob lớn
                        let signedUrl = '';
                        try {
                            const redirectRes = await fetch(track.apiUrl, {
                                headers: getGitHubHeaders(acceptHeader),
                                redirect: 'manual'
                            });
                            if (redirectRes.type === 'opaqueredirect' || (redirectRes.status >= 300 && redirectRes.status < 400)) {
                                const loc = redirectRes.headers.get('Location');
                                if (loc) signedUrl = loc;
                            }
                        } catch (_) {}

                        if (signedUrl) {
                            playUrl = signedUrl;
                        } else {
                            // Nếu không đọc được Location do sandbox/CORS, thử tải Blob với đúng MIME type
                            const res = await fetch(track.apiUrl, {
                                headers: getGitHubHeaders(acceptHeader)
                            });
                            if (!res.ok) throw new Error(`Không thể tải tệp Private Release Asset (Mã ${res.status}).`);
                            const rawBlob = await res.blob();
                            const fallbackMime = track.type === 'video' ? 'video/mp4' : 'audio/mpeg';
                            const typedBlob = new Blob([rawBlob], {
                                type: rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : fallbackMime
                            });
                            state.activeBlobUrl = URL.createObjectURL(typedBlob);
                            playUrl = state.activeBlobUrl;
                        }
                    } else {
                        const res = await fetch(track.apiUrl, {
                            headers: getGitHubHeaders(acceptHeader)
                        });
                        if (!res.ok) throw new Error(`Không thể tải tệp Private (Mã ${res.status}).`);
                        const rawBlob = await res.blob();
                        const fallbackMime = track.type === 'video' ? 'video/mp4' : 'audio/mpeg';
                        const typedBlob = new Blob([rawBlob], {
                            type: rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : fallbackMime
                        });
                        state.activeBlobUrl = URL.createObjectURL(typedBlob);
                        playUrl = state.activeBlobUrl;
                    }
                } catch (err) {
                    el.playerLoading.classList.add('hidden');
                    showToast(err.message || 'Lỗi tải tệp từ Repo riêng tư.', 'error');
                    return;
                } finally {
                    el.playerLoadingText.textContent = 'Đang tải luồng phát...';
                }
            }

            el.media.src = playUrl;
            el.media.playbackRate = parseFloat(el.selectSpeed.value) || 1;

            if (autoPlay) {
                if (track.type === 'audio') {
                    initWebAudio();
                    if (state.audioContext && state.audioContext.state === 'suspended') {
                        state.audioContext.resume();
                    }
                }
                el.media.play().catch(() => {
                    showToast('Nhấn nút Phát để bắt đầu phát tệp media.', 'info');
                });
            }
        }

        function togglePlayPause() {
            if (!el.media.src && state.playlist.length > 0) {
                loadTrack(0, true);
                return;
            }
            if (el.media.paused) {
                initWebAudio();
                if (state.audioContext && state.audioContext.state === 'suspended') {
                    state.audioContext.resume();
                }
                el.media.play().catch(() => {});
            } else {
                el.media.pause();
            }
        }

        function playNext() {
            if (state.playlist.length === 0) return;
            if (state.isShuffle && state.playlist.length > 1) {
                let randIdx = state.currentIndex;
                while (randIdx === state.currentIndex) {
                    randIdx = Math.floor(Math.random() * state.playlist.length);
                }
                loadTrack(randIdx, true);
            } else {
                const nextIdx = (state.currentIndex + 1) % state.playlist.length;
                if (nextIdx === 0 && state.repeatMode === 'none') return;
                loadTrack(nextIdx, true);
            }
        }

        function playPrev() {
            if (state.playlist.length === 0) return;
            if (el.media.currentTime > 3) {
                el.media.currentTime = 0;
                return;
            }
            const prevIdx = (state.currentIndex - 1 + state.playlist.length) % state.playlist.length;
            loadTrack(prevIdx, true);
        }

        function updateVolumeIcon() {
            if (el.media.muted || el.media.volume === 0) {
                el.volumeIcon.className = 'fa-solid fa-volume-xmark text-sm text-rose-400';
            } else if (el.media.volume < 0.5) {
                el.volumeIcon.className = 'fa-solid fa-volume-low text-sm';
            } else {
                el.volumeIcon.className = 'fa-solid fa-volume-high text-sm';
            }
        }

        // ============================================================
        // 8. FAVORITES & PLAYLIST RENDERING
        // ============================================================
        function isFavorite(url) {
            return state.favorites.includes(url);
        }

        function toggleFavorite(url) {
            if (isFavorite(url)) {
                state.favorites = state.favorites.filter(u => u !== url);
                showToast('Đã xóa khỏi danh sách yêu thích.', 'info');
            } else {
                state.favorites.push(url);
                showToast('Đã thêm vào danh sách yêu thích!', 'success');
            }
            safeStorageSet('gitstream_favorites', JSON.stringify(state.favorites));
            updateCurrentFavButton();
            renderPlaylist();
        }

        function updateCurrentFavButton() {
            const track = state.playlist[state.currentIndex];
            if (!track) return;
            const fav = isFavorite(track.url);
            el.btnToggleFavCurrent.innerHTML = fav
                ? `<i class="fa-solid fa-heart text-rose-500"></i><span class="text-rose-400">Đã thích</span>`
                : `<i class="fa-regular fa-heart"></i><span>Yêu thích</span>`;
        }

        function renderPlaylist() {
            const query = state.searchQuery.toLowerCase();
            const filtered = state.playlist.map((item, idx) => ({ item, idx })).filter(({ item }) => {
                if (state.filter === 'video' && item.type !== 'video') return false;
                if (state.filter === 'audio' && item.type !== 'audio') return false;
                if (state.filter === 'fav' && !isFavorite(item.url)) return false;
                if (query && !item.name.toLowerCase().includes(query)) return false;
                return true;
            });

            if (el.playlistCount) {
                el.playlistCount.textContent = filtered.length;
            }
            if (!el.playlistContainer) return;
            el.playlistContainer.innerHTML = '';

            filtered.forEach(({ item, idx }) => {
                const isActive = idx === state.currentIndex;
                const fav = isFavorite(item.url);

                const row = document.createElement('div');
                row.className = `group flex items-center gap-3 p-2.5 rounded-xl border cursor-pointer transition ${
                    isActive
                        ? 'bg-cyan-500/15 border-cyan-500/50 shadow-md'
                        : 'bg-cyber-bg/60 border-cyber-border/70 hover:bg-cyber-cardHover hover:border-slate-600'
                }`;

                const iconBox = isActive
                    ? `<div class="flex items-end justify-center gap-0.5 h-4 w-5">
                           <span class="w-1 bg-cyan-400 rounded-full eq-bar-1"></span>
                           <span class="w-1 bg-purple-400 rounded-full eq-bar-2"></span>
                           <span class="w-1 bg-cyan-400 rounded-full eq-bar-3"></span>
                       </div>`
                    : item.type === 'video'
                        ? `<i class="fa-solid fa-film text-cyan-400"></i>`
                        : `<i class="fa-solid fa-music text-purple-400"></i>`;

                row.innerHTML = `
                    <div class="w-9 h-9 rounded-lg bg-slate-900 border border-cyber-border flex items-center justify-center shrink-0">
                        ${iconBox}
                    </div>
                    <div class="flex-1 min-w-0">
                        <p class="text-xs sm:text-sm font-medium truncate ${isActive ? 'text-cyan-300' : 'text-slate-200'}">${item.name}</p>
                        <div class="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                            <span class="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">${item.ext}</span>
                            <span>${formatBytes(item.size)}</span>
                        </div>
                    </div>
                    <button class="btn-fav-item p-2 rounded-lg text-slate-500 hover:text-rose-400 transition shrink-0" title="Yêu thích">
                        <i class="${fav ? 'fa-solid fa-heart text-rose-500' : 'fa-regular fa-heart'}"></i>
                    </button>
                `;

                row.addEventListener('click', (e) => {
                    if (e.target.closest('.btn-fav-item')) return;
                    loadTrack(idx, true);
                });

                row.querySelector('.btn-fav-item').addEventListener('click', (e) => {
                    e.stopPropagation();
                    toggleFavorite(item.url);
                });

                el.playlistContainer.appendChild(row);
            });
        }

        // ============================================================
        // 9. EVENT LISTENERS
        // ============================================================
        // Media Events
        el.media.addEventListener('play', () => {
            el.playPauseIcon.className = 'fa-solid fa-pause';
            el.centerPlayIcon.className = 'fa-solid fa-pause';
            el.vinylDisc.classList.remove('vinyl-paused');
        });
        el.media.addEventListener('pause', () => {
            el.playPauseIcon.className = 'fa-solid fa-play ml-0.5';
            el.centerPlayIcon.className = 'fa-solid fa-play ml-1';
            el.vinylDisc.classList.add('vinyl-paused');
        });
        el.media.addEventListener('loadedmetadata', () => {
            el.playerLoading.classList.add('hidden');
            el.timeDuration.textContent = formatTime(el.media.duration);
        });
        el.media.addEventListener('canplay', () => {
            el.playerLoading.classList.add('hidden');
        });
        el.media.addEventListener('timeupdate', () => {
            if (!el.media.duration) return;
            el.seekBar.value = (el.media.currentTime / el.media.duration) * 100;
            el.timeCurrent.textContent = formatTime(el.media.currentTime);
        });
        el.media.addEventListener('ended', () => {
            if (state.repeatMode === 'one') {
                el.media.currentTime = 0;
                el.media.play().catch(() => {});
            } else if (el.checkboxAutoplay.checked) {
                playNext();
            }
        });
        el.media.addEventListener('error', async () => {
            const track = state.playlist[state.currentIndex];
            // Tự động fallback: tải qua fetch -> Blob URL với đúng MIME type nếu phát trực tiếp từ GitHub bị lỗi
            if (track && !state.activeBlobUrl && track.url && !track.url.startsWith('blob:') && !track.isReleaseAsset) {
                el.playerLoadingText.textContent = 'Đang thử tải luồng dự phòng (Blob)...';
                el.playerLoading.classList.remove('hidden');
                try {
                    const fetchUrl = (track.isPrivate && state.githubToken && track.apiUrl) ? track.apiUrl : track.url;
                    const fetchOpts = (track.isPrivate && state.githubToken)
                        ? { headers: getGitHubHeaders('application/vnd.github.raw') }
                        : {};
                    const res = await fetch(fetchUrl, fetchOpts);
                    if (res.ok) {
                        const rawBlob = await res.blob();
                        const mimeType = track.type === 'video' ? 'video/mp4' : 'audio/mpeg';
                        const typedBlob = new Blob([rawBlob], { type: rawBlob.type && rawBlob.type !== 'application/octet-stream' ? rawBlob.type : mimeType });
                        state.activeBlobUrl = URL.createObjectURL(typedBlob);
                        el.media.src = state.activeBlobUrl;
                        el.media.play().catch(() => {});
                        return;
                    }
                } catch (_) {}
            }
            el.playerLoading.classList.add('hidden');
            if (track && track.source === 'Demo' && state.currentIndex + 1 < state.playlist.length) {
                showToast('Luồng demo hiện tại gặp sự cố, đang chuyển sang video demo kế tiếp...', 'warning');
                loadTrack(state.currentIndex + 1, true);
                return;
            }
            showToast('Không thể phát trực tiếp tệp này trong khung nhúng. Bạn có thể bấm nút "Tab mới" để mở tệp hoặc bấm "Phát Video Demo".', 'error');
        });

        // Player Controls
        el.btnPlayPause.addEventListener('click', togglePlayPause);
        if (el.btnBlockedCopyCurl) {
            el.btnBlockedCopyCurl.addEventListener('click', () => {
                const track = state.playlist[state.currentIndex];
                if (!track) return;
                const targetUrl = track.apiUrl || track.url || '';
                const authPart = state.githubToken ? ` -H "Authorization: ${state.githubAuthScheme || 'Bearer'} ${state.githubToken}"` : '';
                const cmd = `curl -L${authPart} -H "Accept: application/octet-stream" "${targetUrl}" -o "${track.name || 'media.mp4'}"`;
                copyTextFallback(cmd);
            });
        }
        if (el.btnBlockedCopyApi) {
            el.btnBlockedCopyApi.addEventListener('click', () => {
                const track = state.playlist[state.currentIndex];
                if (!track) return;
                copyTextFallback(track.apiUrl || track.url || '');
            });
        }
        if (el.btnBlockedDownloadToken) {
            el.btnBlockedDownloadToken.addEventListener('click', async () => {
                const track = state.playlist[state.currentIndex];
                if (!track) return;
                if (state.githubToken && track.apiUrl) {
                    el.btnBlockedDownloadToken.disabled = true;
                    const oldHtml = el.btnBlockedDownloadToken.innerHTML;
                    el.btnBlockedDownloadToken.innerHTML = `<i class="fa-solid fa-spinner animate-spin"></i><span>Đang lấy link tải...</span>`;
                    try {
                        const res = await fetch(track.apiUrl, {
                            headers: getGitHubHeaders('application/octet-stream'),
                            redirect: 'manual'
                        });
                        if ((res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) && res.headers.get('Location')) {
                            const signedUrl = res.headers.get('Location');
                            const a = document.createElement('a');
                            a.href = signedUrl;
                            a.download = track.name || 'video.mp4';
                            a.target = '_blank';
                            a.rel = 'noopener noreferrer';
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            showToast('Đã khởi tạo liên kết tải tệp Private Release Asset!', 'success');
                            return;
                        }
                        showToast('Trình duyệt chặn đọc link chuyển hướng của Private Release Asset do CORS. Bạn có thể bấm "Copy API Link" hoặc tải trực tiếp trên trang Release của GitHub.', 'warning');
                    } catch (_) {
                        showToast('Không thể lấy link trực tiếp do chính sách CORS của GitHub Release riêng tư.', 'warning');
                    }
                    finally {
                        el.btnBlockedDownloadToken.disabled = false;
                        el.btnBlockedDownloadToken.innerHTML = oldHtml;
                    }
                }
                if (track.url) {
                    window.open(track.url, '_blank', 'noopener,noreferrer');
                }
            });
        }
        if (el.btnBlockedRetry) {
            el.btnBlockedRetry.addEventListener('click', () => {
                if (state.currentIndex >= 0) {
                    loadTrack(state.currentIndex, true);
                }
            });
        }
        if (el.btnBlockedPlayDemo) {
            el.btnBlockedPlayDemo.addEventListener('click', () => {
                state.playlist = [...DEMO_PLAYLIST];
                el.statusSource.textContent = 'Nguồn: Demo Playlist';
                renderPlaylist();
                loadTrack(0, true);
                showToast('Đang phát Video Demo trực tiếp!', 'success');
            });
        }
        el.centerPlayOverlay.addEventListener('click', togglePlayPause);
        el.btnNext.addEventListener('click', playNext);
        el.btnPrev.addEventListener('click', playPrev);

        el.seekBar.addEventListener('input', () => {
            if (!el.media.duration) return;
            el.media.currentTime = (el.seekBar.value / 100) * el.media.duration;
        });

        el.volumeBar.addEventListener('input', () => {
            el.media.volume = parseFloat(el.volumeBar.value);
            el.media.muted = el.media.volume === 0;
            updateVolumeIcon();
        });
        el.btnMute.addEventListener('click', () => {
            el.media.muted = !el.media.muted;
            updateVolumeIcon();
        });

        el.selectSpeed.addEventListener('change', () => {
            el.media.playbackRate = parseFloat(el.selectSpeed.value);
            showToast(`Tốc độ phát: ${el.selectSpeed.value}x`, 'info');
        });

        el.selectEq.addEventListener('change', () => {
            initWebAudio();
            applyEqualizerPreset(el.selectEq.value);
            showToast(`Equalizer: ${el.selectEq.options[el.selectEq.selectedIndex].text}`, 'info');
        });

        el.btnToggleEqPanel.addEventListener('click', () => {
            el.eqPanel.classList.toggle('hidden');
            el.btnToggleEqPanel.classList.toggle('text-purple-400', !el.eqPanel.classList.contains('hidden'));
            el.btnToggleEqPanel.classList.toggle('border-purple-500/50', !el.eqPanel.classList.contains('hidden'));
        });

        [el.eqBassSlider, el.eqMidSlider, el.eqTrebleSlider].forEach(slider => {
            slider.addEventListener('input', () => {
                initWebAudio();
                setEQBands(
                    parseInt(el.eqBassSlider.value, 10),
                    parseInt(el.eqMidSlider.value, 10),
                    parseInt(el.eqTrebleSlider.value, 10)
                );
            });
        });

        el.btnShuffle.addEventListener('click', () => {
            state.isShuffle = !state.isShuffle;
            el.btnShuffle.classList.toggle('text-cyan-400', state.isShuffle);
            el.btnShuffle.classList.toggle('border-cyan-500/60', state.isShuffle);
            showToast(state.isShuffle ? 'Đã bật phát ngẫu nhiên' : 'Đã tắt phát ngẫu nhiên', 'info');
        });

        el.btnRepeat.addEventListener('click', () => {
            const modes = ['all', 'one', 'none'];
            const next = modes[(modes.indexOf(state.repeatMode) + 1) % modes.length];
            state.repeatMode = next;
            el.repeatOneBadge.classList.toggle('hidden', next !== 'one');
            el.btnRepeat.classList.toggle('text-cyan-400', next !== 'none');
            const labels = { all: 'Lặp lại danh sách', one: 'Lặp lại 1 bài', none: 'Tắt lặp lại' };
            showToast(labels[next], 'info');
        });

        el.btnPip.addEventListener('click', async () => {
            try {
                if (document.pictureInPictureElement) {
                    await document.exitPictureInPicture();
                } else if (document.pictureInPictureEnabled && el.media.readyState >= 1) {
                    await el.media.requestPictureInPicture();
                } else {
                    showToast('Trình duyệt không hỗ trợ PiP cho tệp hiện tại.', 'warning');
                }
            } catch (err) {
                showToast('Không thể bật Picture-in-Picture.', 'warning');
            }
        });

        el.btnFullscreen.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                el.playerStage.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
        });

        el.btnToggleFavCurrent.addEventListener('click', () => {
            const track = state.playlist[state.currentIndex];
            if (track) toggleFavorite(track.url);
        });

        el.btnCopyUrl.addEventListener('click', () => {
            const track = state.playlist[state.currentIndex];
            if (track) copyTextFallback(track.url);
        });

        // Repo Form
        el.quickRepoForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const parsed = parseGitHubInput(el.inputRepo.value);
            if (!parsed) {
                showToast('Vui lòng nhập đúng định dạng owner/repo hoặc URL GitHub.', 'warning');
                return;
            }
            const branch = el.inputBranch.value.trim() || 'main';
            const path = el.inputPath.value.trim();
            fetchGitHubRepo(parsed.owner, parsed.repo, branch, path);
        });

        el.btnClearHistory.addEventListener('click', () => {
            state.repoHistory = [];
            safeStorageRemove('gitstream_repo_history');
            renderRepoHistory();
        });

        // Search & Filter Tabs
        el.searchInput.addEventListener('input', (e) => {
            state.searchQuery = e.target.value;
            renderPlaylist();
        });

        el.filterTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                state.filter = tab.dataset.filter;
                el.filterTabs.forEach(t => {
                    t.className = 'filter-tab py-1.5 rounded-lg text-slate-400 hover:text-white transition';
                });
                tab.className = 'filter-tab py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 transition';
                renderPlaylist();
            });
        });

        el.btnLoadDemo.addEventListener('click', () => {
            state.playlist = [...DEMO_PLAYLIST];
            el.statusSource.textContent = 'Nguồn: Demo Playlist';
            loadTrack(0, true);
            showToast('Đã nạp và phát danh sách Demo!', 'success');
        });

        if (el.btnQuickPlayDemo) {
            el.btnQuickPlayDemo.addEventListener('click', () => {
                state.playlist = [...DEMO_PLAYLIST];
                el.statusSource.textContent = 'Nguồn: Demo Playlist';
                loadTrack(0, true);
                showToast('Đang phát Video Demo...', 'success');
            });
        }

        el.btnOpenLogin.addEventListener('click', () => {
            setLoginError('');
            el.loginModal.classList.remove('hidden');
            setTimeout(() => el.inputPat.focus(), 50);
        });
        el.btnLogout.addEventListener('click', logoutGitHub);

        el.loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const token = el.inputPat.value.trim();
            authenticateGitHub(token, el.checkboxRememberToken.checked);
        });

        const openReposModal = () => {
            el.reposModal.classList.remove('hidden');
            if (state.userRepos.length === 0) fetchUserRepos();
        };
        el.btnOpenRepos.addEventListener('click', openReposModal);
        el.btnQuickMyRepos.addEventListener('click', openReposModal);
        el.btnRefreshRepos.addEventListener('click', fetchUserRepos);
        el.searchMyRepos.addEventListener('input', renderUserRepos);

        el.btnOpenSourceModal.addEventListener('click', () => el.sourceModal.classList.remove('hidden'));
        el.btnOpenShortcuts.addEventListener('click', () => el.shortcutsModal.classList.remove('hidden'));
        document.querySelectorAll('[data-close]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById(btn.dataset.close).classList.add('hidden');
            });
        });

        // Import JSON File
        el.inputJsonFile.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                try {
                    const parsed = JSON.parse(ev.target.result);
                    if (!Array.isArray(parsed)) throw new Error('JSON phải là một mảng danh sách.');
                    const imported = parsed.map((item, idx) => {
                        const detected = detectMediaType(item.url || item.name || '') || { type: 'video', ext: 'MEDIA' };
                        return {
                            id: `json-${idx}-${Date.now()}`,
                            name: item.name || `Bài ${idx + 1}`,
                            url: item.url,
                            type: item.type || detected.type,
                            ext: detected.ext,
                            size: item.size || 0,
                            source: 'JSON Import'
                        };
                    }).filter(i => Boolean(i.url));
                    if (imported.length === 0) throw new Error('Không có URL hợp lệ trong tệp JSON.');
                    state.playlist = imported;
                    el.statusSource.textContent = `Nguồn: ${file.name}`;
                    el.sourceModal.classList.add('hidden');
                    loadTrack(0, false);
                    showToast(`Đã nhập ${imported.length} bài từ tệp JSON!`, 'success');
                } catch (err) {
                    showToast(err.message || 'Lỗi đọc tệp JSON.', 'error');
                }
            };
            reader.readAsText(file);
        });

        // Import Raw URLs
        el.btnImportRawUrls.addEventListener('click', () => {
            const lines = el.textareaRawUrls.value.split('\n').map(l => l.trim()).filter(Boolean);
            if (lines.length === 0) {
                showToast('Vui lòng dán ít nhất 1 đường dẫn.', 'warning');
                return;
            }
            const imported = lines.map((url, idx) => {
                const rawName = decodeURIComponent(url.split('/').pop().split('?')[0]) || `Track ${idx + 1}`;
                const detected = detectMediaType(url) || { type: 'video', ext: 'LINK' };
                return {
                    id: `raw-${idx}-${Date.now()}`,
                    name: rawName,
                    url,
                    type: detected.type,
                    ext: detected.ext,
                    size: 0,
                    source: 'Danh sách thủ công'
                };
            });
            state.playlist = imported;
            el.statusSource.textContent = 'Nguồn: URL Thủ công';
            el.sourceModal.classList.add('hidden');
            el.textareaRawUrls.value = '';
            loadTrack(0, false);
            showToast(`Đã nạp ${imported.length} đường dẫn!`, 'success');
        });

        // Keyboard Shortcuts
        document.addEventListener('keydown', (e) => {
            const tag = e.target.tagName.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

            switch (e.code) {
                case 'Space':
                    e.preventDefault();
                    togglePlayPause();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    el.media.currentTime = Math.min(el.media.duration || 0, el.media.currentTime + 5);
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    el.media.currentTime = Math.max(0, el.media.currentTime - 5);
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    el.media.volume = Math.min(1, el.media.volume + 0.05);
                    el.volumeBar.value = el.media.volume;
                    updateVolumeIcon();
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    el.media.volume = Math.max(0, el.media.volume - 0.05);
                    el.volumeBar.value = el.media.volume;
                    updateVolumeIcon();
                    break;
                case 'KeyF':
                    e.preventDefault();
                    el.btnFullscreen.click();
                    break;
                case 'KeyN':
                    e.preventDefault();
                    playNext();
                    break;
                case 'KeyP':
                    e.preventDefault();
                    playPrev();
                    break;
            }
        });

        // ============================================================
        // 10. INITIALIZATION
        // ============================================================
        window.addEventListener('DOMContentLoaded', () => {
            renderRepoHistory();
            state.playlist = [...DEMO_PLAYLIST];
            loadTrack(0, false);

            // Auto-login if token was remembered in localStorage
            if (state.githubToken) {
                authenticateGitHub(state.githubToken, true);
            }
        });
    </script>
</body>
</html>
