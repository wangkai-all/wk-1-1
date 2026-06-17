import { Dependency, DependencyType } from '../types';
import { Task } from '../models/task';
import { addDays, maxDate, minDate, diffDays } from '../utils/date';

export interface TaskSchedule {
  taskId: string;
  earlyStart: string;
  earlyFinish: string;
  lateStart: string;
  lateFinish: string;
  totalFloat: number;
  freeFloat: number;
  isCritical: boolean;
}

export interface DependencyGraph {
  nodes: Map<string, Task>;
  incomingEdges: Map<string, Dependency[]>;
  outgoingEdges: Map<string, Dependency[]>;
}

export function buildDependencyGraph(
  tasks: Task[],
  dependencies: Dependency[]
): DependencyGraph {
  const nodes = new Map<string, Task>();
  const incomingEdges = new Map<string, Dependency[]>();
  const outgoingEdges = new Map<string, Dependency[]>();

  tasks.forEach((task) => {
    nodes.set(task.id, task);
    incomingEdges.set(task.id, []);
    outgoingEdges.set(task.id, []);
  });

  dependencies.forEach((dep) => {
    if (nodes.has(dep.fromTaskId) && nodes.has(dep.toTaskId)) {
      const outgoing = outgoingEdges.get(dep.fromTaskId) || [];
      const incoming = incomingEdges.get(dep.toTaskId) || [];
      outgoing.push(dep);
      incoming.push(dep);
      outgoingEdges.set(dep.fromTaskId, outgoing);
      incomingEdges.set(dep.toTaskId, incoming);
    }
  });

  return { nodes, incomingEdges, outgoingEdges };
}

export function topologicalSort(
  graph: DependencyGraph
): string[] {
  const inDegree = new Map<string, number>();
  const queue: string[] = [];
  const result: string[] = [];

  graph.nodes.forEach((_, taskId) => {
    const incoming = graph.incomingEdges.get(taskId) || [];
    inDegree.set(taskId, incoming.length);
    if (incoming.length === 0) {
      queue.push(taskId);
    }
  });

  while (queue.length > 0) {
    const current = queue.shift()!;
    result.push(current);

    const outgoing = graph.outgoingEdges.get(current) || [];
    outgoing.forEach((dep) => {
      const toId = dep.toTaskId;
      const degree = (inDegree.get(toId) || 0) - 1;
      inDegree.set(toId, degree);
      if (degree === 0) {
        queue.push(toId);
      }
    });
  }

  if (result.length !== graph.nodes.size) {
    throw new Error('Cycle detected in dependency graph');
  }

  return result;
}

export function calculateEarlyDates(
  graph: DependencyGraph,
  sortedTaskIds: string[]
): Map<string, { earlyStart: string; earlyFinish: string }> {
  const earlyDates = new Map<string, { earlyStart: string; earlyFinish: string }>();

  sortedTaskIds.forEach((taskId) => {
    const task = graph.nodes.get(taskId)!;
    const incoming = graph.incomingEdges.get(taskId) || [];

    let earlyStart = task.plannedStart;

    if (incoming.length > 0) {
      const constraintDates: string[] = [];

      incoming.forEach((dep) => {
        const fromTask = graph.nodes.get(dep.fromTaskId)!;
        const fromEarly = earlyDates.get(dep.fromTaskId)!;

        switch (dep.type) {
          case 'FS':
            constraintDates.push(addDays(fromEarly.earlyFinish, dep.lag));
            break;
          case 'SS':
            constraintDates.push(addDays(fromEarly.earlyStart, dep.lag));
            break;
          case 'FF':
            const ffConstraint = addDays(fromEarly.earlyFinish, dep.lag);
            constraintDates.push(addDays(ffConstraint, -task.duration));
            break;
          case 'SF':
            const sfConstraint = addDays(fromEarly.earlyStart, dep.lag);
            constraintDates.push(addDays(sfConstraint, -task.duration));
            break;
        }
      });

      if (constraintDates.length > 0) {
        earlyStart = constraintDates.reduce(maxDate);
      }
    }

    const earlyFinish = addDays(earlyStart, task.duration - 1);
    earlyDates.set(taskId, { earlyStart, earlyFinish });
  });

  return earlyDates;
}

export function calculateLateDates(
  graph: DependencyGraph,
  sortedTaskIds: string[],
  earlyDates: Map<string, { earlyStart: string; earlyFinish: string }>
): Map<string, { lateStart: string; lateFinish: string }> {
  const lateDates = new Map<string, { lateStart: string; lateFinish: string }>();
  const reversedIds = [...sortedTaskIds].reverse();

  let projectEnd = '';
  earlyDates.forEach((dates) => {
    if (!projectEnd || dates.earlyFinish > projectEnd) {
      projectEnd = dates.earlyFinish;
    }
  });

  reversedIds.forEach((taskId) => {
    const task = graph.nodes.get(taskId)!;
    const outgoing = graph.outgoingEdges.get(taskId) || [];

    let lateFinish = projectEnd;

    if (outgoing.length > 0) {
      const constraintDates: string[] = [];

      outgoing.forEach((dep) => {
        const toTask = graph.nodes.get(dep.toTaskId)!;
        const toLate = lateDates.get(dep.toTaskId)!;

        switch (dep.type) {
          case 'FS':
            constraintDates.push(addDays(toLate.lateStart, -dep.lag - 1));
            break;
          case 'SS':
            const ssConstraint = addDays(toLate.lateStart, -dep.lag);
            constraintDates.push(addDays(ssConstraint, task.duration - 1));
            break;
          case 'FF':
            constraintDates.push(addDays(toLate.lateFinish, -dep.lag - 1));
            break;
          case 'SF':
            const sfConstraint = addDays(toLate.lateFinish, -dep.lag - 1);
            constraintDates.push(addDays(sfConstraint, -toTask.duration + 1));
            break;
        }
      });

      if (constraintDates.length > 0) {
        lateFinish = constraintDates.reduce(minDate);
      }
    }

    const lateStart = addDays(lateFinish, -task.duration + 1);
    lateDates.set(taskId, { lateStart, lateFinish });
  });

  return lateDates;
}

