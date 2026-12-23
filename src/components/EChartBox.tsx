import React, { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import { Download } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface EChartBoxProps {
  option: echarts.EChartsOption;
  height?: number;
  exportName?: string;
  className?: string;
}

export const EChartBox: React.FC<EChartBoxProps> = ({
  option,
  height = 340,
  exportName,
  className = '',
}) => {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el);
    instanceRef.current = chart;

    const observer = new ResizeObserver(() => {
      chart.resize();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.dispose();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (instanceRef.current) {
      instanceRef.current.setOption(option, { notMerge: true });
    }
  }, [option]);

  const handleExportPng = () => {
    if (!instanceRef.current) return;
    const url = instanceRef.current.getDataURL({
      type: 'png',
      pixelRatio: 2,
      backgroundColor: isDark ? '#1E1B18' : '#FFFFFF',
    });
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName || 'cat-chart'}-${new Date()
      .toISOString()
      .slice(0, 10)}.png`;
    a.click();
  };

  return (
    <div className={className}>
      {exportName && (
        <div className="mb-1 flex justify-end">
          <button
            type="button"
            onClick={handleExportPng}
            title="导出高清 PNG 图片"
            className="flex items-center gap-1 rounded-lg border border-[#EFECE6] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#7D6E63] transition hover:border-[#D97736] hover:bg-white hover:text-[#D97736] dark:border-[#342E28] dark:bg-[#26221E] dark:text-[#ADA095] dark:hover:border-[#E88846] dark:hover:bg-[#2E2924] dark:hover:text-[#F09A58]"
          >
            <Download className="h-3 w-3" />
            保存高清图
          </button>
        </div>
      )}
      <div
        ref={containerRef}
        style={{ height: `${height}px`, width: '100%' }}
      />
    </div>
  );
};
