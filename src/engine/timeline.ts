import { TimelineScale } from '../types';
import {
  addDays,
  addWeeks,
  addMonths,
  getDatesBetween,
  getWeeksBetween,
  getMonthsBetween,
  getWeekStart,
  getMonthStart,
  diffDays,
  minDate,
  maxDate,
} from '../utils/date';

export interface TimelineConfig {
  scale: TimelineScale;
  startDate: string;
  endDate: string;
  dayWidth: number;
  weekWidth: number;
  monthWidth: number;
  rowHeight: number;
  headerHeight: number;
}

export const DEFAULT_TIMELINE_CONFIG: TimelineConfig = {
  scale: 'day',
  startDate: new Date().toISOString().split('T')[0],
  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  dayWidth: 40,
  weekWidth: 120,
  monthWidth: 240,
  rowHeight: 40,
  headerHeight: 60,
};

export interface TimelineTick {
  date: string;
  label: string;
  x: number;
  width: number;
  level: number;
}

export function getScaleUnitWidth(scale: TimelineScale, config: TimelineConfig): number {
  switch (scale) {
    case 'day':
      return config.dayWidth;
    case 'week':
      return config.weekWidth;
    case 'month':
      return config.monthWidth;
  }
}

export function getUnitStartDate(date: string, scale: TimelineScale): string {
  switch (scale) {
    case 'day':
      return date;
    case 'week':
      return getWeekStart(date);
    case 'month':
      return getMonthStart(date);
  }
}

export function getNextUnitDate(date: string, scale: TimelineScale): string {
  switch (scale) {
    case 'day':
      return addDays(date, 1);
    case 'week':
      return addWeeks(date, 1);
    case 'month':
      return addMonths(date, 1);
  }
}

export function getUnitsBetween(start: string, end: string, scale: TimelineScale): string[] {
  switch (scale) {
    case 'day':
      return getDatesBetween(start, end);
    case 'week':
      return getWeeksBetween(start, end);
    case 'month':
      return getMonthsBetween(start, end);
  }
}

export function dateToX(
  date: string,
  config: TimelineConfig,
  viewStartDate?: string
): number {
  const start = viewStartDate || config.startDate;
  const unitWidth = getScaleUnitWidth(config.scale, config);
  const diff = diffDays(start, date) - 1;

  if (config.scale === 'day') {
    return diff * unitWidth;
  }

  const unitStart = getUnitStartDate(date, config.scale);
  const units = getUnitsBetween(start, unitStart, config.scale);
  return (units.length - 1) * unitWidth;
}

export function xToDate(
  x: number,
  config: TimelineConfig,
  viewStartDate?: string
): string {
  const start = viewStartDate || config.startDate;
  const unitWidth = getScaleUnitWidth(config.scale, config);
  const unitIndex = Math.floor(x / unitWidth);

  if (config.scale === 'day') {
    return addDays(start, unitIndex);
  }

  const units = getUnitsBetween(start, addMonths(start, 24), config.scale);
  return units[Math.min(unitIndex, units.length - 1)] || start;
}

export function getDurationWidth(
  startDate: string,
  endDate: string,
  config: TimelineConfig
): number {
  const unitWidth = getScaleUnitWidth(config.scale, config);
  const units = getUnitsBetween(startDate, endDate, config.scale);
  return units.length * unitWidth;
}

export function snapXToUnit(x: number, config: TimelineConfig): number {
  const unitWidth = getScaleUnitWidth(config.scale, config);
  return Math.round(x / unitWidth) * unitWidth;
}

export function snapDateToUnit(date: string, config: TimelineConfig): string {
  return getUnitStartDate(date, config.scale);
}

export function getTimelineTicks(config: TimelineConfig): TimelineTick[] {
  const ticks: TimelineTick[] = [];
  const units = getUnitsBetween(config.startDate, config.endDate, config.scale);
  const unitWidth = getScaleUnitWidth(config.scale, config);

  units.forEach((unit, index) => {
    const date = new Date(unit);
    let label = '';

    if (config.scale === 'day') {
      label = `${date.getMonth() + 1}/${date.getDate()}`;
    } else if (config.scale === 'week') {
      const weekEnd = addDays(unit, 6);
      label = `${date.getMonth() + 1}/${date.getDate()} - ${new Date(weekEnd).getMonth() + 1}/${new Date(weekEnd).getDate()}`;
    } else {
      label = `${date.getFullYear()}年${date.getMonth() + 1}月`;
    }

    ticks.push({
      date: unit,
      label,
      x: index * unitWidth,
      width: unitWidth,
      level: 1,
    });
  });

  if (config.scale === 'day') {
    const months = getUnitsBetween(config.startDate, config.endDate, 'month');
    months.forEach((month) => {
      const monthDate = new Date(month);
      const x = dateToX(month, config);
      const monthEnd = getNextUnitDate(month, 'month');
      const width = dateToX(monthEnd, config) - x;

      ticks.push({
        date: month,
        label: `${monthDate.getFullYear()}年${monthDate.getMonth() + 1}月`,
        x,
        width,
        level: 2,
      });
    });
  }

  return ticks;
}

export function getVisibleRange(
  scrollX: number,
  viewportWidth: number,
  config: TimelineConfig
): { start: string; end: string } {
  const startDate = xToDate(scrollX, config);
  const endDate = xToDate(scrollX + viewportWidth, config);
  return { start: startDate, end: endDate };
}

export function extendTimelineRange(
  tasks: { plannedStart: string; plannedEnd: string }[],
  config: TimelineConfig,
  padding: number = 7
): TimelineConfig {
  if (tasks.length === 0) return config;

  const allStarts = tasks.map((t) => t.plannedStart);
  const allEnds = tasks.map((t) => t.plannedEnd);

  const minStart = allStarts.reduce(minDate);
  const maxEnd = allEnds.reduce(maxDate);

  const paddedStart = addDays(minStart, -padding);
  const paddedEnd = addDays(maxEnd, padding);

  return {
    ...config,
    startDate: minDate(config.startDate, paddedStart),
    endDate: maxDate(config.endDate, paddedEnd),
  };
}

export function getTaskXAndWidth(
  task: { plannedStart: string; plannedEnd: string },
  config: TimelineConfig
): { x: number; width: number } {
  const x = dateToX(task.plannedStart, config);
  const width = getDurationWidth(task.plannedStart, task.plannedEnd, config);
  return { x, width };
}

export function getMilestoneX(
  date: string,
  config: TimelineConfig
): number {
  return dateToX(date, config) + getScaleUnitWidth(config.scale, config) / 2;
}
