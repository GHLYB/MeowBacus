import React, { useRef } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Moon,
  Pin,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { buildCsvReport } from '../storage/seed';
import type { AppBackupPayload } from '../types/models';

export const SettingsPage: React.FC = () => {
  const {
    cats,
    foods,
    weightRecords,
    catEvents,
    localDefaultSavedAt,
    exportBackup,
    importBackup,
    pinCurrentAsLocalDefault,
    resetToDefaultSeed,
    resetToFactorySeed,
    clearAllToEmpty,
    showToast,
  } = useApp();

  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    showToast('已导出 JSON 完整备份文件');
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

  const formattedPinnedTime = localDefaultSavedAt
    ? new Date(localDefaultSavedAt).toLocaleString('zh-CN', {
        hour12: false,
      })
    : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
          外观、本地数据与科学标准
        </h2>
        <p className="text-xs text-[#7D6E63] dark:text-[#9E9287]">
          全部数据默认保存在当前设备 IndexedDB 数据库中，刷新/关闭浏览器或离线均不会丢失
        </p>
      </div>

      {/* 外观主题设置（默认深色） */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              界面外观主题（默认深色，自动记录）
            </div>
            <p className="mt-0.5 text-xs text-[#7D6E63] dark:text-[#9E9287]">
              切换后会同步保存至本机存储，并自动联动 ECharts 图表配色与导出背景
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

      {/* 本机默认配置固化专区（免导出 JSON 一键固定） */}
      <div className="rounded-2xl border border-[#F5DFC9] bg-gradient-to-br from-[#FFF9F4] to-[#FFF3E7] p-5 shadow-xs dark:border-[#4A3424] dark:from-[#2A2018] dark:to-[#221A14]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[#8A3F13] dark:text-[#F3A86E]">
              <Pin className="h-4 w-4" />
              固定当前全部数据为本机默认配置（无需导出 JSON）
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#7D5A3F] dark:text-[#C9A88E]">
              点击右侧按钮后，会将你当前已手动填入的全部猫咪档案、猫粮代谢能、喂食器方案与称重记录写入双份本机默认快照（IndexedDB + localStorage）。之后点击“恢复本机默认”或意外清库时，都会自动优先还原为这份配置。
            </p>
            {formattedPinnedTime ? (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-100/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                已固定本机默认快照（保存于 {formattedPinnedTime}）
              </div>
            ) : (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white/70 px-2.5 py-1 text-[11px] font-medium text-[#8C6849] dark:bg-[#1B1510]/70 dark:text-[#BCA08A]">
                当前尚未固定自定义快照（点击右侧按钮立即固定你已填好的信息）
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={pinCurrentAsLocalDefault}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#C26528]"
          >
            <Pin className="h-4 w-4" />
            {formattedPinnedTime
              ? '更新本机默认快照'
              : '将当前数据固定为本机默认'}
          </button>
        </div>
      </div>

      {/* 本地数据库状态 + 导入导出 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
          <Database className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
          本地 IndexedDB 存储状态
        </div>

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
            导出 JSON 完整备份（跨设备迁移）
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-[#DDD4C8] bg-white px-4 py-2 text-xs font-semibold text-[#2C241E] hover:bg-[#FAF7F2] dark:border-[#3D352E] dark:bg-[#25211D] dark:text-[#F3EDE6] dark:hover:bg-[#2E2924]"
          >
            <Upload className="h-4 w-4" />
            导入 JSON 备份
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
                ? `确定恢复为你固定的本机默认配置（${formattedPinnedTime}）吗？当前未固定的修改将被覆盖。`
                : '确定恢复为默认演示数据吗？当前数据将被覆盖。';
              if (window.confirm(msg)) {
                await resetToDefaultSeed();
              }
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[#F5DFC9] bg-[#FFF8F2] px-3.5 py-2 text-xs font-semibold text-[#B85A1F] hover:bg-[#FEEAD6] dark:border-[#4A3424] dark:bg-[#2C2118] dark:text-[#F09A58] dark:hover:bg-[#38291D]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {formattedPinnedTime ? '恢复本机默认快照' : '恢复初始默认配置'}
          </button>

          {formattedPinnedTime && (
            <button
              type="button"
              onClick={async () => {
                if (
                  window.confirm(
                    '确定清除自定义本机默认快照并还原为软件最初的出厂默认吗？'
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
                  '确定清空全部数据并切换为纯空白账本吗？（若已固定本机默认，日后仍可点“恢复本机默认快照”找回）'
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

      {/* 多端运行与分享指南 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex items-center gap-2 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
          <Smartphone className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
          跨端运行与 PWA 安装（Windows / macOS / iOS / Android）
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs leading-relaxed text-[#52463D] dark:text-[#CFC3B8] sm:grid-cols-2">
          <div className="rounded-xl bg-[#FAF7F2] p-3.5 dark:bg-[#25211D]">
            <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              iPhone / iPad (iOS Safari) & Android
            </div>
            <p className="mt-1 text-[#7D6E63] dark:text-[#9E9287]">
              通过局域网或静态托管网址在手机浏览器打开后，点击底部「分享 →
              添加到主屏幕」（Android 点击「安装应用」），即可获得无地址栏、可离线使用的原生级图标体验。
            </p>
          </div>
          <div className="rounded-xl bg-[#FAF7F2] p-3.5 dark:bg-[#25211D]">
            <div className="font-bold text-[#2C241E] dark:text-[#F3EDE6]">
              Windows / macOS 桌面与未来原生封装
            </div>
            <p className="mt-1 text-[#7D6E63] dark:text-[#9E9287]">
              在 Chrome / Edge 地址栏右侧点击「安装应用」即可固定到桌面或任务栏；项目已抽象{' '}
              <code>StorageAdapter</code>，未来可直接用 Capacitor 打包 iOS/Android
              安装包或用 Tauri 打包 macOS/Windows 客户端。
            </p>
          </div>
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
