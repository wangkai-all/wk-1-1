import { create } from 'zustand';
import { Task, createTask } from '../models/task';
import { Dependency, createDependency } from '../models/dependency';
import { Resource, createResource } from '../models/resource';
import { Project, ProjectData } from '../models/project';
import { TimelineScale, ViewType, ChangeSet } from '../types';
import { TimelineConfig, DEFAULT_TIMELINE_CONFIG, extendTimelineRange } from '../engine/timeline';
import { propagateTaskChanges, buildDependencyGraph, topologicalSort } from '../engine/dependency';
import { calculateCriticalPath, findResourceConflicts, ResourceConflict, compareWithBaseline, BaselineComparison } from '../engine/criticalPath';
import { CommandStack, Command, createPropertyCommand, createAddCommand, createDeleteCommand } from '../engine/commandStack';
import { saveTask, saveDependency, saveResource, batchSaveTasks, saveProject, saveChange } from '../storage/indexedDB';
import { hasSyncAdapter, trySync } from '../storage/syncAdapter';
import { deepClone } from '../utils/math';

interface ProjectState {
  project: Project | null;
  tasks: Task[];
  dependencies: Dependency[];
  resources: Resource[];

  selectedTaskId: string | null;
  selectedView: ViewType;
  timelineConfig: TimelineConfig;
  showBaseline: boolean;
  isLoading: boolean;
  error: string | null;

  commandStack: CommandStack;

  criticalPath: string[];
  resourceConflicts: ResourceConflict[];
  baselineComparisons: Map<string, BaselineComparison>;

  canUndo: boolean;
  canRedo: boolean;
  undoName: string | null;
  redoName: string | null;

  setProjectData: (data: ProjectData) => void;
  setProject: (project: Project) => void;

  addTask: (partial: Partial<Task>) => Task | null;
  updateTask: (id: string, updates: Partial<Task>, propagate?: boolean) => void;
  deleteTask: (id: string) => void;

  addDependency: (partial: Partial<Dependency>) => Dependency | null;
  updateDependency: (id: string, updates: Partial<Dependency>) => void;
  deleteDependency: (id: string) => void;

  addResource: (partial: Partial<Resource>) => Resource | null;
  updateResource: (id: string, updates: Partial<Resource>) => void;
  deleteResource: (id: string) => void;

  setSelectedTaskId: (id: string | null) => void;
  setSelectedView: (view: ViewType) => void;
  setTimelineScale: (scale: TimelineScale) => void;
  setTimelineRange: (start: string, end: string) => void;
  toggleBaseline: () => void;

  setBaseline: () => void;
  clearBaseline: () => void;

  undo: () => void;
  redo: () => void;

  refreshCalculations: () => void;

