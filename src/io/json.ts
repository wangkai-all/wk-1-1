import { ProjectData } from '../models/project';
import { Task, createTask } from '../models/task';
import { Dependency, createDependency } from '../models/dependency';
import { Resource, createResource } from '../models/resource';

export const JSON_EXPORT_VERSION = '1.0';

export interface JsonExportFormat {
  version: string;
  exportedAt: number;
  project: {
    id: string;
    name: string;
    description?: string;
    startDate: string;
    endDate: string;
    baselineSetAt?: number | null;
    createdAt: number;
    updatedAt: number;
  };
  tasks: Task[];
  dependencies: Dependency[];
  resources: Resource[];
}

export function exportToJson(data: ProjectData): string {
  const exportData: JsonExportFormat = {
    version: JSON_EXPORT_VERSION,
    exportedAt: Date.now(),
    project: {
      id: data.project.id,
      name: data.project.name,
      description: data.project.description,
      startDate: data.project.startDate,
      endDate: data.project.endDate,
      baselineSetAt: data.project.baselineSetAt,
      createdAt: data.project.createdAt,
      updatedAt: data.project.updatedAt,
    },
    tasks: data.tasks,
    dependencies: data.dependencies,
    resources: data.resources,
  };

  return JSON.stringify(exportData, null, 2);
}

export function downloadJson(data: ProjectData, filename?: string): void {
  const jsonStr = exportToJson(data);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename || `${data.project.name.replace(/\s+/g, '_')}_${Date.now()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function importFromJson(jsonStr: string): ProjectData {
  let parsed: JsonExportFormat;

  try {
    parsed = JSON.parse(jsonStr);
  } catch (e) {
    throw new Error('Invalid JSON format');
  }

  if (parsed.version !== JSON_EXPORT_VERSION) {
    console.warn(`Importing version ${parsed.version}, expected ${JSON_EXPORT_VERSION}`);
  }

  const tasks: Task[] = parsed.tasks.map((t) => createTask(t));
  const dependencies: Dependency[] = parsed.dependencies.map((d) => createDependency(d));
  const resources: Resource[] = parsed.resources.map((r, i) => createResource(r, i));

  return {
    project: {
      id: parsed.project.id,
      name: parsed.project.name,
      description: parsed.project.description,
      startDate: parsed.project.startDate,
      endDate: parsed.project.endDate,
      baselineSetAt: parsed.project.baselineSetAt,
      createdAt: parsed.project.createdAt,
      updatedAt: parsed.project.updatedAt,
    },
    tasks,
    dependencies,
    resources,
  };
}

export interface JsonImportResult {
  success: boolean;
  data?: ProjectData;
  errors: string[];
}

export function validateJsonImport(jsonStr: string): JsonImportResult {
  const errors: string[] = [];

  try {
    const parsed = JSON.parse(jsonStr);

    if (!parsed.project) {
      errors.push('Missing project data');
    }
    if (!parsed.tasks || !Array.isArray(parsed.tasks)) {
      errors.push('Missing or invalid tasks array');
    }
    if (!parsed.dependencies || !Array.isArray(parsed.dependencies)) {
      errors.push('Missing or invalid dependencies array');
    }
    if (!parsed.resources || !Array.isArray(parsed.resources)) {
      errors.push('Missing or invalid resources array');
    }

    if (errors.length > 0) {
      return { success: false, errors };
    }

    const data = importFromJson(jsonStr);
    return { success: true, data, errors: [] };
  } catch (e) {
    return {
      success: false,
      errors: [e instanceof Error ? e.message : 'Unknown error'],
    };
  }
}

export async function readJsonFile(file: File): Promise<JsonImportResult> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      resolve(validateJsonImport(content));
    };
    reader.onerror = () => {
      resolve({ success: false, errors: ['Failed to read file'] });
    };
    reader.readAsText(file);
  });
}