export function calculateSchedules(
  tasks: Task[],
  dependencies: Dependency[]
): Map<string, TaskSchedule> {
  const graph = buildDependencyGraph(tasks, dependencies);
  const sortedIds = topologicalSort(graph);
  const earlyDates = calculateEarlyDates(graph, sortedIds);
  const lateDates = calculateLateDates(graph, sortedIds, earlyDates);

  const schedules = new Map<string, TaskSchedule>();

  sortedIds.forEach((taskId) => {
    const task = graph.nodes.get(taskId)!;
    const early = earlyDates.get(taskId)!;
    const late = lateDates.get(taskId)!;

    const totalFloat = diffDays(early.earlyStart, late.lateStart);
    const isCritical = totalFloat <= 0;

    let freeFloat = 0;
    const outgoing = graph.outgoingEdges.get(taskId) || [];
    if (outgoing.length > 0) {
      const minSuccessorStart: string[] = [];
      outgoing.forEach((dep) => {
        const depEarly = earlyDates.get(dep.toTaskId)!;
        switch (dep.type) {
          case 'FS':
            minSuccessorStart.push(addDays(early.earlyFinish, dep.lag + 1));
            break;
          case 'SS':
            minSuccessorStart.push(addDays(early.earlyStart, dep.lag));
            break;
          default:
            minSuccessorStart.push(depEarly.earlyStart);
        }
      });
      if (minSuccessorStart.length > 0) {
        const minStart = minSuccessorStart.reduce(minDate);
        freeFloat = diffDays(early.earlyFinish, minStart) - 1;
      }
    }

    schedules.set(taskId, {
      taskId,
      earlyStart: early.earlyStart,
      earlyFinish: early.earlyFinish,
      lateStart: late.lateStart,
      lateFinish: late.lateFinish,
      totalFloat,
      freeFloat,
      isCritical,
    });
  });

  return schedules;
}

export function propagateTaskChanges(
  changedTaskId: string,
  tasks: Task[],
  dependencies: Dependency[]
): Map<string, Partial<Task>> {
  const updates = new Map<string, Partial<Task>>();
  const graph = buildDependencyGraph(tasks, dependencies);
  const sortedIds = topologicalSort(graph);
  const schedules = calculateSchedules(tasks, dependencies);

  sortedIds.forEach((taskId) => {
    const schedule = schedules.get(taskId);
    if (schedule && taskId !== changedTaskId) {
      const task = graph.nodes.get(taskId)!;
      if (schedule.earlyStart !== task.plannedStart) {
        updates.set(taskId, {
          plannedStart: schedule.earlyStart,
          plannedEnd: schedule.earlyFinish,
          duration: diffDays(schedule.earlyStart, schedule.earlyFinish),
        });
      }
    }
  });

  return updates;
}

export function detectDependencyConflicts(
  tasks: Task[],
  dependencies: Dependency[]
): string[] {
  const conflicts: string[] = [];

  try {
    const graph = buildDependencyGraph(tasks, dependencies);
    topologicalSort(graph);
  } catch (e) {
    conflicts.push('Cycle detected in dependencies');
  }

  dependencies.forEach((dep) => {
    const fromTask = tasks.find((t) => t.id === dep.fromTaskId);
    const toTask = tasks.find((t) => t.id === dep.toTaskId);

    if (fromTask && toTask) {
      switch (dep.type) {
        case 'FS':
          if (toTask.plannedStart <= fromTask.plannedEnd) {
            conflicts.push(
              `Task "${toTask.name}" starts before task "${fromTask.name}" finishes (FS constraint violated)`
            );
          }
          break;
        case 'SS':
          if (toTask.plannedStart <= fromTask.plannedStart) {
            conflicts.push(
              `Task "${toTask.name}" starts before or same as task "${fromTask.name}" (SS constraint violated)`
            );
          }
          break;
      }
    }
  });

  return conflicts;
}

export function getDependencyConnectionPoints(
  fromTask: { plannedStart: string; plannedEnd: string; x: number; width: number; y: number; height: number },
  toTask: { plannedStart: string; plannedEnd: string; x: number; width: number; y: number; height: number },
  type: DependencyType
): { from: { x: number; y: number }; to: { x: number; y: number } } {
  const fromCenterY = fromTask.y + fromTask.height / 2;
  const toCenterY = toTask.y + toTask.height / 2;

  let fromX: number;
  let toX: number;

  switch (type) {
    case 'FS':
      fromX = fromTask.x + fromTask.width;
      toX = toTask.x;
      break;
    case 'SS':
      fromX = fromTask.x;
      toX = toTask.x;
      break;
    case 'FF':
      fromX = fromTask.x + fromTask.width;
      toX = toTask.x + toTask.width;
      break;
    case 'SF':
      fromX = fromTask.x;
      toX = toTask.x + toTask.width;
      break;
  }

  return {
    from: { x: fromX, y: fromCenterY },
    to: { x: toX, y: toCenterY },
  };
}
