import React, { useState } from 'react';
import {
  CalendarHeart,
  Edit3,
  Flag,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { createId, useApp } from '../context/AppContext';
import { calculateCatAge, getTodayISO } from '../core/nutrition/age';
import type { CatEventType, CatProfile } from '../types/models';
import { CatFormModal } from '../components/CatFormModal';
import { FeedingPlanModal } from '../components/FeedingPlanModal';

const EVENT_TYPE_LABEL: Record<CatEventType, string> = {
  neuter: '绝育手术',
  food_change: '更换猫粮',
  vaccine: '疫苗接种',
  deworm: '驱虫记录',
  vet: '体检就医',
  other: '成长里程碑',
};

export const CatsPage: React.FC = () => {
  const {
    cats,
    catEvents,
    getRecordsForCat,
    deleteCat,
    deleteWeightRecord,
    saveCatEvent,
    deleteCatEvent,
  } = useApp();

  const [selectedCatId, setSelectedCatId] = useState<string>(cats[0]?.id ?? '');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CatProfile | null>(null);
  const [planModalCat, setPlanModalCat] = useState<CatProfile | null>(null);

  const [evtDate, setEvtDate] = useState(getTodayISO());
  const [evtType, setEvtType] = useState<CatEventType>('food_change');
  const [evtTitle, setEvtTitle] = useState('');

  const activeCat =
    cats.find((c) => c.id === selectedCatId) ?? cats[0] ?? null;
  const activeRecords = activeCat
    ? [...getRecordsForCat(activeCat.id)].reverse()
    : [];
  const activeEvents = activeCat
    ? catEvents
        .filter((e) => e.catId === activeCat.id)
        .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
    : [];

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCat || !evtTitle.trim()) return;
    await saveCatEvent({
      id: createId('evt'),
      catId: activeCat.id,
      eventDate: evtDate,
      eventType: evtType,
      title: evtTitle.trim(),
      notes: '',
    });
    setEvtTitle('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
            猫咪档案与历史记录
          </h2>
          <p className="text-xs text-[#7D6E63] dark:text-[#9E9287]">
            管理猫咪生日、绝育、特殊可勾选优化项、成长里程碑及称重快照
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCat(null);
            setCatModalOpen(true);
          }}
          className="flex items-center gap-1.5 rounded-xl bg-[#D97736] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#C26528]"
        >
          <Plus className="h-4 w-4" />
          添加猫咪档案
        </button>
      </div>

      {cats.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFD6CA] bg-white p-12 text-center text-sm text-[#7D6E63] dark:border-[#3A332C] dark:bg-[#1E1B18] dark:text-[#9E9287]">
          暂无猫咪档案，请点击右上角“添加猫咪档案”。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 左侧猫咪列表 */}
          <div className="space-y-2.5 lg:col-span-4">
            {cats.map((cat) => {
              const age = calculateCatAge(cat.birthday);
              const recs = getRecordsForCat(cat.id);
              const latest = recs[recs.length - 1];
              const isActive = activeCat?.id === cat.id;

              return (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isActive
                      ? 'border-[#D97736] bg-white shadow-sm ring-1 ring-[#D97736]/30 dark:border-[#E88846] dark:bg-[#231F1B] dark:ring-[#E88846]/30'
                      : 'border-[#EFECE6] bg-white/80 hover:bg-white dark:border-[#2E2924] dark:bg-[#1B1815] dark:hover:bg-[#221E1A]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white"
                        style={{ backgroundColor: cat.avatarColor }}
                      >
                        {cat.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                            {cat.name}
                          </span>
                          <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-medium text-[#7D6E63] dark:bg-[#2D2722] dark:text-[#B5A99E]">
                            {cat.isNeutered ? '已绝育' : '未绝育'}
                          </span>
                        </div>
                        <div className="truncate text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                          {cat.breed}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 whitespace-nowrap text-right tabular-nums">
                      <div className="text-sm font-extrabold text-[#2C241E] dark:text-[#F3EDE6]">
                        {latest ? `${latest.weightKg} kg` : '--'}
                      </div>
                      <div className="text-[11px] text-[#8C7B6E] dark:text-[#9E9287]">
                        {age.shortFormatted}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 右侧猫咪详情 + 事件 + 历史称重表 */}
          {activeCat && (
            <div className="space-y-5 lg:col-span-8">
              <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold text-white"
                      style={{ backgroundColor: activeCat.avatarColor }}
                    >
                      {activeCat.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
                        {activeCat.name}
                      </h3>
                      <p className="text-xs text-[#7D6E63] dark:text-[#A3968B]">
                        {activeCat.breed} · 生日 {activeCat.birthday}（实时年龄：
                        <strong className="text-[#D97736] dark:text-[#F09A58]">
                          {calculateCatAge(activeCat.birthday).formatted}
                        </strong>
                        ）
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPlanModalCat(activeCat)}
                      className="flex items-center gap-1 rounded-xl border border-[#E5DDD3] px-3 py-1.5 text-xs font-semibold text-[#52463D] hover:bg-[#FAF7F2] dark:border-[#3A332C] dark:text-[#DFD5CA] dark:hover:bg-[#2A2520]"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      喂养方案
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCat(activeCat);
                        setCatModalOpen(true);
                      }}
                      className="flex items-center gap-1 rounded-xl border border-[#E5DDD3] px-3 py-1.5 text-xs font-semibold text-[#52463D] hover:bg-[#FAF7F2] dark:border-[#3A332C] dark:text-[#DFD5CA] dark:hover:bg-[#2A2520]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      编辑档案
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          window.confirm(
                            `确定删除「${activeCat.name}」的档案及所有称重记录吗？此操作不可撤销。`
                          )
                        ) {
                          await deleteCat(activeCat.id);
                        }
                      }}
                      className="flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/70 dark:text-rose-400 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      删除
                    </button>
                  </div>
                </div>

                {/* 已启用的特殊优化项标签 */}
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F3EFE9] pt-3.5 text-xs dark:border-[#2C2621]">
                  <span className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 text-[#52463D] dark:bg-[#26221E] dark:text-[#DED4C9]">
                    体系：
                    {activeCat.formulaSystem === 'wsava'
                      ? 'WSAVA / AAHA'
                      : 'NRC 2006 / FEDIAF'}
                  </span>
                  <span className="rounded-lg bg-[#FAF7F2] px-2.5 py-1 text-[#52463D] dark:bg-[#26221E] dark:text-[#DED4C9]">
                    绝育：
                    {activeCat.isNeutered
                      ? activeCat.neuteredDate
                        ? `已绝育 (${activeCat.neuteredDate})`
                        : '已绝育'
                      : '未绝育'}
                  </span>
                  {activeCat.options.useSmoothKittenCurve && (
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      ✓ 幼猫平滑插值
                    </span>
                  )}
                  {activeCat.options.largeLateMaturingBreed && (
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      ✓ 大型晚熟品种 (18m)
                    </span>
                  )}
                  {activeCat.options.enableBcsManagement && (
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                      ✓ BCS 体况管理 ({activeCat.bcsScore}/9)
                    </span>
                  )}
                  {activeCat.options.enableSeniorDigestibilityBoost && (
                    <span className="rounded-lg bg-purple-50 px-2.5 py-1 font-medium text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                      ✓ 高龄消化率补偿
                    </span>
                  )}
                  {activeCat.options.enablePersonalFactor && (
                    <span className="rounded-lg bg-orange-50 px-2.5 py-1 font-medium text-orange-800 dark:bg-orange-950/60 dark:text-orange-300">
                      ✓ 个体微调 ×{activeCat.personalFactor}
                    </span>
                  )}
                </div>

                {activeCat.notes && (
                  <p className="mt-3 rounded-xl bg-[#FCFBF9] p-3 text-xs text-[#6E6055] dark:bg-[#25211D] dark:text-[#B5A99E]">
                    备注：{activeCat.notes}
                  </p>
                )}
              </div>

              {/* 历史称重与喂食快照 */}
              <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                    <CalendarHeart className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                    历史称重与推荐克重快照（共 {activeRecords.length} 条）
                  </h4>
                </div>

                {activeRecords.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#8C7B6E] dark:text-[#9E9287]">
                    暂无称重记录，请前往“今日驾驶舱”录入体重。
                  </p>
                ) : (
                  <>
                    {/* 手机端清爽卡片视图（< 640px，避免多列表格挤压竖排） */}
                    <div className="space-y-2.5 sm:hidden">
                      {activeRecords.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-xl border border-[#EFECE6] bg-[#FCFBF9] p-3 text-xs tabular-nums dark:border-[#302A25] dark:bg-[#25211D]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="whitespace-nowrap font-semibold text-[#2C241E] dark:text-[#F3EDE6]">
                                {rec.recordedDate}
                              </span>
                              <span className="rounded-md bg-[#FAF4EC] px-2 py-0.5 font-extrabold text-[#2C241E] dark:bg-[#31271F] dark:text-[#F5EFE8]">
                                {rec.weightKg.toFixed(2)} kg
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => deleteWeightRecord(rec.id)}
                              className="rounded p-1 text-[#A89A8E] hover:bg-rose-50 hover:text-rose-600 dark:text-[#8E8278] dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                              title="删除此记录"
                              aria-label="删除此记录"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                            <span className="font-bold text-[#D97736] dark:text-[#F09A58]">
                              推荐 {rec.recommendedPrimaryGrams} g/天
                            </span>
                            {rec.recommendedFeederPortions && (
                              <span className="text-[#52463D] dark:text-[#DED4C9]">
                                喂食器 {rec.recommendedFeederPortions} 份
                              </span>
                            )}
                            <span className="text-[#8C7B6E] dark:text-[#9E9287]">
                              DER {rec.derKjSnapshot} kJ
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#7D6E63] dark:text-[#A3968B]">
                            <span>{rec.stageLabelSnapshot}</span>
                            {rec.notes && (
                              <span className="text-[#8C7B6E] dark:text-[#8E8278]">
                                备注：{rec.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* 平板与桌面端完整数据表格（>= 640px） */}
                    <div className="hidden overflow-x-auto sm:block">
                      <table className="w-full min-w-[660px] text-left text-xs tabular-nums">
                        <thead className="border-b border-[#EFECE6] text-[#8C7B6E] dark:border-[#2E2924] dark:text-[#9E9287]">
                          <tr className="whitespace-nowrap">
                            <th className="py-2 pr-3">日期</th>
                            <th className="py-2 pr-3">体重(kg)</th>
                            <th className="py-2 pr-3">当时阶段</th>
                            <th className="py-2 pr-3">DER(kJ)</th>
                            <th className="py-2 pr-3">推荐克重</th>
                            <th className="py-2 pr-3">喂食器</th>
                            <th className="py-2 pr-3">备注</th>
                            <th className="py-2 text-right">操作</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5F1EB] dark:divide-[#2A2521]">
                          {activeRecords.map((rec) => (
                            <tr
                              key={rec.id}
                              className="hover:bg-[#FCFBF9] dark:hover:bg-[#25211D]"
                            >
                              <td className="whitespace-nowrap py-2.5 pr-3 font-medium text-[#2C241E] dark:text-[#F3EDE6]">
                                {rec.recordedDate}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                                {rec.weightKg.toFixed(2)}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-[#6E6055] dark:text-[#B5A99E]">
                                {rec.stageLabelSnapshot}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-[#6E6055] dark:text-[#B5A99E]">
                                {rec.derKjSnapshot}
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 font-bold text-[#D97736] dark:text-[#F09A58]">
                                {rec.recommendedPrimaryGrams} g
                              </td>
                              <td className="whitespace-nowrap py-2.5 pr-3 text-[#52463D] dark:text-[#DED4C9]">
                                {rec.recommendedFeederPortions
                                  ? `${rec.recommendedFeederPortions} 份`
                                  : '--'}
                              </td>
                              <td className="max-w-[140px] truncate py-2.5 pr-3 text-[#8C7B6E] dark:text-[#9E9287]">
                                {rec.notes || '--'}
                              </td>
                              <td className="whitespace-nowrap py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => deleteWeightRecord(rec.id)}
                                  className="rounded p-1 text-[#A89A8E] hover:bg-rose-50 hover:text-rose-600 dark:text-[#8E8278] dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                                  title="删除此记录"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* 成长里程碑事件管理 */}
              <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
                <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                  <Flag className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                  成长里程碑事件（自动标注在成长图表中）
                </h4>

                <form
                  onSubmit={handleAddEvent}
                  className="mt-3 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="date"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    className="rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                    required
                  />
                  <select
                    value={evtType}
                    onChange={(e) => setEvtType(e.target.value as CatEventType)}
                    className="rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                  >
                    {(Object.keys(EVENT_TYPE_LABEL) as CatEventType[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {EVENT_TYPE_LABEL[k]}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="text"
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    placeholder="事件说明（如：换粮、绝育）"
                    className="min-w-[140px] flex-1 rounded-lg border border-[#E5DDD3] bg-white px-2.5 py-1.5 text-xs dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                    required
                  />
                  <button
                    type="submit"
                    className="shrink-0 whitespace-nowrap rounded-lg bg-[#2C241E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#42372E] dark:bg-[#D97736] dark:hover:bg-[#C26528]"
                  >
                    + 打点记录
                  </button>
                </form>

                {activeEvents.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {activeEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="inline-flex max-w-full items-center gap-2 rounded-xl border border-[#EFECE6] bg-[#FAF7F2] px-3 py-1.5 text-xs dark:border-[#302A25] dark:bg-[#25211D]"
                      >
                        <span className="shrink-0 whitespace-nowrap font-semibold text-[#D97736] tabular-nums dark:text-[#F09A58]">
                          {ev.eventDate}
                        </span>
                        <span className="min-w-0 break-words text-[#2C241E] dark:text-[#F3EDE6]">
                          {ev.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteCatEvent(ev.id)}
                          className="shrink-0 text-[#A89A8E] hover:text-rose-600 dark:text-[#8E8278] dark:hover:text-rose-400"
                          title="移除"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <CatFormModal
        open={catModalOpen}
        editingCat={editingCat}
        onClose={() => setCatModalOpen(false)}
      />
      <FeedingPlanModal
        open={!!planModalCat}
        cat={planModalCat}
        onClose={() => setPlanModalCat(null)}
      />
    </div>
  );
};
