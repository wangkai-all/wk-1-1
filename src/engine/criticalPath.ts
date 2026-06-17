import { Dependency } from '../types';
import { Task } from '../models/task';
import { calculateSchedules, buildDependencyGraph, topologicalSort } from './dependency';
import { addDays, diffDays, maxDate } from '../utils/date';

export interface CriticalPathResult {
  criticalTasks: string[];
  projectDuration: number;
  projectStart: string;
  projectEnd: string;
  slackByTask: Map<string, number>;
}

export function calculateCriticalPath(
  tasks: Task[],
  dependencies: Dependency[]
): CriticalPathResult {
  const schedules = calculateSchedules(tasks, dependencies);

  const criticalTasks: string[] = [];
  const slackByTask = new Map<string, number>();

  let projectStart = '';
  let projectEnd = '';

  schedules.forEach((schedule, taskId) => {
    slackByTask.set(taskId, schedule.totalFloat);

    if (schedule.isCritical) {
      criticalTasks.push(taskId);
    }

    if (!projectStart || schedule.earlyStart < projectStart) {
      projectStart = schedule.earlyStart;
    }
    if (!projectEnd || schedule.earlyFinish > projectEnd) {
      projectEnd = schedule.earlyFinish;
    }
  });

  const projectDuration = diffDays(projectStart, projectEnd);

  return {
    criticalTasks,
    projectDuration,
    projectStart,
    projectEnd,
    slackByTask,
  };
}

export function findAllPaths(
  tasks: Task[],
  dependencies: Dependency[],
  startTaskId: string,
  endTaskId: string
): string[][] {
  const graph = buildDependencyGraph(tasks, dependencies);
  const paths: string[][] = [];

  function dfs(currentId: string, currentPath: string[]) {
    const newPath = [...currentPath, currentId];

    if (currentId === endTaskId) {
      paths.push(newPath);
      return;
    }

    const outgoing = graph.outgoingEdges.get(currentId) || [];
    outgoing.forEach((dep) => {
      if (!newPath.includes(dep.toTaskId)) {
        dfs(dep.toTaskId, newPath);
      }
    });
  }

  dfs(startTaskId, []);
  return paths;
}

export function getLongestPath(
  tasks: Task[],
  dependencies: Dependency[]
): string[] {
  const graph = buildDependencyGraph(tasks, dependencies);
  const sortedIds = topologicalSort(graph);
  const longestTo = new Map<string, number>();
  const prevNode = new Map<string, string | null>();

  tasks.forEach((task) => {
    longestTo.set(task.id, task.duration);
    prevNode.set(task.id, null);
  });

  sortedIds.forEach((taskId) => {
    const outgoing = graph.outgoingEdges.get(taskId) || [];
    outgoing.forEach((dep) => {
      const currentLength = longestTo.get(taskId)!;
      const nextTask = graph.nodes.get(dep.toTaskId)!;
      const newLength = currentLength + nextTask.duration;
      if (newLength > (longestTo.get(dep.toTaskId) || 0)) {
        longestTo.set(dep.toTaskId, newLength);
        prevNode.set(dep.toTaskId, taskId);
      }
    });
  });

  let endTaskId = '';
  let maxLength = 0;
  longestTo.forEach((length, taskId) => {
    if (length > maxLength) {
      maxLength = length;
      endTaskId = taskId;
    }
  });

  const path: string[] = [];
  let current: string | null = endTaskId;
  while (current) {
    path.unshift(current);
    current = prevNode.get(current) || null;
  }

  return path;
}

export function calculateResourceLoad(
  tasks: Task[],
  resourceId: string,
  date: string
): number {
  return tasks
    .filter((task) =>
      task.resourceIds.includes(resourceId) &&
      task.plannedStart <= date &&
      task.plannedEnd >= date
    )
    .length;
}

