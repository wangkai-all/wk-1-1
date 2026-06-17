export interface Resource {
  id: string;
  projectId: string;
  name: string;
  role?: string;
  email?: string;
  capacity: number;
  color: string;
  createdAt: number;
  updatedAt: number;
}

export const DEFAULT_RESOURCE_COLORS = [
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#84cc16',
];

export function createResource(partial: Partial<Resource>, colorIndex = 0): Resource {
  const now = Date.now();
  return {
    id: partial.id || `resource_${now}_${Math.random().toString(36).slice(2, 9)}`,
    projectId: partial.projectId || 'default',
    name: partial.name || 'New Resource',
    role: partial.role || '',
    email: partial.email || '',
    capacity: partial.capacity ?? 1,
    color: partial.color || DEFAULT_RESOURCE_COLORS[colorIndex % DEFAULT_RESOURCE_COLORS.length],
    createdAt: partial.createdAt || now,
    updatedAt: partial.updatedAt || now,
  };
}

export function validateResource(resource: Resource): string[] {
  const errors: string[] = [];
  if (!resource.name.trim()) {
    errors.push('Resource name cannot be empty');
  }
  if (resource.capacity <= 0) {
    errors.push('Capacity must be positive');
  }
  return errors;
}

export interface ResourceAssignment {
  resourceId: string;
  taskId: string;
  allocation: number;
}
