import React, { useRef } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  HardDrive,
  Heart,
  MessageSquarePlus,
  Moon,
  Pin,
  RotateCcw,
  Server,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { PROJECT_INFO } from '../config/project';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { buildCsvReport } from '../storage/seed';
import type { AppBackupPayload } from '../types/models';

export const SettingsPage: React.FC = () => {
  const {
    storageMode,
    serverHealth,
    browserLegacyCatCount,
    cats,
    foods,
    weightRecords,
    catEvents,
    localDefaultSavedAt,
    exportBackup,
    importBackup,
    migrateBrowserDataToServer,
    pinCurrentAsLocalDefault,
    resetToDefaultSeed,
    resetToFactorySeed,
    clearAllToEmpty,
    showToast,
  } = useApp();

  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isSqliteServer = storageMode === 'sqlite_server';

  const downloadBlob = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = async () => {
    const payload = await exportBackup();
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadBlob(
      JSON.stringify(payload, null, 2),
      `cat-feeder-backup-${dateTag}.json`,
      'application/json;charset=utf-8'
    );
    showToast('已导出全量 JSON 备份（含档案/猫粮/快照/里程碑/主题偏好）');
  };

  const handleExportCsv = () => {
    const csv = buildCsvReport(cats, weightRecords);
    const dateTag = new Date().toISOString().slice(0, 10);
    downloadBlob(
      csv,
      `cat-weight-feeding-report-${dateTag}.csv`,
      'text/csv;charset=utf-8'
    );
    showToast('已导出 CSV 报表（可直接用 Excel 打开或给兽医查看）');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppBackupPayload;
      await importBackup(parsed);
    } catch (err) {
      showToast(
        `导入失败：${err instanceof Error ? err.message : '文件格式有误'}`
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast(`已复制局域网访问地址：${url}`);
    } catch {
      showToast(url);
    }
  };

  const formattedPinnedTime = localDefaultSavedAt
    ? new Date(localDefaultSavedAt).toLocaleString('zh-CN', {
        hour12: false,
      })
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
          运行模式、外观主题与全量数据管理
        </h2>
        <p className="text-xs text-[#7D6E63] dark:text-[#9E9287]">
          支持“家庭主机 SQLite 硬盘同步”与“便携离线 PWA”双模式无缝切换，JSON 备份 100% 互通
        </p>
      </div>

      {/* 当前运行模式与存储位置卡片 */}
      <div
        className={`rounded-2xl border p-5 shadow-xs ${
          isSqliteServer
            ? 'border-sky-200 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/30'
            : 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/25'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              {isSqliteServer ? (
                <>
                  <Server className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  当前模式：家庭主机 SQLite 硬盘同步模式（多设备局域网共享）
                </>
              ) : (
                <>
                  <HardDrive className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  当前模式：便携单端模式（浏览器本地 IndexedDB 离线存储）
                </>
              )}
            </div>

            {isSqliteServer && serverHealth ? (
              <div className="space-y-1.5 text-xs text-[#52463D] dark:text-[#C5B8AC]">
                <p>
                  数据库文件路径：
                  <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] dark:bg-black/30">
                    {serverHealth.dbFile}
                  </code>
                  （WAL 模式 + 自动滚动备份，清浏览器缓存永不丢失）
                </p>
                {serverHealth.lanUrls.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-semibold text-sky-800 dark:text-sky-300">
                      同 Wi-Fi 手机/平板访问地址：
                    </span>
                    {serverHealth.lanUrls.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => handleCopyUrl(url)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-sky-700 shadow-2xs ring-1 ring-sky-200 hover:bg-sky-50 dark:bg-[#171411] dark:text-sky-300 dark:ring-sky-900"
                      >
                        {url}
                        <Copy className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#52463D] dark:text-[#B5A99E]">
                数据保存在当前设备的浏览器本地 IndexedDB 中，刷新或断网不丢失；如需电脑/NAS 硬盘固化与全家手机局域网自动同步，可运行项目内置的「家庭主机版（SQLite）」或 Docker Compose。
              </p>
            )}
          </div>
        </div>

        {/* 若处于 SQLite 模式且检测到浏览器 IndexedDB 中有旧数据，提供一键迁移 */}
        {isSqliteServer && browserLegacyCatCount > 0 && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-sky-200/80 bg-white/90 p-3.5 dark:border-sky-800/50 dark:bg-[#1B1815] sm:flex-row sm:items-center">
            <div className="text-xs">
              <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                检测到当前浏览器本地已有 {browserLegacyCatCount} 只猫的历史数据
              </div>
              <p className="mt-0.5 text-[#7D6E63] dark:text-[#9E9287]">
                如果你此前在浏览器版里已手动填好了信息，可点右侧按钮一键同步写入本机 SQLite 硬盘数据库，无需手动导出导入。
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (
                  window.confirm(
                    `确定将当前浏览器中已保存的 ${browserLegacyCatCount} 只猫及全部记录覆盖写入 SQLite 硬盘数据库吗？`
                  )
                ) {
                  await migrateBrowserDataToServer();
                }
              }}
              className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-sky-700"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              一键迁移浏览器数据至 SQLite
            </button>
          </div>
        )}
      </div>

      {/* 外观主题设置（默认深色） */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              界面外观主题（默认深色，自动同步并随全量备份迁移）
            </div>
            <p className="mt-0.5 text-xs text-[#7D6E63] dark:text-[#9E9287]">
              切换后会同步保存至当前存储引擎，并自动联动 ECharts 图表配色与导出背景
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-[#E5DDD3] bg-[#FAF7F2] p-1 text-xs dark:border-[#362F29] dark:bg-[#161310]">
            <button
              type="button"
              onClick={() => {
                setTheme('dark');
                showToast('已切换为深色模式并记录');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold transition ${
                theme === 'dark'
                  ? 'bg-[#D97736] text-white shadow-xs'
                  : 'text-[#6E6055] hover:text-[#2C241E] dark:text-[#9E9287]'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              深色模式（默认）
            </button>
            <button
              type="button"
              onClick={() => {
                setTheme('light');
                showToast('已切换为浅色模式并记录');
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold transition ${
                theme === 'light'
                  ? 'bg-white text-[#D97736] shadow-xs'
                  : 'text-[#6E6055] hover:text-[#2C241E] dark:text-[#9E9287] dark:hover:text-[#F3EDE6]'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              浅色模式
            </button>
          </div>
        </div>
      </div>

      {/* 本机默认配置固化专区 */}
      <div className="rounded-2xl border border-[#F5DFC9] bg-gradient-to-br from-[#FFF9F4] to-[#FFF3E7] p-5 shadow-xs dark:border-[#4A3424] dark:from-[#2A2018] dark:to-[#221A14]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#8A3F13] dark:text-[#F3A86E]">
              <Pin className="h-4 w-4" />
              固定当前全部数据为默认快照（无需导出 JSON）
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#7D5A3F] dark:text-[#C9A88E]">
              点击右侧按钮可将当前全部猫咪档案、猫粮代谢能、喂食器方案、历史称重、里程碑与主题偏好保存为默认快照。之后点击“恢复默认快照”即可一键还原。
            </p>
            {formattedPinnedTime ? (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-100/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已固定默认快照（保存于 {formattedPinnedTime}）
              </div>
            ) : (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/70 px-2.5 py-1 text-[11px] font-medium text-[#8C6849] dark:bg-[#1B1510]/70 dark:text-[#BCA08A]">
                当前尚未固定自定义快照（点击右侧按钮立即固定）
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={pinCurrentAsLocalDefault}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#C26528]"
          >
            <Pin className="h-4 w-4" />
            {formattedPinnedTime ? '更新默认快照' : '将当前数据固定为默认'}
          </button>
        </div>
      </div>

      {/* 数据库状态 + 100% 全量导入导出 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
          <Database className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
          {isSqliteServer ? 'SQLite 数据库统计与全量迁移' : '本地数据库统计与全量迁移'}
        </div>
        <p className="mt-1 text-[11px] text-[#7D6E63] dark:text-[#9E9287]">
          JSON 完整备份（v2）涵盖全部 6 大模块：猫咪档案及特殊勾选项、猫粮代谢能库、喂食器与混喂方案、历史称重与推荐克重快照、成长里程碑事件、以及深浅界面偏好，便携版与 SQLite 主机版 100% 互通。
        </p>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['猫咪档案', `${cats.length} 只`],
            ['猫粮与食物', `${foods.length} 款`],
            ['称重记录快照', `${weightRecords.length} 条`],
            ['成长里程碑', `${catEvents.length} 个`],
          ].map(([label, val]) => (
            <div
              key={label}
              className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs dark:bg-[#25211D]"
            >
              <div className="text-[#8C7B6E] dark:text-[#9E9287]">{label}</div>
              <div className="mt-0.5 text-base font-extrabold tabular-nums text-[#2C241E] dark:text-[#F3EDE6]">
                {val}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[#F3EFE9] pt-4 dark:border-[#2C2621]">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center gap-1.5 rounded-xl bg-[#2C241E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#42372E] dark:bg-[#322B25] dark:hover:bg-[#3F362E]"
          >
            <Download className="h-4 w-4" />
            导出全量 JSON 备份（跨端/跨模式迁移）
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-[#DDD4C8] bg-white px-4 py-2 text-xs font-semibold text-[#2C241E] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:bg-[#25211D] dark:text-[#F3EDE6] dark:hover:bg-[#2E2924]"
          >
            <Upload className="h-4 w-4" />
            导入 JSON 全量备份
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-[#DDD4C8] bg-white px-4 py-2 text-xs font-semibold text-[#2C241E] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:bg-[#25211D] dark:text-[#F3EDE6] dark:hover:bg-[#2E2924]"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            导出 CSV 兽医体检报表
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2.5 border-t border-[#F3EFE9] pt-4 dark:border-[#2C2621]">
          <button
            type="button"
            onClick={async () => {
              const msg = formattedPinnedTime
                ? `确定恢复为你固定的默认快照（${formattedPinnedTime}）吗？当前未固定的修改将被覆盖。`
                : '确定恢复为初始默认配置吗？当前数据将被覆盖。';
              if (window.confirm(msg)) {
                await resetToDefaultSeed();
              }
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[#F5DFC9] bg-[#FFF8F2] px-3.5 py-2 text-xs font-semibold text-[#B85A1F] hover:bg-[#FEEAD6] dark:border-[#4A3424] dark:bg-[#2C2118] dark:text-[#F09A58] dark:hover:bg-[#38291D]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {formattedPinnedTime ? '恢复默认快照' : '恢复初始默认配置'}
          </button>

          {formattedPinnedTime && (
            <button
              type="button"
              onClick={async () => {
                if (
                  window.confirm(
                    '确定清除自定义默认快照并还原为软件最初的出厂默认吗？'
                  )
                ) {
                  await resetToFactorySeed();
                }
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#E5DDD3] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#6E6055] hover:bg-[#EFECE6] dark:border-[#362F29] dark:bg-[#24201C] dark:text-[#A3968B] dark:hover:bg-[#2E2924]"
            >
              还原初始出厂默认
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              if (
                window.confirm(
                  '确定清空全部数据并切换为纯空白账本吗？（若已固定默认快照，日后仍可一键还原）'
                )
              ) {
                await clearAllToEmpty();
              }
            }}
            className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
          >
            <Trash2 className="h-3.5 w-3.5" />
            清空为空白账本（给朋友重新建档）
          </button>
        </div>
      </div>

      {/* 多端部署说明 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
          <Smartphone className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
          双部署模式指南（便携离线 PWA vs 家庭主机 SQLite 同步）
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs leading-relaxed text-[#52463D] dark:text-[#CFC3B8] sm:grid-cols-2">
          <div className="rounded-xl bg-[#FAF7F2] p-3.5 dark:bg-[#25211D]">
            <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              便携单端模式（手机 / iOS / Android / 在线 PWA）
            </div>
            <p className="mt-1 text-[#7D6E63] dark:text-[#9E9287]">
              打开在线网址后点击「添加到主屏幕 / 安装应用」即可离线使用，数据保存在设备本地 IndexedDB，零服务器成本。建议定期导出 JSON 备份。
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF7F2] p-3.5 dark:bg-[#25211D]">
            <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              家庭主机 SQLite 模式（Windows / macOS / Linux / NAS）
            </div>
            <p className="mt-1 text-[#7D6E63] dark:text-[#9E9287]">
              运行内置 <code>node:sqlite</code> 服务或 Docker Compose，数据固化存储至硬盘 <code>data/meowbacus.sqlite</code>（含自动滚动备份），同 Wi-Fi 下手机与电脑实时同步共享。
            </p>
          </div>
        </div>
      </div>

      {/* 开源项目与支持作者卡片 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
            <Heart className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
            关于开源项目与支持作者
          </div>
          <span className="rounded-full bg-[#FAF4EC] px-2.5 py-0.5 text-[11px] font-semibold text-[#8C6849] dark:bg-[#2C231C] dark:text-[#D9A77A]">
            v{PROJECT_INFO.version} · {PROJECT_INFO.license}
          </span>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#6E6055] dark:text-[#A3968B]">
          <strong>{PROJECT_INFO.name}</strong> 是一款免费开源、零广告、数据隐私自主掌控的猫咪科学喂食量计算器。如果它帮到了你和家里的毛孩子，欢迎到 GitHub 给项目点一颗 ⭐ Star，让更多养猫朋友发现它！
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <a
            href={PROJECT_INFO.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#C26528]"
          >
            <Star className="h-3.5 w-3.5 fill-white" />
            去 GitHub 点个 Star 支持
          </a>
          <a
            href={PROJECT_INFO.issuesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C8] bg-white px-4 py-2 text-xs font-semibold text-[#2C241E] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:bg-[#25211D] dark:text-[#F3EDE6] dark:hover:bg-[#2E2924]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-[#D97736] dark:text-[#F09A58]" />
            提建议 / 反馈问题
          </a>
          <a
            href={PROJECT_INFO.readmeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD4C8] bg-white px-4 py-2 text-xs font-semibold text-[#2C241E] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:bg-[#25211D] dark:text-[#F3EDE6] dark:hover:bg-[#2E2924]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#7D6E63] dark:text-[#9E9287]" />
            查看部署文档 / Docker 教程
          </a>
        </div>
      </div>

      {/* 科学公式速查 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
          <BookOpen className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
          内置兽医营养计算标准速查
        </div>
        <div className="mt-3 space-y-2 text-xs leading-relaxed text-[#52463D] dark:text-[#B5A99E]">
          <p>
            <strong className="text-[#2C241E] dark:text-[#F3EDE6]">
              1. WSAVA / AAHA 临床体系（默认）：
            </strong>
            RER = 70 × BW^0.75 kcal/天（× 4.184 换算为 kJ），再乘以生命阶段系数
            K（幼猫 0–12 月采用按天龄连续平滑插值避免阶梯跳变；成年室内已绝育默认
            1.2；成年未绝育 1.4；减重期按理想体重 × 0.8）。
          </p>
          <p>
            <strong className="text-[#2C241E] dark:text-[#F3EDE6]">
              2. NRC 2006 / FEDIAF 科研体系：
            </strong>
            成猫使用体表面积指数 BW^0.67（室内已绝育 75 × BW^0.67，活跃未绝育 100
            × BW^0.67）；幼猫使用动态生长公式 100 × BW^0.67 × 6.7 ×
            (e^(-0.189p) - 0.66)，其中 p = 当前体重 / 预期成年体重。
          </p>
          <p>
            <strong className="text-[#2C241E] dark:text-[#F3EDE6]">
              3. 每日喂食克重换算：
            </strong>
            克重(g) = 净主粮能量(kJ) ÷ 猫粮代谢能(kJ/100g) × 100；自动喂食器按设定每份克重（默认
            10g/份）智能取整、分配各餐并给出两日交替平滑建议。
          </p>
          <p>
            <strong className="text-[#2C241E] dark:text-[#F3EDE6]">
              4. 安全警示：
            </strong>
            理论计算为科学起始点，每只猫个体代谢差异可达 ±20%。建议每 1–2
            周称重一次，减重期周降幅严禁超过 1.5%–2% 以防急性脂肪肝。
          </p>
        </div>
      </div>
    </div>
  );
};
