import React, { useRef, useEffect, useState, useMemo } from 'react';
import { Resource } from '../../models/resource';
import { Task } from '../../models/task';
import { TimelineConfig, getScaleUnitWidth, dateToX, getTimelineTicks } from '../../engine/timeline';
import { calculateAllResourceLoads } from '../../engine/criticalPath';
import { isWeekend, getToday } from '../../utils/date';

interface ResourceHeatmapProps {
  resources: Resource[];
  tasks: Task[];
  timelineConfig: TimelineConfig;
  scrollX: number;
  onScrollXChange: (x: number) => void;
  width?: number;
}

interface TooltipData {
  resource: Resource;
  date: string;
  load: number;
  capacity: number;
  x: number;
  y: number;
}

export const ResourceHeatmap: React.FC<ResourceHeatmapProps> = ({
  resources,
  tasks,
  timelineConfig,
  scrollX,
  onScrollXChange,
  width,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  const rowHeight = timelineConfig.rowHeight;
  const scaleUnitWidth = getScaleUnitWidth(timelineConfig.scale, timelineConfig);

  const loadData = useMemo(() => {
    return calculateAllResourceLoads(tasks, timelineConfig.startDate, timelineConfig.endDate);
  }, [tasks, timelineConfig.startDate, timelineConfig.endDate]);

  const ticks = useMemo(() => {
    return getTimelineTicks(timelineConfig);
  }, [timelineConfig]);

  const totalWidth = useMemo(() => {
    const level1Ticks = ticks.filter((t) => t.level === 1);
    if (level1Ticks.length === 0) return 0;
    const lastTick = level1Ticks[level1Ticks.length - 1];
    return lastTick.x + lastTick.width;
  }, [ticks]);

  const totalHeight = resources.length * rowHeight;

  const getLoadColor = (load: number, capacity: number): string => {
    const capacityHours = capacity * 8;
    const percentage = capacityHours > 0 ? (load / capacityHours) * 100 : 0;
    if (percentage <= 50) {
      const green = 200 + Math.floor((55 * (50 - percentage)) / 50);
      return `rgb(34, ${green}, 34)`;
    } else if (percentage <= 80) {
      const t = (percentage - 50) / 30;
      const r = Math.floor(34 + 221 * t);
      const g = Math.floor(197 - 73 * t);
      return `rgb(${r}, ${g}, 34)`;
    } else if (percentage <= 100) {
      const t = (percentage - 80) / 20;
      const r = 255;
      const g = Math.floor(124 - 52 * t);
      return `rgb(${r}, ${g}, 34)`;
    } else {
      return 'rgb(239, 68, 68)';
    }
  };

  const draw = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const viewportWidth = width || container.clientWidth;
    const viewportHeight = container.clientHeight;

    canvas.width = viewportWidth * dpr;
    canvas.height = viewportHeight * dpr;
    canvas.style.width = `${viewportWidth}px`;
    canvas.style.height = `${viewportHeight}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, viewportWidth, viewportHeight);

    const bgColor = '#0f172a';
    const borderColor = '#334155';
    const weekendBgColor = 'rgba(239, 68, 68, 0.05)';
    const todayColor = '#ef4444';

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    const dayTicks = ticks.filter((t) => t.level === 1);

    resources.forEach((resource, rowIndex) => {
      const y = rowIndex * rowHeight;
      const resourceLoads = loadData.get(resource.id) || new Map();

      dayTicks.forEach((tick) => {
        const x = tick.x - scrollX;
        if (x + tick.width < 0 || x > viewportWidth) return;

        const load = resourceLoads.get(tick.date) || 0;
        const isWeekendDay = isWeekend(tick.date);

        if (isWeekendDay) {
          ctx.fillStyle = weekendBgColor;
          ctx.fillRect(x, y, tick.width, rowHeight);
        }

        ctx.fillStyle = getLoadColor(load, resource.capacity);
        const padding = 2;
        ctx.fillRect(
          x + padding,
          y + padding,
          tick.width - padding * 2,
          rowHeight - padding * 2
        );

        const capacityHours = resource.capacity * 8;
        if (load > capacityHours) {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', x + tick.width / 2, y + rowHeight / 2);
        }

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tick.width - 1, rowHeight - 1);
      });
    });

    const today = getToday();
    const todayX = dateToX(today, timelineConfig) - scrollX;

    if (todayX > 0 && todayX < viewportWidth) {
      ctx.strokeStyle = todayColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(todayX, 0);
      ctx.lineTo(todayX, viewportHeight);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, totalHeight - 0.5);
    ctx.lineTo(viewportWidth, totalHeight - 0.5);
    ctx.stroke();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left + scrollX;
    const mouseY = e.clientY - rect.top;

    const rowIndex = Math.floor(mouseY / rowHeight);
    if (rowIndex < 0 || rowIndex >= resources.length) {
      setTooltip(null);
      return;
    }

    const resource = resources[rowIndex];
    const dayTicks = ticks.filter((t) => t.level === 1);

    const tick = dayTicks.find((t) => mouseX >= t.x && mouseX < t.x + t.width);
    if (!tick) {
      setTooltip(null);
      return;
    }

    const resourceLoads = loadData.get(resource.id) || new Map();
    const load = resourceLoads.get(tick.date) || 0;

    setTooltip({
      resource,
      date: tick.date,
      load,
      capacity: resource.capacity * 8,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseLeave = () => {
    setTooltip(null);
  };

  useEffect(() => {
    draw();
  }, [resources, tasks, timelineConfig, scrollX, width]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      onScrollXChange(container.scrollLeft);
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [onScrollXChange]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollLeft = scrollX;
    }
  }, [scrollX]);

  return (
    <div
      ref={containerRef}
      className="relative overflow-auto bg-slate-900"
      style={{ height: totalHeight }}
    >
      <div
        className="absolute top-0 left-0"
        style={{ width: totalWidth, height: totalHeight }}
      >
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0 cursor-crosshair"
          style={{ transform: `translateX(${-scrollX}px)` }}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
        />
      </div>
      {tooltip && (
        <div
          className="absolute z-50 pointer-events-none bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-100 shadow-xl"
          style={{
            left: tooltip.x + 12,
            top: tooltip.y + 12,
            maxWidth: '200px',
          }}
        >
          <div className="font-medium text-white mb-1">{tooltip.resource.name}</div>
          <div className="text-slate-400 text-xs mb-1">{tooltip.date}</div>
          <div className="flex items-center gap-2">
            <span>负载:</span>
            <span
              className={
                tooltip.load > tooltip.capacity
                  ? 'text-red-400 font-medium'
                  : 'text-green-400'
              }
            >
              {tooltip.load.toFixed(1)}h / {tooltip.capacity}h
            </span>
          </div>
          {tooltip.load > tooltip.capacity && (
            <div className="text-red-400 text-xs mt-1">⚠ 资源冲突</div>
          )}
        </div>
      )}
    </div>
  );
};

export default ResourceHeatmap;
