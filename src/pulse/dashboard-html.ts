/**
 * Pulse Dashboard UI
 * A single-file HTML/JS dashboard using Alpine.js
 */

export const getDashboardHtml = (config: { path: string }) => `
<!DOCTYPE html>
<html lang="en" class="h-full bg-gray-50 dark:bg-gray-900">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Honorel Pulse</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <style>
        [x-cloak] { display: none !important; }
        .dark .chart-bg { background-color: #1f2937; }
    </style>
    <script>
        tailwind.config = {
            darkMode: 'class',
            theme: { extend: { colors: { primary: '#6366f1' } } }
        }
    </script>
</head>
<body class="h-full" x-data="pulse()" x-init="init()" :class="{ 'dark': isDark }">
    <div class="min-h-full transition-colors duration-200">
        
        <!-- Header -->
        <header class="bg-white dark:bg-gray-800 shadow-sm border-b dark:border-gray-700">
            <div class="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 flex justify-between items-center">
                <div class="flex items-center gap-3">
                    <div class="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-white font-bold">P</div>
                    <h1 class="text-xl font-bold tracking-tight text-gray-900 dark:text-white">Honorel Pulse</h1>
                    <span class="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Live</span>
                </div>
                <div class="flex items-center gap-4">
                    <button @click="toggleTheme()" class="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
                        <span x-show="!isDark">🌙</span>
                        <span x-show="isDark" x-cloak>☀️</span>
                    </button>
                    <div class="text-sm text-gray-500 dark:text-gray-400">
                        Auto-refreshing in <span x-text="countdown"></span>s
                    </div>
                </div>
            </div>
        </header>

        <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            
            <!-- Quick Stats -->
            <div class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
                <!-- Request Rate -->
                <div class="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg p-5">
                    <dt class="text-sm font-medium truncate text-gray-500 dark:text-gray-400">Requests / min</dt>
                    <dd class="mt-1 text-3xl font-semibold tracking-tight text-gray-900 dark:text-white" x-text="stats.requests.rate || 0"></dd>
                </div>
                <!-- Slow Routes -->
                <div class="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg p-5">
                    <dt class="text-sm font-medium truncate text-gray-500 dark:text-gray-400">Slow Routes (Last Hour)</dt>
                    <dd class="mt-1 text-3xl font-semibold tracking-tight text-amber-600 dark:text-amber-500" x-text="stats.slowRoutes.length"></dd>
                </div>
                <!-- Exceptions -->
                <div class="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg p-5">
                    <dt class="text-sm font-medium truncate text-gray-500 dark:text-gray-400">Recent Exceptions</dt>
                    <dd class="mt-1 text-3xl font-semibold tracking-tight text-red-600 dark:text-red-500" x-text="stats.exceptions.length"></dd>
                </div>
                <!-- System Memory -->
                <div class="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg p-5">
                    <dt class="text-sm font-medium truncate text-gray-500 dark:text-gray-400">Memory Usage</dt>
                    <dd class="mt-1 text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">
                        <span x-text="currentMemory.used || 0"></span> <span class="text-sm text-gray-500">MB</span>
                    </dd>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                
                <!-- Main Column (2/3) -->
                <div class="lg:col-span-2 space-y-8">
                    
                    <!-- Queues -->
                    <div class="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
                        <div class="px-4 py-5 sm:px-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 class="text-base font-semibold leading-6 text-gray-900 dark:text-white">Queues</h3>
                        </div>
                        <div class="px-4 py-5 sm:p-6">
                            <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                <template x-for="queue in stats.queues" :key="queue.name">
                                    <div class="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 border dark:border-gray-700">
                                        <div class="font-medium text-gray-900 dark:text-white mb-2" x-text="queue.name"></div>
                                        <div class="grid grid-cols-2 gap-2 text-sm">
                                            <div class="text-gray-500">Waiting</div>
                                            <div class="text-right font-mono" x-text="queue.waiting"></div>
                                            <div class="text-gray-500">Active</div>
                                            <div class="text-right font-mono text-blue-500" x-text="queue.active"></div>
                                            <div class="text-gray-500">Failed</div>
                                            <div class="text-right font-mono text-red-500" x-text="queue.failed"></div>
                                        </div>
                                    </div>
                                </template>
                                <div x-show="stats.queues.length === 0" class="col-span-4 text-center text-gray-500 py-8">
                                    No active queues detected
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Slow Routes -->
                    <div class="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
                        <div class="px-4 py-5 sm:px-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 class="text-base font-semibold leading-6 text-gray-900 dark:text-white">Slow Routes</h3>
                        </div>
                        <ul role="list" class="divide-y divide-gray-200 dark:divide-gray-700">
                            <template x-for="route in stats.slowRoutes.slice(0, 10)" :key="route.id">
                                <li class="px-4 py-4 sm:px-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                                    <div class="flex items-center justify-between">
                                        <div class="truncate text-sm font-medium text-blue-600 dark:text-blue-400">
                                            <span class="px-1.5 py-0.5 rounded text-xs border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 mr-2" x-text="route.method"></span>
                                            <span x-text="route.path"></span>
                                        </div>
                                        <div class="ml-2 flex flex-shrink-0">
                                            <span class="inline-flex items-center rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-900/30 dark:text-amber-400">
                                                <span x-text="route.duration"></span>ms
                                            </span>
                                        </div>
                                    </div>
                                    <div class="mt-2 flex justify-between">
                                        <div class="sm:flex">
                                            <div class="text-xs text-gray-500 dark:text-gray-400" x-text="formatDate(route.timestamp)"></div>
                                        </div>
                                    </div>
                                </li>
                            </template>
                            <li x-show="stats.slowRoutes.length === 0" class="px-4 py-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                                All routes are running fast 🚀
                            </li>
                        </ul>
                    </div>

                </div>

                <!-- Right Column (1/3) -->
                <div class="space-y-8">
                    
                    <!-- Exceptions -->
                    <div class="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
                        <div class="px-4 py-5 sm:px-6 border-b border-gray-200 dark:border-gray-700 bg-red-50/50 dark:bg-red-900/10">
                            <h3 class="text-base font-semibold leading-6 text-red-700 dark:text-red-400">Exceptions</h3>
                        </div>
                        <ul role="list" class="divide-y divide-gray-200 dark:divide-gray-700">
                            <template x-for="error in stats.exceptions.slice(0, 10)" :key="error.id">
                                <li class="px-4 py-4 sm:px-6 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                                    <div class="text-sm font-medium text-gray-900 dark:text-white break-words" x-text="error.message"></div>
                                    <div class="mt-1 text-xs text-gray-500 dark:text-gray-400 font-mono break-all" x-text="error.location"></div>
                                    <div class="mt-2 flex items-center justify-between text-xs">
                                        <span class="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300" x-text="error.count + ' occurrences'"></span>
                                        <span class="text-gray-400" x-text="timeAgo(error.lastSeen)"></span>
                                    </div>
                                </li>
                            </template>
                            <li x-show="stats.exceptions.length === 0" class="px-4 py-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                                No exceptions recorded locally 🎉
                            </li>
                        </ul>
                    </div>

                </div>
            </div>
        </main>
    </div>

    <script>
        function pulse() {
            return {
                isDark: false,
                stats: {
                    requests: { total: 0, slow: 0 },
                    slowRoutes: [],
                    exceptions: [],
                    system: [],
                    queues: []
                },
                currentMemory: {},
                countdown: 5,
                timer: null,

                init() {
                    this.isDark = localStorage.getItem('pulse_theme') === 'dark' || 
                        (!localStorage.getItem('pulse_theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
                    
                    this.fetchStats();
                    this.startPolling();
                },

                toggleTheme() {
                    this.isDark = !this.isDark;
                    localStorage.setItem('pulse_theme', this.isDark ? 'dark' : 'light');
                },

                async fetchStats() {
                    try {
                        const res = await fetch('${config.path}/stats');
                        const data = await res.json();
                        this.stats = data;
                        if (data.system && data.system.length > 0) {
                            this.currentMemory = data.system[0].memory;
                        }
                    } catch (e) {
                        console.error('Failed to fetch Pulse stats', e);
                    }
                },

                startPolling() {
                    setInterval(() => {
                        this.countdown--;
                        if (this.countdown <= 0) {
                            this.fetchStats();
                            this.countdown = 5;
                        }
                    }, 1000);
                },

                formatDate(ts) {
                    return new Date(ts).toLocaleString();
                },

                timeAgo(ts) {
                    const seconds = Math.floor((Date.now() - ts) / 1000);
                    if (seconds < 60) return seconds + 's ago';
                    if (seconds < 3600) return Math.floor(seconds / 60) + 'm ago';
                    return Math.floor(seconds / 3600) + 'h ago';
                }
            }
        }
    </script>
</body>
</html>
`;
