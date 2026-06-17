import { Task, createTask } from '../models/task';
import { Dependency, createDependency } from '../models/dependency';
import { ProjectData, createProject } from '../models/project';

export interface CsvRow {
  [key: string]: string;
}

export interface CsvImportOptions {
  delimiter?: string;
  hasHeader?: boolean;
  dateFormat?: string;
}

export interface CsvImportResult {
  success: boolean;
  data?: ProjectData;
  errors: string[];
  warnings: string[];
}

export const CSV_TASK_COLUMNS = [
  { key: 'id', label: 'ID', optional: true },
  { key: 'name', label: 'Task Name', optional: false },
  { key: 'description', label: 'Description', optional: true },
  { key: 'plannedStart', label: 'Start Date', optional: false },
  { key: 'plannedEnd', label: 'End Date', optional: false },
  { key: 'duration', label: 'Duration (days)', optional: true },
  { key: 'progress', label: 'Progress (%)', optional: true },
  { key: 'isMilestone', label: 'Milestone', optional: true },
  { key: 'isGroup', label: 'Group', optional: true },
  { key: 'parentId', label: 'Parent ID', optional: true },
  { key: 'dependencies', label: 'Dependencies', optional: true },
  { key: 'resources', label: 'Resources', optional: true },
  { key: 'order', label: 'Order', optional: true },
];

export function parseCsv(content: string, options: CsvImportOptions = {}): CsvRow[] {
  const { delimiter = ',', hasHeader = true } = options;

  const lines = content.split(/\r?\n/).filter((line) => line.trim() !== '');

  if (lines.length === 0) return [];

  let headers: string[] = [];
  let dataStartIndex = 0;

  if (hasHeader) {
    headers = lines[0].split(delimiter).map((h) => h.trim().toLowerCase());
    dataStartIndex = 1;
  }

  const rows: CsvRow[] = [];

  for (let i = dataStartIndex; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);

    if (!hasHeader) {
      headers = values.map((_, idx) => `col_${idx}`);
    }

    const row: CsvRow = {};
    values.forEach((value, idx) => {
      if (headers[idx]) {
        row[headers[idx]] = value.trim();
      }
    });

    rows.push(row);
  }

  return rows;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;

  const cleaned = dateStr.trim();

  const isoMatch = cleaned.match(/^\d{4}-\d{2}-\d{2}$/);
  if (isoMatch) return cleaned;

  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return null;
}

function parseBoolean(value: string): boolean {
  if (!value) return false;
  const lower = value.toLowerCase().trim();
  return ['yes', 'true', '1', 'y', '是'].includes(lower);
}

function parseNumber(value: string): number | null {
  if (!value) return null;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? null : parsed;
}

