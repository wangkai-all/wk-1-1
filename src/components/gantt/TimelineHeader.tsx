import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { getTimelineTicks, TimelineConfig, TimelineTick, dateToX } from '../../engine/timeline';
import { isWeekend, getToday } from '../../utils/date';
import { useProjectStore } from '../../store/useProjectStore';

export interface TimelineHeaderRef {
  scrollX: number;
  setScrollX: (x: number) => void;
}

interface TimelineHeaderProps {
  width?: number;
}

export const TimelineHeader = forwardRef<TimelineHeaderRef, TimelineHeaderProps>(({ width }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollXRef = useRef(0);
  const { timelineConfig } = useProjectStore();

  useImperativeHandle(ref, () => ({
    get scrollX() {
      return scrollXRef.current;
    },
    setScrollX: (x: number) => {
      scrollXRef.current = x;
      if (containerRef.current) {
        containerRef.current.scrollLeft = x;
      }
    },
  }));

  const getTotalWidth = (ticks: TimelineTick[], config: TimelineConfig): number => {
    const level1Ticks = ticks.filter((t) => t.level === 1);
    if (level1Ticks.length === 0) return 0;
    const lastTick = level1Ticks[level1Ticks.length - 1];
    return lastTick.x + lastTick.width;
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const ticks = getTimelineTicks(timelineConfig);
    const totalWidth = getTotalWidth(ticks, timelineConfig);
    const viewportWidth = width || containerRef.current?.clientWidth || 1000;
    const headerHeight = timelineConfig.headerHeight;
    const rowHeight = headerHeight / 2;

    canvas.width = viewportWidth * dpr;
    canvas.height = headerHeight * dpr;
    canvas.style.width = `${viewportWidth}px`;
    canvas.style.height = `${headerHeight}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, viewportWidth, headerHeight);

    const scrollX = scrollXRef.current;

    const bgColor = '#1e293b';
    const borderColor = '#334155';
    const textColor = '#94a3b8';
    const textColorLight = '#e2e8f0';
    const weekendBgColor = 'rgba(239, 68, 68, 0.05)';
    const todayColor = '#ef4444';
    const level2BgColor = '#1e293b';

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, viewportWidth, headerHeight);

    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.moveTo(0, rowHeight - 0.5);
    ctx.lineTo(viewportWidth, rowHeight - 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, headerHeight - 0.5);
    ctx.lineTo(viewportWidth, headerHeight - 0.5);
    ctx.stroke();

    const visibleTicks = ticks.filter((tick) => {
      const tickEnd = tick.x + tick.width;
      return tickEnd > scrollX && tick.x < scrollX + viewportWidth;
    });

    if (timelineConfig.scale === 'day') {
      const dayTicks = visibleTicks.filter((t) => t.level === 1);
      const monthTicks = visibleTicks.filter((t) => t.level === 2);

      dayTicks.forEach((tick) => {
        const x = tick.x - scrollX;
        const isWeekendDay = isWeekend(tick.date);

        if (isWeekendDay) {
          ctx.fillStyle = weekendBgColor;
          ctx.fillRect(x, rowHeight, tick.width, rowHeight);
        }

        ctx.strokeStyle = borderColor;
        ctx.beginPath();
        ctx.moveTo(x + tick.width - 0.5, 0);
        ctx.lineTo(x + tick.width - 0.5, headerHeight);
        ctx.stroke();

        ctx.fillStyle = isWeekendDay ? '#64748b' : textColor;
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const date = new Date(tick.date);
        const dayLabel = `${date.getDate()}`;
        ctx.fillText(dayLabel, x + tick.width / 2, rowHeight + rowHeight / 2);
      });

      monthTicks.forEach((tick) => {
        const x = tick.x - scrollX;

        ctx.fillStyle = level2BgColor;
        ctx.fillRect(x, 0, tick.width, rowHeight);

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + tick.width - 0.5, 0);
        ctx.lineTo(x + tick.width - 0.5, rowHeight);
        ctx.stroke();

        ctx.fillStyle = textColorLight;
        ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tick.label, x + tick.width / 2, rowHeight / 2);
      });
    } else if (timelineConfig.scale === 'week') {
      const weekTicks = visibleTicks.filter((t) => t.level === 1);

      weekTicks.forEach((tick) => {
        const x = tick.x - scrollX;

        ctx.strokeStyle = borderColor;
        ctx.beginPath();
        ctx.moveTo(x + tick.width - 0.5, 0);
        ctx.lineTo(x + tick.width - 0.5, headerHeight);
        ctx.stroke();

        const weekStartDate = tick.date;
        const weekEndDate = new Date(weekStartDate);
        weekEndDate.setDate(weekEndDate.getDate() + 6);
        const weekEndStr = weekEndDate.toISOString().split('T')[0];

        const startDate = new Date(weekStartDate);
        const endDate = new Date(weekEndStr);

        ctx.fillStyle = textColorLight;
        ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const monthLabel = `${startDate.getFullYear()}年${startDate.getMonth() + 1}月`;
        ctx.fillText(monthLabel, x + tick.width / 2, rowHeight / 2);

        ctx.fillStyle = textColor;
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const weekLabel = `${startDate.getMonth() + 1}/${startDate.getDate()} - ${endDate.getMonth() + 1}/${endDate.getDate()}`;
        ctx.fillText(weekLabel, x + tick.width / 2, rowHeight + rowHeight / 2);
      });
    } else if (timelineConfig.scale === 'month') {
      const monthTicks = visibleTicks.filter((t) => t.level === 1);

      monthTicks.forEach((tick) => {
        const x = tick.x - scrollX;

        ctx.strokeStyle = borderColor;
        ctx.beginPath();
        ctx.moveTo(x + tick.width - 0.5, 0);
        ctx.lineTo(x + tick.width - 0.5, headerHeight);
        ctx.stroke();

        const date = new Date(tick.date);

        ctx.fillStyle = textColorLight;
        ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const yearLabel = `${date.getFullYear()}年`;
        ctx.fillText(yearLabel, x + tick.width / 2, rowHeight / 2);

        ctx.fillStyle = textColor;
        ctx.font = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const monthLabel = `${date.getMonth() + 1}月`;
        ctx.fillText(monthLabel, x + tick.width / 2, rowHeight + rowHeight / 2);
      });
    }

    const today = getToday();
    const todayX = dateToX(today, timelineConfig) - scrollX;

    if (todayX > 0 && todayX < viewportWidth) {
      ctx.strokeStyle = todayColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(todayX, 0);
      ctx.lineTo(todayX, headerHeight);
      ctx.stroke();

      ctx.fillStyle = todayColor;
      ctx.beginPath();
      ctx.moveTo(todayX, 0);
      ctx.lineTo(todayX - 4, 0);
      ctx.lineTo(todayX, 6);
      ctx.lineTo(todayX + 4, 0);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(todayX, headerHeight);
      ctx.lineTo(todayX - 4, headerHeight);
      ctx.lineTo(todayX, headerHeight - 6);
      ctx.lineTo(todayX + 4, headerHeight);
      ctx.closePath();
      ctx.fill();
    }
  };

  useEffect(() => {
    draw();
  }, [timelineConfig, width]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleScroll = () => {
      scrollXRef.current = container.scrollLeft;
      draw();
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, [timelineConfig, width]);

  useEffect(() => {
    const handleResize = () => draw();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [timelineConfig]);

  const ticks = getTimelineTicks(timelineConfig);
  const totalWidth = getTotalWidth(ticks, timelineConfig);

  return (
    <div
      ref={containerRef}
      className="relative bg-slate-800 border-b border-slate-700 overflow-hidden"
      style={{ height: timelineConfig.headerHeight }}
    >
      <div
        className="absolute top-0 left-0"
        style={{ width: totalWidth, height: timelineConfig.headerHeight }}
      >
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0"
          style={{ transform: `translateX(${-scrollXRef.current}px)` }}
        />
      </div>
    </div>
  );
});

TimelineHeader.displayName = 'TimelineHeader';

export default TimelineHeader;
