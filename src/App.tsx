import React, { useEffect, useState } from 'react';
import {
  Cat,
  Database,
  LayoutDashboard,
  LineChart,
  Moon,
  Package,
  RefreshCw,
  Sun,
} from 'lucide-react';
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
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src="./cat-icon.svg"
              alt="喵算盘"
              className="h-9 w-9 rounded-xl shadow-xs"
            />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-[#2C241E] dark:text-[#F5EFE8]">
                喵算盘
              </h1>
              <p className="text-[11px] text-[#8C7B6E] dark:text-[#9E9287]">
                科学猫咪喂食量计算 & 成长追踪
              </p>
            </div>
          </div>

          {/* 桌面端水平导航 */}
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold transition lg:px-3.5 ${
                    active
                      ? 'bg-[#FFF3E7] text-[#C96424] dark:bg-[#312319] dark:text-[#F09A58]'
                      : 'text-[#6E6055] hover:bg-[#FAF7F2] hover:text-[#2C241E] dark:text-[#AFA398] dark:hover:bg-[#26221E] dark:hover:text-[#F3EDE6]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden text-right text-[11px] text-[#9A8B7E] dark:text-[#8E8278] lg:block">
              {isSqliteServer ? (
                <div className="font-semibold text-sky-600 dark:text-sky-400">
                  ● SQLite 硬盘同步（局域网共享）
                </div>
              ) : (
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                  ● 本地 IndexedDB 持久存储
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
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-24 sm:px-6 md:pb-10">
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
          </>
        )}
      </main>

      {/* 移动端底部 Tab 导航栏 */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[#EFECE6] bg-white/95 backdrop-blur-md dark:border-[#2C2621] dark:bg-[#1B1815]/95 md:hidden">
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
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#2C241E] px-4 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 dark:bg-[#F3EDE6] dark:text-[#1A1613] md:bottom-6">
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
