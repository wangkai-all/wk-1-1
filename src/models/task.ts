export interface TaskBaseline {
  start: string;
  end: string;
  duration: number;
}

export interface Task {
  id: string;
  projectId: string;
  parentId: string | null;
  name: string;
  description?: string;
  progress: number;
  plannedStart: string;
  plannedEnd: string;
  actualStart?: string | null;
  actualEnd?: string | null;
  duration: number;
  isMilestone: boolean;
  isGroup: boolean;
  collapsed: boolean;
  resourceIds: string[];
  order: number;
  baseline?: TaskBaseline | null;
  createdAt: number;
  updatedAt: number;
}

export function createTask(partial: Partial<Task>): Task {
  const now = Date.now();
  return {
    id: partial.id || `task_${now}_${Math.random().toString(36).slice(2, 9)}`,
    projectId: partial.projectId || 'default',
    parentId: partial.parentId || null,
    name: partial.name || 'New Task',
    description: partial.description || '',
    progress: partial.progress ?? 0,
    plannedStart: partial.plannedStart || new Date().toISOString().split('T')[0],
    plannedEnd: partial.plannedEnd || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    actualStart: partial.actualStart ?? null,
    actualEnd: partial.actualEnd ?? null,
    duration: partial.duration ?? 7,
    isMilestone: partial.isMilestone ?? false,
    isGroup: partial.isGroup ?? false,
    collapsed: partial.collapsed ?? false,
    resourceIds: partial.resourceIds || [],
    order: partial.order ?? 0,
    baseline: partial.baseline ?? null,
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
  };
}

export function validateTask(task: Task): string[] {
  const errors: string[] = [];
  if (!task.name.trim()) {
    errors.push('Task name cannot be empty');
  }
  if (task.progress < 0 || task.progress > 100) {
    errors.push('Progress must be between 0 and 100');
  }
  if (task.duration <= 0) {
    errors.push('Duration must be positive');
  }
  if (task.plannedStart > task.plannedEnd) {
    errors.push('Planned start must be before planned end');
  }
  return errors;
}
