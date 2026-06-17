import { Dependency } from '../models/dependency';

export type { Dependency };

export type TimelineScale = 'day' | 'week' | 'month';

export type ViewType = 'gantt' | 'resource';

export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ResourceConflict {
  resourceId: string;
  date: string;
  load: number;
  capacity: number;
}

export interface ChangeSet {
  id: string;
  type: 'create' | 'update' | 'delete';
  entity: 'task' | 'dependency' | 'resource';
  data: unknown;
  timestamp: number;
}

export interface ToolbarItem {
  id: string;
  label: string;
  icon?: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface View {
  id: string;
  label: string;
  render: () => React.ReactNode;
  getToolbarItems: () => ToolbarItem[];
}