export function calculateAllResourceLoads(
  tasks: Task[],
  startDate: string,
  endDate: string
): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>();
  const resourceIds = [...new Set(tasks.flatMap((t) => t.resourceIds))];
  let current = startDate;
  while (current <= endDate) {
    resourceIds.forEach((resourceId) => {
      const load = tasks
        .filter((task) =>
          task.resourceIds.includes(resourceId) &&
          task.plannedStart <= current &&
          task.plannedEnd >= current
        )
        .length * 8;
      if (!result.has(resourceId)) {
        result.set(resourceId, new Map());
      }
      result.get(resourceId)!.set(current, load);
    });
    const date = new Date(current);
    date.setDate(date.getDate() + 1);
    current = date.toISOString().split('T')[0];
  }
  return result;
}

export interface ResourceConflict {
  resourceId: string;
  date: string;
  load: number;
  capacity: number;
}

export function findResourceConflicts(
  tasks: Task[],
  resources: { id: string; capacity: number }[],
  startDate: string,
  endDate: string
): ResourceConflict[] {
  const conflicts: ResourceConflict[] = [];
  const resourceMap = new Map(resources.map((r) => [r.id, r]));

  let current = startDate;
  while (current <= endDate) {
    resources.forEach((resource) => {
      const load = calculateResourceLoad(tasks, resource.id, current);
      if (load > resource.capacity) {
        conflicts.push({
          resourceId: resource.id,
          date: current,
          load,
          capacity: resource.capacity,
        });
      }
    });
    current = addDays(current, 1);
  }

  return conflicts;
}

export function fastTrackingOpportunities(
  tasks: Task[],
  dependencies: Dependency[],
  criticalPath: string[]
): Array<{ taskId1: string; taskId2: string; potentialDaysSaved: number }> {
  const opportunities: Array<{ taskId1: string; taskId2: string; potentialDaysSaved: number }> = [];
  const criticalSet = new Set(criticalPath);

  for (let i = 0; i < criticalPath.length - 1; i++) {
    for (let j = i + 1; j < criticalPath.length; j++) {
      const task1 = tasks.find((t) => t.id === criticalPath[i]);
      const task2 = tasks.find((t) => t.id === criticalPath[j]);

      if (task1 && task2) {
        const hasDependency = dependencies.some(
          (d) =>
            (d.fromTaskId === task1.id && d.toTaskId === task2.id) ||
            (d.fromTaskId === task2.id && d.toTaskId === task1.id)
        );

        if (!hasDependency) {
          const potentialSave = Math.min(task1.duration, task2.duration);
          opportunities.push({
            taskId1: task1.id,
            taskId2: task2.id,
            potentialDaysSaved: potentialSave,
          });
        }
      }
    }
  }

  return opportunities;
}

export interface BaselineComparison {
  taskId: string;
  plannedStart: string;
  baselineStart: string;
  plannedEnd: string;
  baselineEnd: string;
  startVariance: number;
  endVariance: number;
  durationVariance: number;
  status: 'ahead' | 'behind' | 'on-track';
}

export function compareWithBaseline(
  tasks: Task[]
): Map<string, BaselineComparison> {
  const comparisons = new Map<string, BaselineComparison>();

  tasks.forEach((task) => {
    if (task.baseline) {
      const startVariance = diffDays(task.baseline.start, task.plannedStart);
      const endVariance = diffDays(task.baseline.end, task.plannedEnd);
      const durationVariance = task.duration - task.baseline.duration;

      let status: 'ahead' | 'behind' | 'on-track' = 'on-track';
      if (endVariance < 0) status = 'ahead';
      else if (endVariance > 0) status = 'behind';

      comparisons.set(task.id, {
        taskId: task.id,
        plannedStart: task.plannedStart,
        baselineStart: task.baseline.start,
        plannedEnd: task.plannedEnd,
        baselineEnd: task.baseline.end,
        startVariance,
        endVariance,
        durationVariance,
        status,
      });
    }
  });

  return comparisons;
}