  reset: () => void;

  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

const commandStack = new CommandStack();

export const useProjectStore = create<ProjectState>((set, get) => {
  const updateCommandStackState = () => {
    set({
      canUndo: commandStack.canUndo(),
      canRedo: commandStack.canRedo(),
      undoName: commandStack.getUndoName(),
      redoName: commandStack.getRedoName(),
    });
  };

  commandStack.setOnChange(updateCommandStackState);

  const refreshCalculations = () => {
    const { tasks, dependencies, resources, timelineConfig } = get();

    const criticalPathResult = calculateCriticalPath(tasks, dependencies);
    const conflicts = findResourceConflicts(
      tasks,
      resources,
      timelineConfig.startDate,
      timelineConfig.endDate
    );
    const baselineComparisons = compareWithBaseline(tasks);

    const extendedConfig = extendTimelineRange(tasks, timelineConfig);

    set({
      criticalPath: criticalPathResult.criticalTasks,
      resourceConflicts: conflicts,
      baselineComparisons,
      timelineConfig: extendedConfig,
    });
  };

  const trackChange = (type: ChangeSet['type'], entity: ChangeSet['entity'], data: unknown) => {
    const change: ChangeSet = {
      id: `change_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      type,
      entity,
      data,
      timestamp: Date.now(),
    };
    saveChange(change);

    if (hasSyncAdapter()) {
      trySync([change]).catch(() => {});
    }
  };

  const executeCommand = (command: Command) => {
    commandStack.execute(command);
    updateCommandStackState();
    refreshCalculations();
  };

  return {
    project: null,
    tasks: [],
    dependencies: [],
    resources: [],

    selectedTaskId: null,
    selectedView: 'gantt',
    timelineConfig: DEFAULT_TIMELINE_CONFIG,
    showBaseline: false,
    isLoading: false,
    error: null,

    commandStack,

    criticalPath: [],
    resourceConflicts: [],
    baselineComparisons: new Map(),

    canUndo: false,
    canRedo: false,
    undoName: null,
    redoName: null,

    setProjectData: (data: ProjectData) => {
      const extendedConfig = extendTimelineRange(data.tasks, DEFAULT_TIMELINE_CONFIG);
      set({
        project: data.project,
        tasks: data.tasks,
        dependencies: data.dependencies,
        resources: data.resources,
        timelineConfig: extendedConfig,
      });
      refreshCalculations();
    },

    setProject: (project: Project) => {
      set({ project });
      saveProject(project);
      trackChange('update', 'task', project);
    },

    addTask: (partial: Partial<Task>) => {
      const { project, tasks } = get();
      if (!project) return null;

      const order = tasks.length > 0 ? Math.max(...tasks.map((t) => t.order)) + 1 : 0;
      const newTask = createTask({ ...partial, projectId: project.id, order });

      const { command, getItem } = createAddCommand<Task>({
        create: () => {
          set((state) => ({ tasks: [...state.tasks, newTask] }));
          saveTask(newTask);
          trackChange('create', 'task', newTask);
          return newTask;
        },
        destroy: () => {
          set((state) => ({ tasks: state.tasks.filter((t) => t.id !== newTask.id) }));
        },
        name: `Add task: ${newTask.name}`,
      });

      executeCommand(command);
      return getItem();
    },

    updateTask: (id: string, updates: Partial<Task>, propagate = true) => {
      const state = get();
      const task = state.tasks.find((t) => t.id === id);
      if (!task) return;

      const applyUpdates = (targetTask: Task, newUpdates: Partial<Task>) => {
        const updatedTask = { ...targetTask, ...newUpdates, updatedAt: Date.now() };
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === id ? updatedTask : t)),
        }));
        saveTask(updatedTask);
        trackChange('update', 'task', { id, updates: newUpdates });
      };

      const command = createPropertyCommand(
        task,
        'plannedStart' as keyof Task,
        updates.plannedStart || task.plannedStart,
        (target, prop, value) => {
          applyUpdates(target, { [prop]: value } as Partial<Task>);

          if (propagate && (prop === 'plannedStart' || prop === 'plannedEnd' || prop === 'duration')) {
            const currentState = get();
            const propagated = propagateTaskChanges(id, currentState.tasks, currentState.dependencies);

            commandStack.beginBatch();

            propagated.forEach((taskUpdates, taskId) => {
              const depTask = currentState.tasks.find((t) => t.id === taskId);
              if (depTask) {
                const depCommand = createPropertyCommand(
                  depTask,
                  'plannedStart' as keyof Task,
                  taskUpdates.plannedStart || depTask.plannedStart,
                  (t, p, v) => {
                    applyUpdates(t, { [p]: v } as Partial<Task>);
                  },
                  `Update ${depTask.name}`
                );
                commandStack.execute(depCommand);
              }
            });

            commandStack.endBatch(`Update ${target.name} and dependencies`);
            updateCommandStackState();
          }
        },
        `Update ${task.name}`
      );

      executeCommand(command);
    },

    deleteTask: (id: string) => {
      const { tasks, dependencies } = get();
      const task = tasks.find((t) => t.id === id);
      if (!task) return;

      const relatedDeps = dependencies.filter(
        (d) => d.fromTaskId === id || d.toTaskId === id
      );

      const command = createDeleteCommand<Task>({
        item: task,
        destroy: () => {
          set((s) => ({
            tasks: s.tasks.filter((t) => t.id !== id),
            dependencies: s.dependencies.filter(
              (d) => d.fromTaskId !== id && d.toTaskId !== id
            ),
            selectedTaskId: s.selectedTaskId === id ? null : s.selectedTaskId,
          }));
        },
        restore: (item) => {
          set((s) => ({
            tasks: [...s.tasks, item],
            dependencies: [...s.dependencies, ...relatedDeps],
          }));
        },
        name: `Delete task: ${task.name}`,
      });

      executeCommand(command);
    },

    addDependency: (partial: Partial<Dependency>) => {
      const { project, tasks } = get();
      if (!project) return null;

      const newDep = createDependency({ ...partial, projectId: project.id });

      try {
        const graph = buildDependencyGraph(tasks, [...get().dependencies, newDep]);
        topologicalSort(graph);
      } catch (e) {
        set({ error: 'Cannot create circular dependency' });
        return null;
      }

      const { command, getItem } = createAddCommand<Dependency>({
        create: () => {
          set((state) => ({ dependencies: [...state.dependencies, newDep] }));
          saveDependency(newDep);
          trackChange('create', 'dependency', newDep);
          return newDep;
        },
        destroy: () => {
          set((state) => ({
            dependencies: state.dependencies.filter((d) => d.id !== newDep.id),
          }));
        },
        name: 'Add dependency',
      });

      executeCommand(command);
      return getItem();
    },

    updateDependency: (id: string, updates: Partial<Dependency>) => {
      const state = get();
      const dep = state.dependencies.find((d) => d.id === id);
      if (!dep) return;

      const command = createPropertyCommand(
        dep,
        'type' as keyof Dependency,
        updates.type || dep.type,
        (target, prop, value) => {
          const updated = { ...target, [prop]: value, updatedAt: Date.now() };
          set((s) => ({
            dependencies: s.dependencies.map((d) => (d.id === id ? updated : d)),
          }));
          saveDependency(updated);
          trackChange('update', 'dependency', { id, updates: { [prop]: value } });
        },
        'Update dependency'
      );

      executeCommand(command);
    },

    deleteDependency: (id: string) => {
      const { dependencies } = get();
      const dep = dependencies.find((d) => d.id === id);
      if (!dep) return;

      const command = createDeleteCommand<Dependency>({
        item: dep,
        destroy: () => {
          set((s) => ({
            dependencies: s.dependencies.filter((d) => d.id !== id),
          }));
        },
        restore: (item) => {
          set((s) => ({ dependencies: [...s.dependencies, item] }));
        },
        name: 'Delete dependency',
      });

      executeCommand(command);
    },

    addResource: (partial: Partial<Resource>) => {
      const { project, resources } = get();
      if (!project) return null;

      const newResource = createResource({ ...partial, projectId: project.id }, resources.length);

      const { command, getItem } = createAddCommand<Resource>({
        create: () => {
          set((state) => ({ resources: [...state.resources, newResource] }));
          saveResource(newResource);
          trackChange('create', 'resource', newResource);
          return newResource;
        },
        destroy: () => {
          set((state) => ({
            resources: state.resources.filter((r) => r.id !== newResource.id),
            tasks: state.tasks.map((t) => ({
              ...t,
              resourceIds: t.resourceIds.filter((rid) => rid !== newResource.id),
            })),
          }));
        },
        name: `Add resource: ${newResource.name}`,
      });

      executeCommand(command);
      return getItem();
    },

    updateResource: (id: string, updates: Partial<Resource>) => {
      const state = get();
      const resource = state.resources.find((r) => r.id === id);
      if (!resource) return;

      const command = createPropertyCommand(
        resource,
        'name' as keyof Resource,
        updates.name || resource.name,
        (target, prop, value) => {
          const updated = { ...target, [prop]: value, updatedAt: Date.now() };
          set((s) => ({
            resources: s.resources.map((r) => (r.id === id ? updated : r)),
          }));
          saveResource(updated);
          trackChange('update', 'resource', { id, updates: { [prop]: value } });
        },
        `Update ${resource.name}`
      );

      executeCommand(command);
    },

    deleteResource: (id: string) => {
      const { resources } = get();
      const resource = resources.find((r) => r.id === id);
      if (!resource) return;

      const command = createDeleteCommand<Resource>({
        item: resource,
        destroy: () => {
          set((s) => ({
            resources: s.resources.filter((r) => r.id !== id),
            tasks: s.tasks.map((t) => ({
              ...t,
              resourceIds: t.resourceIds.filter((rid) => rid !== id),
            })),
          }));
        },
        restore: (item) => {
          set((s) => ({ resources: [...s.resources, item] }));
        },
        name: `Delete resource: ${resource.name}`,
      });

      executeCommand(command);
    },

    setSelectedTaskId: (id) => set({ selectedTaskId: id }),
    setSelectedView: (view) => set({ selectedView: view }),

    setTimelineScale: (scale) => {
      set((s) => ({
        timelineConfig: { ...s.timelineConfig, scale },
      }));
    },

    setTimelineRange: (start, end) => {
      set((s) => ({
        timelineConfig: { ...s.timelineConfig, startDate: start, endDate: end },
      }));
    },

    toggleBaseline: () => {
      set((s) => ({ showBaseline: !s.showBaseline }));
    },

    setBaseline: () => {
      const { tasks } = get();
      const updatedTasks = tasks.map((t) => ({
        ...t,
        baseline: {
          start: t.plannedStart,
          end: t.plannedEnd,
          duration: t.duration,
        },
      }));

      set({ tasks: updatedTasks });
      batchSaveTasks(updatedTasks);

      set((s) => ({
        project: s.project ? { ...s.project, baselineSetAt: Date.now() } : null,
      }));

      refreshCalculations();
    },

    clearBaseline: () => {
      const { tasks } = get();
      const updatedTasks = tasks.map((t) => ({
        ...t,
        baseline: null,
      }));

      set({ tasks: updatedTasks });
      batchSaveTasks(updatedTasks);

      set((s) => ({
        project: s.project ? { ...s.project, baselineSetAt: null } : null,
      }));

      refreshCalculations();
    },

    undo: () => {
      commandStack.undo();
      updateCommandStackState();
      refreshCalculations();
    },

    redo: () => {
      commandStack.redo();
      updateCommandStackState();
      refreshCalculations();
    },

    refreshCalculations,

    reset: () => {
      commandStack.clear();
      set({
        project: null,
        tasks: [],
        dependencies: [],
        resources: [],
        selectedTaskId: null,
        selectedView: 'gantt',
        timelineConfig: DEFAULT_TIMELINE_CONFIG,
        showBaseline: false,
        criticalPath: [],
        resourceConflicts: [],
        baselineComparisons: new Map(),
        canUndo: false,
        canRedo: false,
        undoName: null,
        redoName: null,
        isLoading: false,
        error: null,
      });
    },

    setIsLoading: (loading) => set({ isLoading: loading }),
    setError: (error) => set({ error }),
    clearError: () => set({ error: null }),
  };
});

export default useProjectStore;
