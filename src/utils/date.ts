export function addDays(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
}

export function addWeeks(dateStr: string, weeks: number): string {
  return addDays(dateStr, weeks * 7);
}

export function addMonths(dateStr: string, months: number): string {
  const date = new Date(dateStr);
  date.setMonth(date.getMonth() + months);
  return date.toISOString().split('T')[0];
}

export function diffDays(startStr: string, endStr: string): number {
  const start = new Date(startStr);
  const end = new Date(endStr);
  const diffTime = end.getTime() - start.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
}

export function diffWeeks(startStr: string, endStr: string): number {
  return Math.ceil(diffDays(startStr, endStr) / 7);
}

export function diffMonths(startStr: string, endStr: string): number {
  const start = new Date(startStr);
  const end = new Date(endStr);
  return (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1;
}

export function getWeekStart(dateStr: string): string {
  const date = new Date(dateStr);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(date.setDate(diff)).toISOString().split('T')[0];
}

export function getMonthStart(dateStr: string): string {
  const date = new Date(dateStr);
  date.setDate(1);
  return date.toISOString().split('T')[0];
}

export function getMonthEnd(dateStr: string): string {
  const date = new Date(dateStr);
  date.setMonth(date.getMonth() + 1);
  date.setDate(0);
  return date.toISOString().split('T')[0];
}

export function isSameDay(date1: string, date2: string): boolean {
  return date1 === date2;
}

export function isSameWeek(date1: string, date2: string): boolean {
  return getWeekStart(date1) === getWeekStart(date2);
}

export function isSameMonth(date1: string, date2: string): boolean {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth();
}

export function getDayOfWeek(dateStr: string): number {
  return new Date(dateStr).getDay();
}

export function getMonthName(dateStr: string): string {
  return new Date(dateStr).toLocaleString('zh-CN', { month: 'long' });
}

export function getYear(dateStr: string): number {
  return new Date(dateStr).getFullYear();
}

export function formatDate(dateStr: string, format: 'short' | 'long' | 'iso' = 'short'): string {
  const date = new Date(dateStr);
  if (format === 'iso') return dateStr;
  if (format === 'long') {
    return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  return date.toLocaleDateString('zh-CN');
}

export function getDatesBetween(startStr: string, endStr: string): string[] {
  const dates: string[] = [];
  let current = new Date(startStr);
  const end = new Date(endStr);
  while (current <= end) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function getWeeksBetween(startStr: string, endStr: string): string[] {
  const weeks: string[] = [];
  let current = getWeekStart(startStr);
  const end = endStr;
  while (current <= end) {
    weeks.push(current);
    current = addWeeks(current, 1);
  }
  return weeks;
}

export function getMonthsBetween(startStr: string, endStr: string): string[] {
  const months: string[] = [];
  let current = getMonthStart(startStr);
  const end = endStr;
  while (current <= end) {
    months.push(current);
    current = addMonths(current, 1);
  }
  return months;
}

export function minDate(date1: string, date2: string): string {
  return date1 < date2 ? date1 : date2;
}

export function maxDate(date1: string, date2: string): string {
  return date1 > date2 ? date1 : date2;
}

export function isWeekend(dateStr: string): boolean {
  const day = getDayOfWeek(dateStr);
  return day === 0 || day === 6;
}

export function getToday(): string {
  return new Date().toISOString().split('T')[0];
}
