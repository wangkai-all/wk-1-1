import { openDB, IDBPDatabase, DBSchema } from 'idb';
import { Project, ProjectData, createProject } from '../models/project';
import { Task } from '../models/task';
import { Dependency } from '../models/dependency';
import { Resource } from '../models/resource';
import { ChangeSet } from '../types';

interface GanttDBSchema extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updatedAt': number };
  };
  tasks: {
    key: string;
    value: Task;
    indexes: { 'by-projectId': string; 'by-parentId': string };
  };
  dependencies: {
    key: string;
    value: Dependency;
    indexes: { 'by-projectId': string; 'by-fromTaskId': string; 'by-toTaskId': string };
  };
  resources: {
    key: string;
    value: Resource;
    indexes: { 'by-projectId': string };
  };
  changes: {
    key: string;
    value: ChangeSet;
    indexes: { 'by-timestamp': number };
  };
}

const DB_NAME = 'gantt-editor-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<GanttDBSchema>> | null = null;

export function initDB(): Promise<IDBPDatabase<GanttDBSchema>> {
  if (dbPromise) return dbPromise;

  dbPromise = openDB<GanttDBSchema>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const projectsStore = db.createObjectStore('projects', { keyPath: 'id' });
      projectsStore.createIndex('by-updatedAt', 'updatedAt');

      const tasksStore = db.createObjectStore('tasks', { keyPath: 'id' });
      tasksStore.createIndex('by-projectId', 'projectId');
      tasksStore.createIndex('by-parentId', 'parentId');

      const depsStore = db.createObjectStore('dependencies', { keyPath: 'id' });
      depsStore.createIndex('by-projectId', 'projectId');
      depsStore.createIndex('by-fromTaskId', 'fromTaskId');
      depsStore.createIndex('by-toTaskId', 'toTaskId');

      const resourcesStore = db.createObjectStore('resources', { keyPath: 'id' });
      resourcesStore.createIndex('by-projectId', 'projectId');

      const changesStore = db.createObjectStore('changes', { keyPath: 'id' });
      changesStore.createIndex('by-timestamp', 'timestamp');
    },
  });

  return dbPromise;
}

export async function getDB(): Promise<IDBPDatabase<GanttDBSchema>> {
  return initDB();
}

export async function closeDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export async function deleteDB(): Promise<void> {
  await closeDB();
  const { deleteDB: idbDeleteDB } = await import('idb');
  await idbDeleteDB(DB_NAME);
  dbPromise = null;
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDB();
  project.updatedAt = Date.now();
  await db.put('projects', project);
}

export async function getProject(projectId: string): Promise<Project | undefined> {
  const db = await getDB();
  return db.get('projects', projectId);
}

export async function getAllProjects(): Promise<Project[]> {
  const db = await getDB();
  return db.getAllFromIndex('projects', 'by-updatedAt');
}

export async function deleteProject(projectId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['projects', 'tasks', 'dependencies', 'resources', 'changes'], 'readwrite');

  await tx.objectStore('projects').delete(projectId);

  const tasks = await tx.objectStore('tasks').index('by-projectId').getAll(projectId);
  for (const task of tasks) {
    await tx.objectStore('tasks').delete(task.id);
  }

  const deps = await tx.objectStore('dependencies').index('by-projectId').getAll(projectId);
  for (const dep of deps) {
    await tx.objectStore('dependencies').delete(dep.id);
  }

  const resources = await tx.objectStore('resources').index('by-projectId').getAll(projectId);
  for (const resource of resources) {
    await tx.objectStore('resources').delete(resource.id);
  }

  await tx.done;
}

export async function saveTask(task: Task): Promise<void> {
  const db = await getDB();
  task.updatedAt = Date.now();
  await db.put('tasks', task);
}

export async function getTasks(projectId: string): Promise<Task[]> {
  const db = await getDB();
  return db.getAllFromIndex('tasks', 'by-projectId', projectId);
}

export async function deleteTask(taskId: string): Promise<void> {
  const db = await getDB();
  await db.delete('tasks', taskId);
}

