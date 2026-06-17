import { Task } from './task';
import { Dependency } from './dependency';
import { Resource } from './resource';

export interface Project {
  id: string;
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  baselineSetAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectData {
  project: Project;
  tasks: Task[];
  dependencies: Dependency[];
  resources: Resource[];
}

export function createProject(partial: Partial<Project>): Project {
  const now = Date.now();
  const startDate = partial.startDate || new Date().toISOString().split('T')[0];
  const endDate = partial.endDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  return {
    id: partial.id || `project_${now}_${Math.random().toString(36).slice(2, 9)}`,
    name: partial.name || 'Untitled Project',
    description: partial.description || '',
    startDate,
    endDate,
    baselineSetAt: partial.baselineSetAt ?? null,
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
  };
}

export function validateProject(project: Project): string[] {
  const errors: string[] = [];
  if (!project.name.trim()) {
    errors.push('Project name cannot be empty');
  }
  if (project.startDate > project.endDate) {
    errors.push('Start date must be before end date');
  }
  return errors;
}
