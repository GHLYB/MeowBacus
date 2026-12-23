import React, { useEffect, useMemo, useState } from 'react';
import type * as echarts from 'echarts';
import { BarChart3, LineChart, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import {
  calculateDailyFeeding,
  calculateRerKj,
} from '../core/nutrition/engine';
import { calculateCatAge, getTodayISO } from '../core/nutrition/age';
import { KJ_PER_KCAL, round1, round2 } from '../core/nutrition/units';
import { EChartBox } from '../components/EChartBox';

interface ChartsPageProps {
  initialCatId?: string;
}

function useIsCompactScreen(): boolean {
  const [compact, setCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return compact;
}

export const ChartsPage: React.FC<ChartsPageProps> = ({ initialCatId }) => {
  const {
    cats,
    foods,
    catEvents,
    getRecordsForCat,
    getLatestWeightForCat,
    getPlanForCat,
    getFoodById,
  } = useApp();
  const { isDark } = useTheme();
  const isCompact = useIsCompactScreen();

  const [selectedCatId, setSelectedCatId] = useState<string>(
    initialCatId && cats.some((c) => c.id === initialCatId)
      ? initialCatId
      : cats[0]?.id ?? ''
  );
  const [singleXAxis, setSingleXAxis] = useState<'date' | 'age'>('date');

  const [compareXAxis, setCompareXAxis] = useState<'age' | 'date'>('age');
  const [compareMetric, setCompareMetric] = useState<'weight' | 'grams'>(
    'weight'
  );

  const [simFoodId, setSimFoodId] = useState<string>(foods[0]?.id ?? '');
  const [simAdultWeight, setSimAdultWeight] = useState<number>(4.2);

  const activeCat =
    cats.find((c) => c.id === selectedCatId) ?? cats[0] ?? null;
  const simFood = foods.find((f) => f.id === simFoodId) ?? foods[0];

  const todayISO = getTodayISO();

  // ECharts 深/浅双主题调色板
  const chartColors = useMemo(
    () =>
      isDark
        ? {
            tooltipBg: 'rgba(28, 24, 21, 0.96)',
            tooltipBorder: '#3A332C',
            tooltipText: '#F3EDE6',
            legendText: '#BFB3A8',
            legendPageText: '#9E9287',
            axisLine: '#3D352E',
            axisLabel: '#A89C91',
            splitLine: '#2B2621',
            scatterLabelBg: 'rgba(26, 22, 19, 0.90)',
            scatterLabelText: '#F5EFE8',
            scatterBorder: '#1E1B18',
          }
        : {
            tooltipBg: 'rgba(255, 255, 255, 0.96)',
            tooltipBorder: '#EFECE6',
            tooltipText: '#2C241E',
            legendText: '#6E6055',
            legendPageText: '#7D6E63',
            axisLine: '#E5DDD3',
            axisLabel: '#7D6E63',
            splitLine: '#F3EFE9',
            scatterLabelBg: 'rgba(255, 255, 255, 0.90)',
            scatterLabelText: '#2C241E',
            scatterBorder: '#FFFFFF',
          },
    [isDark]
  );

  const currentCatSnapshots = useMemo(() => {
    return cats.map((cat) => {
      const latest = getLatestWeightForCat(cat.id);
      const plan = getPlanForCat(cat.id);
      const primaryFood = simFood ?? getFoodById(plan?.primaryFoodId);
      const w = latest?.weightKg ?? 3.5;
      const calc =
        primaryFood && plan
          ? calculateDailyFeeding({
              cat,
              currentWeightKg: w,
              primaryFood,
              plan: { ...plan, mode: 'pure_dry', enableTreatDeduction: false },
              dateISO: todayISO,
            })
          : null;
      return {
        cat,
        weightKg: w,
        ageMonths: round1(calculateCatAge(cat.birthday, todayISO).exactMonths),
        grams: calc?.primaryFoodGrams ?? 0,
        stageLabel: calc?.stageLabel ?? '',
      };
    });
  }, [cats, getLatestWeightForCat, getPlanForCat, getFoodById, simFood, todayISO]);

  // 图表 1：单猫成长双轴趋势图
  const singleCatOption = useMemo<echarts.EChartsOption>(() => {
    if (!activeCat) return {};
    const records = getRecordsForCat(activeCat.id);
    const events = catEvents.filter((e) => e.catId === activeCat.id);

    const xData = records.map((r) =>
      singleXAxis === 'date'
        ? r.recordedDate
        : `${round1(r.ageDaysSnapshot / 30.4375)}月`
    );

    const markLineData =
      singleXAxis === 'date'
        ? events
            .filter((ev) => records.some((r) => r.recordedDate === ev.eventDate))
            .map((ev) => ({
              xAxis: ev.eventDate,
              label: {
                formatter: ev.title,
                color: isDark ? '#F09A58' : '#8A3F13',
                fontSize: 10,
              },
              lineStyle: { color: '#D97736', type: 'dashed' as const },
            }))
        : [];

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartColors.tooltipBg,
        borderColor: chartColors.tooltipBorder,
        textStyle: { color: chartColors.tooltipText, fontSize: 12 },
      },
      legend: {
        bottom: 2,
        type: 'scroll',
        textStyle: { color: chartColors.legendText, fontSize: 12 },
        pageTextStyle: { color: chartColors.legendPageText },
      },
      grid: {
        left: isCompact ? 40 : 50,
        right: isCompact ? 42 : 54,
        top: 38,
        bottom: 52,
      },
      xAxis: {
        type: 'category',
        data: xData,
        axisLine: { lineStyle: { color: chartColors.axisLine } },
        axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: '体重 (kg)',
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          splitLine: {
            lineStyle: { color: chartColors.splitLine, type: 'dashed' },
          },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        },
        {
          type: 'value',
          name: '喂食量 (g)',
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        },
      ],
      series: [
        {
          name: '每日推荐克重 (g)',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 30,
          itemStyle: {
            color: isDark
              ? 'rgba(232, 136, 70, 0.34)'
              : 'rgba(217, 119, 54, 0.28)',
            borderColor: '#E88846',
            borderWidth: 1,
            borderRadius: [6, 6, 0, 0],
          },
          data: records.map((r) => r.recommendedPrimaryGrams),
        },
        {
          name: '实测体重 (kg)',
          type: 'line',
          yAxisIndex: 0,
          smooth: true,
          symbolSize: 9,
          lineStyle: { width: 3, color: activeCat.avatarColor },
          itemStyle: { color: activeCat.avatarColor },
          data: records.map((r) => r.weightKg),
          markLine:
            markLineData.length > 0
              ? { symbol: ['none', 'none'], data: markLineData }
              : undefined,
        },
      ],
    };
  }, [activeCat, getRecordsForCat, catEvents, singleXAxis, chartColors, isDark, isCompact]);

  // 图表 2：多猫横向对比
  const multiCatOption = useMemo<echarts.EChartsOption>(() => {
    if (cats.length === 0) return {};

    if (compareXAxis === 'age') {
      return {
        tooltip: {
          trigger: 'item',
          backgroundColor: chartColors.tooltipBg,
          borderColor: chartColors.tooltipBorder,
          textStyle: { color: chartColors.tooltipText, fontSize: 12 },
          formatter: (params: unknown) => {
            const p = params as {
              seriesName: string;
              value: [number, number, string];
            };
            const unit = compareMetric === 'weight' ? 'kg' : 'g/天';
            return `<strong>${p.seriesName}</strong><br/>月龄：${p.value[0]} 个月<br/>${
              compareMetric === 'weight' ? '体重' : '推荐喂食量'
            }：<strong>${p.value[1]} ${unit}</strong><br/>日期：${p.value[2]}`;
          },
        },
        legend: {
          bottom: 2,
          type: 'scroll',
          textStyle: { color: chartColors.legendText, fontSize: 12 },
          pageTextStyle: { color: chartColors.legendPageText },
        },
        grid: {
          left: isCompact ? 40 : 50,
          right: isCompact ? 16 : 28,
          top: 38,
          bottom: 68,
        },
        xAxis: {
          type: 'value',
          name: '月龄 (月)',
          nameLocation: 'middle',
          nameGap: 22,
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          axisLine: { lineStyle: { color: chartColors.axisLine } },
          splitLine: {
            lineStyle: { color: chartColors.splitLine, type: 'dashed' },
          },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        },
        yAxis: {
          type: 'value',
          name: compareMetric === 'weight' ? '体重 (kg)' : '每日克重 (g)',
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          splitLine: {
            lineStyle: { color: chartColors.splitLine, type: 'dashed' },
          },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        },
        series: cats.map((cat) => {
          const recs = getRecordsForCat(cat.id);
          return {
            name: cat.name,
            type: 'line',
            smooth: true,
            symbolSize: 10,
            lineStyle: { width: 2.5, color: cat.avatarColor },
            itemStyle: { color: cat.avatarColor },
            data: recs.map((r) => [
              round1(r.ageDaysSnapshot / 30.4375),
              compareMetric === 'weight'
                ? r.weightKg
                : r.recommendedPrimaryGrams,
              r.recordedDate,
            ]),
          };
        }),
      };
    }

    const allDates = Array.from(
      new Set(
        cats.flatMap((c) => getRecordsForCat(c.id).map((r) => r.recordedDate))
      )
    ).sort();

    return {
      tooltip: {
        trigger: 'axis',
        backgroundColor: chartColors.tooltipBg,
        borderColor: chartColors.tooltipBorder,
        textStyle: { color: chartColors.tooltipText, fontSize: 12 },
      },
      legend: {
        bottom: 2,
        type: 'scroll',
        textStyle: { color: chartColors.legendText, fontSize: 12 },
        pageTextStyle: { color: chartColors.legendPageText },
      },
      grid: {
        left: isCompact ? 40 : 50,
        right: isCompact ? 16 : 24,
        top: 38,
        bottom: 52,
      },
      xAxis: {
        type: 'category',
        data: allDates,
        axisLine: { lineStyle: { color: chartColors.axisLine } },
        axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        name: compareMetric === 'weight' ? '体重 (kg)' : '每日克重 (g)',
        nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
        splitLine: {
          lineStyle: { color: chartColors.splitLine, type: 'dashed' },
        },
        axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
      },
      series: cats.map((cat) => {
        const map = new Map(
          getRecordsForCat(cat.id).map((r) => [r.recordedDate, r])
        );
        return {
          name: cat.name,
          type: 'line',
          smooth: true,
          connectNulls: true,
          symbolSize: 9,
          lineStyle: { width: 2.5, color: cat.avatarColor },
          itemStyle: { color: cat.avatarColor },
          data: allDates.map((d) => {
            const rec = map.get(d);
            if (!rec) return null;
            return compareMetric === 'weight'
              ? rec.weightKg
              : rec.recommendedPrimaryGrams;
          }),
        };
      }),
    };
  }, [cats, getRecordsForCat, compareXAxis, compareMetric, chartColors, isCompact]);

  // 图表 3A：体重 vs 每日喂食克重多阶段理论关系图
  const weightVsGramsOption = useMemo<echarts.EChartsOption>(() => {
    const me = simFood?.meKjPer100g || 1650;
    const weights: number[] = [];
    for (let w = 0.8; w <= 7.5; w += 0.2) {
      weights.push(round2(w));
    }

    const toG = (kj: number) => round1((kj / me) * 100);

    const stageSeries: echarts.SeriesOption[] = [
      {
        name: isCompact ? '幼猫早期(2.5)' : '幼猫快速生长 (0-3.5m · K=2.5)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: '#F97316' },
        data: weights
          .filter((w) => w <= 3.2)
          .map((w) => [w, toG(calculateRerKj(w) * 2.5)]),
      },
      {
        name: isCompact ? '幼猫绝育(1.75)' : '幼猫中期已绝育 (6m · K=1.75)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: '#F59E0B', type: 'dashed' },
        data: weights
          .filter((w) => w >= 1.5 && w <= 5.0)
          .map((w) => [w, toG(calculateRerKj(w) * 1.75)]),
      },
      {
        name: isCompact ? '成年未绝育(1.4)' : '成年未绝育 (K=1.4)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: '#60A5FA' },
        data: weights
          .filter((w) => w >= 2.0)
          .map((w) => [w, toG(calculateRerKj(w) * 1.4)]),
      },
      {
        name: isCompact ? '成年绝育(1.2)' : '成年已绝育·室内常规 (WSAVA K=1.2)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2.5, color: '#34D399' },
        data: weights
          .filter((w) => w >= 2.0)
          .map((w) => [w, toG(calculateRerKj(w) * 1.2)]),
      },
      {
        name: isCompact ? 'FEDIAF下限' : '室内已绝育·FEDIAF下限 (75×BW^0.67)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: '#94A3B8', type: 'dotted' },
        data: weights
          .filter((w) => w >= 2.0)
          .map((w) => [w, toG(75 * Math.pow(w, 0.67) * KJ_PER_KCAL)]),
      },
      {
        name: isCompact ? '减重期(0.8)' : '安全减重期 (0.8×RER理想体重)',
        type: 'line',
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 1.8, color: '#FB7185', type: 'dashed' },
        data: weights
          .filter((w) => w >= 2.5)
          .map((w) => [w, toG(calculateRerKj(w) * 0.8)]),
      },
      {
        name: isCompact ? '猫咪当前位置' : '我家猫咪当前位置',
        type: 'scatter',
        symbolSize: isCompact ? 12 : 15,
        z: 10,
        labelLayout: {
          hideOverlap: true,
        },
        label: {
          show: true,
          formatter: (p: unknown) => {
            const item = p as { data: { catName: string; grams: number } };
            return isCompact
              ? item.data.catName
              : `${item.data.catName} (${item.data.grams}g)`;
          },
          fontSize: isCompact ? 10 : 11,
          fontWeight: 'bold',
          color: chartColors.scatterLabelText,
          backgroundColor: chartColors.scatterLabelBg,
          padding: [2, 5],
          borderRadius: 6,
        },
        data: [...currentCatSnapshots]
          .sort((a, b) => a.weightKg - b.weightKg)
          .map((s, idx) => ({
            value: [s.weightKg, s.grams],
            catName: s.cat.name,
            grams: s.grams,
            stage: s.stageLabel,
            label: {
              position: idx % 2 === 0 ? ('top' as const) : ('bottom' as const),
              distance: 6,
            },
            itemStyle: {
              color: s.cat.avatarColor,
              borderColor: chartColors.scatterBorder,
              borderWidth: 2,
            },
          })),
      },
    ];

    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: chartColors.tooltipBg,
        borderColor: chartColors.tooltipBorder,
        textStyle: { color: chartColors.tooltipText, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            seriesName: string;
            value: [number, number];
            data?: { catName?: string; stage?: string };
          };
          if (p.data?.catName) {
            return `<strong>${p.data.catName}</strong>（${p.data.stage}）<br/>当前体重：${p.value[0]} kg<br/>推荐主粮：<strong>${p.value[1]} g/天</strong>`;
          }
          return `<strong>${p.seriesName}</strong><br/>体重：${p.value[0]} kg<br/>每日克重：<strong>${p.value[1]} g/天</strong>`;
        },
      },
      legend: {
        bottom: 2,
        type: 'scroll',
        itemWidth: isCompact ? 14 : 20,
        itemGap: isCompact ? 8 : 12,
        textStyle: {
          color: chartColors.legendText,
          fontSize: isCompact ? 10 : 11,
        },
        pageTextStyle: { color: chartColors.legendPageText },
      },
      grid: {
        left: isCompact ? 40 : 52,
        right: isCompact ? 14 : 24,
        top: 38,
        bottom: 68,
      },
      xAxis: {
        type: 'value',
        name: '体重 (kg)',
        nameLocation: 'middle',
        nameGap: 22,
        min: 0,
        max: 8,
        interval: isCompact ? 2 : 1,
        nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
        axisLine: { lineStyle: { color: chartColors.axisLine } },
        axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        splitLine: {
          lineStyle: { color: chartColors.splitLine, type: 'dashed' },
        },
      },
      yAxis: {
        type: 'value',
        name: isCompact ? '克重(g)' : '每日喂食克重 (g)',
        nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
        axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
        splitLine: {
          lineStyle: { color: chartColors.splitLine, type: 'dashed' },
        },
      },
      series: stageSeries,
    };
  }, [simFood, currentCatSnapshots, chartColors, isCompact]);

  // 图表 3B：年龄 vs 全生命周期喂食量与典型体重演变仿真
  const lifecycleOption = useMemo<echarts.EChartsOption>(() => {
    const me = simFood?.meKjPer100g || 1650;
    const toG = (kj: number) => round1((kj / me) * 100);

    const ageNodes = [
      { m: 2, label: '2月', wRatio: 0.24, kIntact: 2.5, kNeuter: 2.5 },
      { m: 3, label: '3月', wRatio: 0.36, kIntact: 2.5, kNeuter: 2.5 },
      { m: 4, label: '4月', wRatio: 0.48, kIntact: 2.4, kNeuter: 2.4 },
      { m: 6, label: '6月(绝育)', wRatio: 0.68, kIntact: 2.0, kNeuter: 1.75 },
      { m: 8, label: '8月', wRatio: 0.82, kIntact: 1.73, kNeuter: 1.52 },
      { m: 10, label: '10月', wRatio: 0.92, kIntact: 1.53, kNeuter: 1.33 },
      { m: 12, label: '1岁', wRatio: 0.98, kIntact: 1.4, kNeuter: 1.2 },
      { m: 24, label: '2岁', wRatio: 1.0, kIntact: 1.4, kNeuter: 1.2 },
      { m: 48, label: '4岁', wRatio: 1.0, kIntact: 1.4, kNeuter: 1.2 },
      { m: 84, label: '7岁(初老)', wRatio: 1.0, kIntact: 1.3, kNeuter: 1.1 },
      { m: 120, label: '10岁', wRatio: 0.98, kIntact: 1.3, kNeuter: 1.1 },
      { m: 144, label: '12岁(高龄)', wRatio: 0.95, kIntact: 1.35, kNeuter: 1.3 },
      { m: 168, label: '14岁', wRatio: 0.92, kIntact: 1.4, kNeuter: 1.35 },
    ];

    const weights = ageNodes.map((n) => round2(simAdultWeight * n.wRatio));
    const neuterGrams = ageNodes.map((n, i) =>
      toG(calculateRerKj(weights[i]) * n.kNeuter)
    );
    const intactGrams = ageNodes.map((n, i) =>
      toG(calculateRerKj(weights[i]) * n.kIntact)
    );

    return {
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: chartColors.tooltipBg,
        borderColor: chartColors.tooltipBorder,
        textStyle: { color: chartColors.tooltipText, fontSize: 12 },
      },
      legend: {
        bottom: 2,
        type: 'scroll',
        itemWidth: isCompact ? 14 : 20,
        itemGap: isCompact ? 8 : 12,
        textStyle: {
          color: chartColors.legendText,
          fontSize: isCompact ? 10 : 11,
        },
        pageTextStyle: { color: chartColors.legendPageText },
      },
      grid: {
        left: isCompact ? 40 : 50,
        right: isCompact ? 40 : 54,
        top: 38,
        bottom: 54,
      },
      xAxis: {
        type: 'category',
        data: ageNodes.map((n) => n.label),
        axisLine: { lineStyle: { color: chartColors.axisLine } },
        axisLabel: { color: chartColors.axisLabel, fontSize: 10 },
      },
      yAxis: [
        {
          type: 'value',
          name: isCompact ? '克重(g)' : '每日喂食量 (g)',
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
          splitLine: {
            lineStyle: { color: chartColors.splitLine, type: 'dashed' },
          },
        },
        {
          type: 'value',
          name: isCompact ? '体重(kg)' : '参考体重 (kg)',
          nameTextStyle: { color: chartColors.axisLabel, fontSize: 11 },
          axisLabel: { color: chartColors.axisLabel, fontSize: 11 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: isCompact ? '6月绝育(g)' : '常规家养（6月龄绝育）喂食量 (g)',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { width: 3, color: '#E88846' },
          itemStyle: { color: '#E88846' },
          areaStyle: {
            color: isDark
              ? 'rgba(232, 136, 70, 0.16)'
              : 'rgba(217, 119, 54, 0.10)',
          },
          data: neuterGrams,
        },
        {
          name: isCompact ? '未绝育(g)' : '未绝育喂食量 (g)',
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          lineStyle: { width: 2, color: '#60A5FA', type: 'dashed' },
          itemStyle: { color: '#60A5FA' },
          data: intactGrams,
        },
        {
          name: isCompact
            ? `体重(${simAdultWeight}kg)`
            : `标准生长体重曲线 (成年 ${simAdultWeight}kg)`,
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          lineStyle: { width: 2, color: '#34D399' },
          itemStyle: { color: '#34D399' },
          data: weights,
        },
      ],
    };
  }, [simFood, simAdultWeight, chartColors, isDark, isCompact]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-[#2C241E] dark:text-[#F5EFE8]">
          体重 · 年龄 · 喂食量多维图表中心
        </h2>
        <p className="text-xs text-[#7D6E63] dark:text-[#9E9287]">
          包含历史称重双轴追踪、多猫同龄发育对比与权威营养公式理论曲线仿真（支持一键导出高清 PNG）
        </p>
      </div>

      {/* 体重 - 喂食量多阶段理论关系图 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EFE9] pb-4 dark:border-[#2C2621]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
            <div>
              <h3 className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                体重 – 喂食量多阶段理论关系图（含你家猫咪实时坐标）
              </h3>
              <p className="text-[11px] text-[#8C7B6E] dark:text-[#9E9287]">
                基于所选猫粮代谢能绘制各生命阶段标准曲线，散点即每只猫当前所处位置
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#7D6E63] dark:text-[#A3968B]">参照猫粮：</span>
            <select
              value={simFood?.id ?? ''}
              onChange={(e) => setSimFoodId(e.target.value)}
              className="rounded-lg border border-[#E5DDD3] bg-[#FAF7F2] px-2.5 py-1.5 font-medium text-[#2C241E] dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
            >
              {foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.meKjPer100g} kJ/100g)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <EChartBox
            option={weightVsGramsOption}
            height={360}
            exportName="weight-vs-feeding-curve"
          />
        </div>
      </div>

      {/* 全生命周期 年龄-体重-喂食量 模拟曲线 */}
      <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EFE9] pb-4 dark:border-[#2C2621]">
          <div className="flex items-center gap-2">
            <LineChart className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
            <div>
              <h3 className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                年龄 – 体重 – 喂食量全生命周期演变仿真（2 月龄 → 14 岁）
              </h3>
              <p className="text-[11px] text-[#8C7B6E] dark:text-[#9E9287]">
                直观展示幼猫快速期峰值、绝育后平滑下降、7–11 岁初老微降及 12 岁+ 高龄消化率补偿回升
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="whitespace-nowrap text-[#7D6E63] dark:text-[#A3968B]">
              参考成年体型：
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[3.5, 4.2, 5.0, 6.5].map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setSimAdultWeight(w)}
                  className={`whitespace-nowrap rounded-lg px-2.5 py-1 font-semibold tabular-nums transition ${
                    simAdultWeight === w
                      ? 'bg-[#D97736] text-white'
                      : 'bg-[#FAF7F2] text-[#6E6055] hover:bg-[#EFECE6] dark:bg-[#26221E] dark:text-[#B5A99E] dark:hover:bg-[#312B26]'
                  }`}
                >
                  {w}kg
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-3">
          <EChartBox
            option={lifecycleOption}
            height={330}
            exportName="lifecycle-age-weight-feeding"
          />
        </div>
      </div>

      {/* 历史实测数据双图并排 */}
      {cats.length > 0 && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {/* 单猫成长双轴图 */}
          <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE9] pb-3.5 dark:border-[#2C2621]">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                <h3 className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                  单猫实测成长双轴图
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <select
                  value={activeCat?.id ?? ''}
                  onChange={(e) => setSelectedCatId(e.target.value)}
                  className="rounded-lg border border-[#E5DDD3] bg-[#FAF7F2] px-2.5 py-1 font-semibold text-[#2C241E] dark:border-[#3D352E] dark:bg-[#171411] dark:text-[#F3EDE6]"
                >
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <div className="inline-flex rounded-lg bg-[#FAF7F2] p-0.5 dark:bg-[#171411]">
                  <button
                    type="button"
                    onClick={() => setSingleXAxis('date')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      singleXAxis === 'date'
                        ? 'bg-white text-[#D97736] shadow-2xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    按日期
                  </button>
                  <button
                    type="button"
                    onClick={() => setSingleXAxis('age')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      singleXAxis === 'age'
                        ? 'bg-white text-[#D97736] shadow-2xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    按月龄
                  </button>
                </div>
              </div>
            </div>

            {activeCat && getRecordsForCat(activeCat.id).length < 2 && (
              <p className="mt-2.5 rounded-lg bg-[#FAF7F2] px-3 py-1.5 text-[11px] text-[#8C7B6E] dark:bg-[#25211D] dark:text-[#9E9287]">
                提示：{activeCat.name} 当前有{' '}
                {getRecordsForCat(activeCat.id).length}{' '}
                条称重记录；后续持续录入不同日期的体重后，这里将自动连成完整的历史成长双轴曲线。
              </p>
            )}

            <div className="mt-2">
              <EChartBox
                option={singleCatOption}
                height={310}
                exportName={`cat-growth-${activeCat?.name ?? 'cat'}`}
              />
            </div>
          </div>

          {/* 多猫横向对比图 */}
          <div className="rounded-2xl border border-[#EFECE6] bg-white p-5 shadow-xs dark:border-[#2E2924] dark:bg-[#1E1B18]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3EFE9] pb-3.5 dark:border-[#2C2621]">
              <div className="flex items-center gap-2">
                <LineChart className="h-4 w-4 text-[#D97736] dark:text-[#F09A58]" />
                <h3 className="text-sm font-bold text-[#2C241E] dark:text-[#F3EDE6]">
                  多猫横向对比（同龄 / 日期）
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <div className="inline-flex rounded-lg bg-[#FAF7F2] p-0.5 dark:bg-[#171411]">
                  <button
                    type="button"
                    onClick={() => setCompareXAxis('age')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      compareXAxis === 'age'
                        ? 'bg-white text-[#D97736] shadow-2xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    同月龄对齐
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareXAxis('date')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      compareXAxis === 'date'
                        ? 'bg-white text-[#D97736] shadow-2xs dark:bg-[#2D251E] dark:text-[#F09A58]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    按日期
                  </button>
                </div>

                <div className="inline-flex rounded-lg bg-[#FAF7F2] p-0.5 dark:bg-[#171411]">
                  <button
                    type="button"
                    onClick={() => setCompareMetric('weight')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      compareMetric === 'weight'
                        ? 'bg-white text-[#2C241E] shadow-2xs dark:bg-[#2D251E] dark:text-[#F3EDE6]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    体重
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareMetric('grams')}
                    className={`rounded-md px-2 py-1 font-medium ${
                      compareMetric === 'grams'
                        ? 'bg-white text-[#2C241E] shadow-2xs dark:bg-[#2D251E] dark:text-[#F3EDE6]'
                        : 'text-[#7D6E63] dark:text-[#9E9287]'
                    }`}
                  >
                    克重
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-2">
              <EChartBox
                option={multiCatOption}
                height={310}
                exportName="multi-cat-comparison"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