export async function saveDependency(dependency: Dependency): Promise<void> {
  const db = await getDB();
  dependency.updatedAt = Date.now();
  await db.put('dependencies', dependency);
}

export async function getDependencies(projectId: string): Promise<Dependency[]> {
  const db = await getDB();
  return db.getAllFromIndex('dependencies', 'by-projectId', projectId);
}

export async function deleteDependency(dependencyId: string): Promise<void> {
  const db = await getDB();
  await db.delete('dependencies', dependencyId);
}

export async function saveResource(resource: Resource): Promise<void> {
  const db = await getDB();
  resource.updatedAt = Date.now();
  await db.put('resources', resource);
}

export async function getResources(projectId: string): Promise<Resource[]> {
  const db = await getDB();
  return db.getAllFromIndex('resources', 'by-projectId', projectId);
}

export async function deleteResource(resourceId: string): Promise<void> {
  const db = await getDB();
  await db.delete('resources', resourceId);
}

export async function loadProjectData(projectId: string): Promise<ProjectData | null> {
  const db = await getDB();
  const tx = db.transaction(['projects', 'tasks', 'dependencies', 'resources'], 'readonly');

  const [project, tasks, dependencies, resources] = await Promise.all([
    tx.objectStore('projects').get(projectId),
    tx.objectStore('tasks').index('by-projectId').getAll(projectId),
    tx.objectStore('dependencies').index('by-projectId').getAll(projectId),
    tx.objectStore('resources').index('by-projectId').getAll(projectId),
  ]);

  await tx.done;

  if (!project) return null;

  return { project, tasks, dependencies, resources };
}

export async function saveProjectData(data: ProjectData): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['projects', 'tasks', 'dependencies', 'resources'], 'readwrite');

  data.project.updatedAt = Date.now();
  await tx.objectStore('projects').put(data.project);

  for (const task of data.tasks) {
    task.updatedAt = Date.now();
    await tx.objectStore('tasks').put(task);
  }

  for (const dep of data.dependencies) {
    dep.updatedAt = Date.now();
    await tx.objectStore('dependencies').put(dep);
  }

  for (const resource of data.resources) {
    resource.updatedAt = Date.now();
    await tx.objectStore('resources').put(resource);
  }

  await tx.done;
}

export async function saveChange(change: ChangeSet): Promise<void> {
  const db = await getDB();
  await db.put('changes', change);
}

export async function getUnsyncedChanges(since?: number): Promise<ChangeSet[]> {
  const db = await getDB();
  const changes = await db.getAll('changes');
  if (since) {
    return changes.filter((c) => c.timestamp > since);
  }
  return changes;
}

export async function clearSyncedChanges(before: number): Promise<void> {
  const db = await getDB();
  const changes = await db.getAll('changes');
  const toDelete = changes.filter((c) => c.timestamp < before).map((c) => c.id);

  const tx = db.transaction('changes', 'readwrite');
  for (const id of toDelete) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function getOrCreateDefaultProject(): Promise<ProjectData> {
  const projects = await getAllProjects();

  if (projects.length > 0) {
    const latest = projects[projects.length - 1];
    const data = await loadProjectData(latest.id);
    if (data) return data;
  }

  const project = createProject({
    name: 'My Project',
    description: 'A new project',
  });

  await saveProjectData({
    project,
    tasks: [],
    dependencies: [],
    resources: [],
  });

  return loadProjectData(project.id) as Promise<ProjectData>;
}

export async function batchSaveTasks(tasks: Task[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('tasks', 'readwrite');
  for (const task of tasks) {
    task.updatedAt = Date.now();
    await tx.store.put(task);
  }
  await tx.done;
}

export async function batchSaveDependencies(dependencies: Dependency[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('dependencies', 'readwrite');
  for (const dep of dependencies) {
    dep.updatedAt = Date.now();
    await tx.store.put(dep);
  }
  await tx.done;
}

export async function batchSaveResources(resources: Resource[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('resources', 'readwrite');
  for (const resource of resources) {
    resource.updatedAt = Date.now();
    await tx.store.put(resource);
  }
  await tx.done;
}
