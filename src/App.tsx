import React, { useEffect, useState } from 'react';
import {
  Cat,
  Database,
  LayoutDashboard,
  LineChart,
  Moon,
  Package,
  RefreshCw,
  Star,
  Sun,
} from 'lucide-react';
import { PROJECT_INFO } from './config/project';
import { AppProvider, useApp } from './context/AppContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { DashboardPage } from './pages/DashboardPage';
import { CatsPage } from './pages/CatsPage';
import { FoodsPage } from './pages/FoodsPage';
import { ChartsPage } from './pages/ChartsPage';
import { SettingsPage } from './pages/SettingsPage';

type TabKey = 'dashboard' | 'charts' | 'cats' | 'foods' | 'settings';

const NAV_ITEMS: Array<{
  key: TabKey;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'dashboard', label: '今日喂食', shortLabel: '今日', icon: LayoutDashboard },
  { key: 'charts', label: '成长图表', shortLabel: '图表', icon: LineChart },
  { key: 'cats', label: '猫咪档案', shortLabel: '猫咪', icon: Cat },
  { key: 'foods', label: '猫粮营养库', shortLabel: '猫粮', icon: Package },
  { key: 'settings', label: '数据与标准', shortLabel: '数据', icon: Database },
];

const AppShell: React.FC = () => {
  const { loading, syncing, storageMode, refreshFromStorage, toastMessage } =
    useApp();
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [chartFocusCatId, setChartFocusCatId] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const handleNavigateCharts = (catId?: string) => {
    setChartFocusCatId(catId);
    setActiveTab('charts');
  };

  const isSqliteServer = storageMode === 'sqlite_server';

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C241E] transition-colors duration-200 dark:bg-[#141210] dark:text-[#F3EDE6]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-30 border-b border-[#EFECE6] bg-white/90 backdrop-blur-md transition-colors dark:border-[#2C2621] dark:bg-[#1B1815]/92">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <img
              src="./cat-icon.svg"
              alt="喵算盘"
              className="h-9 w-9 shrink-0 rounded-xl shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="whitespace-nowrap text-base font-extrabold tracking-tight text-[#2C241E] dark:text-[#F5EFE8]">
                喵算盘
              </h1>
              <p className="hidden whitespace-nowrap text-[11px] text-[#8C7B6E] dark:text-[#9E9287] sm:block lg:hidden xl:block">
                科学猫咪喂食量计算 & 成长追踪
              </p>
            </div>
          </div>

          {/* 桌面端水平导航（>= 1024px 展开，避免 768-1023px 窄屏/分屏挤压顶栏） */}
          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition xl:px-3.5 ${
                    active
                      ? 'bg-[#FFF3E7] text-[#C96424] dark:bg-[#312319] dark:text-[#F09A58]'
                      : 'text-[#6E6055] hover:bg-[#FAF7F2] hover:text-[#2C241E] dark:text-[#AFA398] dark:hover:bg-[#26221E] dark:hover:text-[#F3EDE6]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden text-right text-[11px] text-[#9A8B7E] dark:text-[#8E8278] xl:block">
              {isSqliteServer ? (
                <div className="font-semibold text-sky-600 dark:text-sky-400">
                  ● SQLite 硬盘同步（局域网共享）
                </div>
              ) : (
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  ● 便携模式 · 浏览器本地存储
                </div>
              )}
              <div>WSAVA / NRC 2006 双标准</div>
            </div>

            {isSqliteServer && (
              <button
                type="button"
                onClick={() => refreshFromStorage(false)}
                disabled={syncing}
                title="从家庭主机 SQLite 立即同步最新数据"
                className="flex shrink-0 items-center justify-center rounded-xl border border-[#E5DDD3] bg-[#FAF7F2] p-2 text-[#52463D] transition hover:border-[#D97736] hover:text-[#D97736] disabled:opacity-50 dark:border-[#362F29] dark:bg-[#24201C] dark:text-[#E5DCD3]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                />
              </button>
            )}

            {/* GitHub Star 静态入口胶囊 */}
            <a
              href={PROJECT_INFO.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="前往 GitHub 给 MeowBacus 点个 Star 支持"
              aria-label="前往 GitHub 给 MeowBacus 点个 Star"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#F2D5BC] bg-[#FFF8F1] px-2.5 py-1.5 text-xs font-semibold text-[#B85A1F] transition hover:border-[#D97736] hover:bg-[#FEEAD6] dark:border-[#4A3424] dark:bg-[#2A2018] dark:text-[#F0A76B] dark:hover:border-[#E88846] dark:hover:bg-[#35261B]"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-3.5 w-3.5 fill-current"
              >
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14 0 1.54-.01 2.79-.01 3.17 0 .31.21.66.79.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
              <Star className="h-3 w-3 fill-amber-400 text-amber-500 dark:text-amber-400" />
              <span className="hidden sm:inline">Star</span>
            </a>

            {/* 深色 / 浅色模式一键切换按钮 */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? '切换到浅色模式' : '切换到深色模式'}
              aria-label={isDark ? '切换到浅色模式' : '切换到深色模式'}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E5DDD3] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#52463D] transition hover:border-[#D97736] hover:text-[#D97736] dark:border-[#362F29] dark:bg-[#24201C] dark:text-[#E5DCD3] dark:hover:border-[#E88846] dark:hover:text-[#F09A58]"
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>浅色</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#D97736]" />
                  <span>深色</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-6 lg:pb-10">
        {loading ? (
          <div className="flex min-h-[50vh] items-center justify-center text-sm text-[#8C7B6E] dark:text-[#9E9287]">
            正在探测存储引擎并加载猫咪数据...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardPage onNavigateCharts={handleNavigateCharts} />
            )}
            {activeTab === 'charts' && (
              <ChartsPage initialCatId={chartFocusCatId} />
            )}
            {activeTab === 'cats' && <CatsPage />}
            {activeTab === 'foods' && <FoodsPage />}
            {activeTab === 'settings' && <SettingsPage />}

            {/* 极简开源页脚署名条 */}
            <footer className="mt-10 border-t border-[#EFECE6] pt-5 text-center text-xs text-[#8C7B6E] dark:border-[#2A2520] dark:text-[#8E8278]">
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                <span className="font-semibold text-[#52463D] dark:text-[#C5B8AC]">
                  {PROJECT_INFO.name} v{PROJECT_INFO.version}
                </span>
                <span>·</span>
                <span>基于 {PROJECT_INFO.license} 免费开源</span>
                <span>·</span>
                <a
                  href={PROJECT_INFO.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#D97736] hover:underline dark:text-[#F09A58]"
                >
                  觉得好用？欢迎到 GitHub 点一颗 ⭐ Star
                </a>
                <span>·</span>
                <a
                  href={PROJECT_INFO.issuesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#2C241E] hover:underline dark:hover:text-[#F3EDE6]"
                >
                  建议与反馈
                </a>
              </div>
            </footer>
          </>
        )}
      </main>

      {/* 移动端与窄屏平板底部 Tab 导航栏（< 1024px 显示） */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#EFECE6] bg-white/95 backdrop-blur-md dark:border-[#2C2621] dark:bg-[#1B1815]/95 lg:hidden">
        <div className="grid grid-cols-5 px-1 pt-1.5 pb-1">
          {NAV_ITEMS.map(({ key, shortLabel, icon: Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'text-[#D97736] dark:text-[#F09A58]'
                    : 'text-[#8C7B6E] dark:text-[#9E9287]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 全局 Toast 提示 */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-full bg-[#2C241E] px-4 py-2 text-center text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 dark:bg-[#F3EDE6] dark:text-[#1A1613] lg:bottom-6">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ThemeProvider>
  );
}

export default App;