export function importFromCsv(
  content: string,
  options: CsvImportOptions = {}
): CsvImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    const rows = parseCsv(content, options);

    if (rows.length === 0) {
      return { success: false, errors: ['No data found in CSV'], warnings: [] };
    }

    const tasks: Task[] = [];
    const dependencies: Dependency[] = [];
    const resourceMap = new Map<string, string>();

    const idMap = new Map<string, string>();

    rows.forEach((row, rowIndex) => {
      const name = row['task name'] || row['name'] || row['task'] || '';
      if (!name) {
        warnings.push(`Row ${rowIndex + 1}: Missing task name, skipping`);
        return;
      }

      const plannedStart = parseDate(row['start date'] || row['start'] || row['plannedstart'] || '');
      const plannedEnd = parseDate(row['end date'] || row['end'] || row['plannedend'] || '');

      if (!plannedStart || !plannedEnd) {
        warnings.push(`Row ${rowIndex + 1}: Invalid dates for task "${name}"`);
        return;
      }

      let duration = parseNumber(row['duration'] || row['duration (days)']);
      if (duration === null) {
        const start = new Date(plannedStart);
        const end = new Date(plannedEnd);
        duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      }

      const progress = parseNumber(row['progress'] || row['progress (%)']) ?? 0;
      const isMilestone = parseBoolean(row['milestone'] || row['ismilestone']);
      const isGroup = parseBoolean(row['group'] || row['isgroup']);
      const order = parseNumber(row['order']) ?? rowIndex;

      const originalId = row['id'];
      const newTask = createTask({
        name,
        description: row['description'] || '',
        plannedStart,
        plannedEnd,
        duration,
        progress: Math.max(0, Math.min(100, progress)),
        isMilestone,
        isGroup,
        order,
      });

      if (originalId) {
        idMap.set(originalId, newTask.id);
      }

      const depStr = row['dependencies'] || row['predecessors'] || '';
      if (depStr) {
        const deps = depStr.split(/[;,]/).map((d) => d.trim()).filter(Boolean);
        deps.forEach((dep) => {
          const match = dep.match(/^(\w+)(FS|SS|FF|SF)?([+-]\d+)?$/i);
          if (match) {
            const fromId = match[1];
            const type = (match[2]?.toUpperCase() || 'FS') as 'FS' | 'SS' | 'FF' | 'SF';
            const lag = match[3] ? parseInt(match[3], 10) : 0;

            dependencies.push(
              createDependency({
                fromTaskId: fromId,
                toTaskId: newTask.id,
                type,
                lag: Math.max(0, lag),
              })
            );
          }
        });
      }

      const resourceStr = row['resources'] || row['assignees'] || '';
      if (resourceStr) {
        const resourceNames = resourceStr.split(/[;,]/).map((r) => r.trim()).filter(Boolean);
        resourceNames.forEach((rName) => {
          if (!resourceMap.has(rName)) {
            resourceMap.set(rName, `resource_${Date.now()}_${resourceMap.size}`);
          }
        });
        newTask.resourceIds = resourceNames.map((r) => resourceMap.get(r)!);
      }

      const parentId = row['parent id'] || row['parentid'] || row['parent'];
      if (parentId) {
        newTask.parentId = parentId;
      }

      tasks.push(newTask);
    });

    dependencies.forEach((dep) => {
      if (idMap.has(dep.fromTaskId)) {
        dep.fromTaskId = idMap.get(dep.fromTaskId)!;
      }
      if (idMap.has(dep.toTaskId)) {
        dep.toTaskId = idMap.get(dep.toTaskId)!;
      }
    });

    tasks.forEach((task) => {
      if (task.parentId && idMap.has(task.parentId)) {
        task.parentId = idMap.get(task.parentId)!;
      }
    });

    const project = createProject({
      name: 'Imported Project',
      startDate: tasks.length > 0 ? tasks[0].plannedStart : new Date().toISOString().split('T')[0],
      endDate: tasks.length > 0 ? tasks[tasks.length - 1].plannedEnd : new Date().toISOString().split('T')[0],
    });

    const resources = Array.from(resourceMap.entries()).map(([name, id], index) => ({
      id,
      projectId: project.id,
      name,
      role: '',
      email: '',
      capacity: 1,
      color: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'][index % 5],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }));

    if (tasks.length === 0) {
      return { success: false, errors: ['No valid tasks could be imported'], warnings };
    }

    return {
      success: true,
      data: { project, tasks, dependencies, resources },
      errors,
      warnings,
    };
  } catch (e) {
    return {
      success: false,
      errors: [e instanceof Error ? e.message : 'Unknown error'],
      warnings: [],
    };
  }
}

export async function readCsvFile(
  file: File,
  options: CsvImportOptions = {}
): Promise<CsvImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      resolve(importFromCsv(content, options));
    };
    reader.onerror = () => {
      resolve({ success: false, errors: ['Failed to read file'], warnings: [] });
    };
    reader.readAsText(file);
  });
}

export function generateCsvTemplate(): string {
  const headers = CSV_TASK_COLUMNS.map((c) => c.label).join(',');
  const example = [
    'task_001',
    '需求分析',
    '收集并分析用户需求',
    '2024-01-01',
    '2024-01-07',
    '7',
    '100',
    'false',
    'false',
    '',
    '',
    '张三,李四',
    '1',
  ].join(',');

  return `${headers}\n${example}`;
}

export function downloadCsvTemplate(): void {
  const template = generateCsvTemplate();
  const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'gantt_import_template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
