import { DependencyType } from '../types';

export interface Dependency {
  id: string;
  projectId: string;
  fromTaskId: string;
  toTaskId: string;
  type: DependencyType;
  lag: number;
  createdAt: number;
  updatedAt: number;
}

export function createDependency(partial: Partial<Dependency>): Dependency {
  const now = Date.now();
  return {
    id: partial.id || `dep_${now}_${Math.random().toString(36).slice(2, 9)}`,
    projectId: partial.projectId || 'default',
    fromTaskId: partial.fromTaskId || '',
    toTaskId: partial.toTaskId || '',
    type: partial.type || 'FS',
    lag: partial.lag ?? 0,
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
  };
}

export function validateDependency(
  dependency: Dependency,
  tasks: { id: string }[]
): string[] {
  const errors: string[] = [];
  const taskIds = new Set(tasks.map(t => t.id));

  if (!taskIds.has(dependency.fromTaskId)) {
    errors.push('From task does not exist');
  }
  if (!taskIds.has(dependency.toTaskId)) {
    errors.push('To task does not exist');
  }
  if (dependency.fromTaskId === dependency.toTaskId) {
    errors.push('Cannot have self-dependency');
  }
  if (dependency.lag < 0) {
    errors.push('Lag cannot be negative');
  }
  return errors;
}

export function getDependencyTypeName(type: DependencyType): string {
  const names: Record<DependencyType, string> = {
    FS: 'Finish-to-Start',
    SS: 'Start-to-Start',
    FF: 'Finish-to-Finish',
    SF: 'Start-to-Finish',
  };
  return names[type];
}
