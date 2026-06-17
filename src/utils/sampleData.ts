import { createProject, ProjectData } from '../models/project';
import { createTask, Task } from '../models/task';
import { createDependency, Dependency } from '../models/dependency';
import { createResource, Resource, DEFAULT_RESOURCE_COLORS } from '../models/resource';

export function createSampleProject(): ProjectData {
  const now = Date.now();

  const project = createProject({
    name: '示例项目 - 网站重构',
    description: '公司官网全面升级改造项目，包含需求分析、设计、开发、测试和上线全流程',
    startDate: '2026-01-05',
    endDate: '2026-02-14',
    baselineSetAt: now,
  });

  const projectId = project.id;

  const resources: Resource[] = [
    createResource({
      id: 'resource_zhangsan',
      projectId,
      name: '张三',
      role: '项目经理',
      email: 'zhangsan@example.com',
      capacity: 1,
      color: DEFAULT_RESOURCE_COLORS[0],
      createdAt: now,
      updatedAt: now,
    }, 0),
    createResource({
      id: 'resource_lisi',
      projectId,
      name: '李四',
      role: '前端开发',
      email: 'lisi@example.com',
      capacity: 1,
      color: DEFAULT_RESOURCE_COLORS[1],
      createdAt: now,
      updatedAt: now,
    }, 1),
    createResource({
      id: 'resource_wangwu',
      projectId,
      name: '王五',
      role: '后端开发',
      email: 'wangwu@example.com',
      capacity: 1,
      color: DEFAULT_RESOURCE_COLORS[2],
      createdAt: now,
      updatedAt: now,
    }, 2),
    createResource({
      id: 'resource_zhaoliu',
      projectId,
      name: '赵六',
      role: '设计师',
      email: 'zhaoliu@example.com',
      capacity: 1,
      color: DEFAULT_RESOURCE_COLORS[3],
      createdAt: now,
      updatedAt: now,
    }, 3),
  ];

  const tasks: Task[] = [];
  let order = 0;

  tasks.push(createTask({
    id: 'task_group1',
    projectId,
    parentId: null,
    name: '项目启动',
    description: '项目启动阶段，包括需求调研和启动会议',
    progress: 0,
    plannedStart: '2026-01-05',
    plannedEnd: '2026-01-09',
    duration: 5,
    isMilestone: false,
    isGroup: true,
    collapsed: false,
    resourceIds: [],
    order: order++,
    baseline: {
      start: '2026-01-05',
      end: '2026-01-09',
      duration: 5,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_1',
    projectId,
    parentId: 'task_group1',
    name: '需求调研',
    description: '与业务方深入沟通，收集和整理需求文档',
    progress: 0,
    plannedStart: '2026-01-05',
    plannedEnd: '2026-01-07',
    duration: 3,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_lisi', 'resource_wangwu'],
    order: order++,
    baseline: {
      start: '2026-01-05',
      end: '2026-01-07',
      duration: 3,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_2',
    projectId,
    parentId: 'task_group1',
    name: '项目启动会',
    description: '项目正式启动，全员参与，明确目标和分工',
    progress: 0,
    plannedStart: '2026-01-08',
    plannedEnd: '2026-01-08',
    duration: 1,
    isMilestone: true,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_zhangsan', 'resource_lisi', 'resource_wangwu', 'resource_zhaoliu'],
    order: order++,
    baseline: {
      start: '2026-01-08',
      end: '2026-01-08',
      duration: 1,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_group2',
    projectId,
    parentId: null,
    name: '设计阶段',
    description: 'UI/UX 设计阶段',
    progress: 0,
    plannedStart: '2026-01-09',
    plannedEnd: '2026-01-16',
    duration: 8,
    isMilestone: false,
    isGroup: true,
    collapsed: false,
    resourceIds: [],
    order: order++,
    baseline: {
      start: '2026-01-09',
      end: '2026-01-16',
      duration: 8,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_3',
    projectId,
    parentId: 'task_group2',
    name: 'UI设计',
    description: '完成所有页面的UI设计稿',
    progress: 0,
    plannedStart: '2026-01-09',
    plannedEnd: '2026-01-15',
    duration: 5,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_zhaoliu'],
    order: order++,
    baseline: {
      start: '2026-01-09',
      end: '2026-01-15',
      duration: 5,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_4',
    projectId,
    parentId: 'task_group2',
    name: '设计评审',
    description: '设计稿评审会议，全员参与确认设计方案',
    progress: 0,
    plannedStart: '2026-01-16',
    plannedEnd: '2026-01-16',
    duration: 1,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_zhangsan', 'resource_lisi', 'resource_wangwu', 'resource_zhaoliu'],
    order: order++,
    baseline: {
      start: '2026-01-16',
      end: '2026-01-16',
      duration: 1,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_group3',
    projectId,
    parentId: null,
    name: '开发阶段',
    description: '前后端开发和接口联调',
    progress: 0,
    plannedStart: '2026-01-17',
    plannedEnd: '2026-02-06',
    duration: 21,
    isMilestone: false,
    isGroup: true,
    collapsed: false,
    resourceIds: [],
    order: order++,
    baseline: {
      start: '2026-01-17',
      end: '2026-02-06',
      duration: 21,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_5',
    projectId,
    parentId: 'task_group3',
    name: '前端开发',
    description: '基于设计稿完成前端页面开发',
    progress: 0,
    plannedStart: '2026-01-17',
    plannedEnd: '2026-01-30',
    duration: 10,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_lisi'],
    order: order++,
    baseline: {
      start: '2026-01-17',
      end: '2026-01-30',
      duration: 10,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_6',
    projectId,
    parentId: 'task_group3',
    name: '后端开发',
    description: '完成后端API接口开发和数据库设计',
    progress: 0,
    plannedStart: '2026-01-17',
    plannedEnd: '2026-01-30',
    duration: 10,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_wangwu'],
    order: order++,
    baseline: {
      start: '2026-01-17',
      end: '2026-01-30',
      duration: 10,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_extra_conflict',
    projectId,
    parentId: 'task_group3',
    name: '旧系统维护',
    description: '临时任务：维护旧系统，与前端开发时间重叠，制造资源冲突',
    progress: 0,
    plannedStart: '2026-01-20',
    plannedEnd: '2026-01-21',
    duration: 2,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_lisi'],
    order: order++,
    baseline: {
      start: '2026-01-20',
      end: '2026-01-21',
      duration: 2,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_7',
    projectId,
    parentId: 'task_group3',
    name: '接口联调',
    description: '前后端接口联调和集成测试',
    progress: 0,
    plannedStart: '2026-01-31',
    plannedEnd: '2026-02-04',
    duration: 5,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_lisi', 'resource_wangwu'],
    order: order++,
    baseline: {
      start: '2026-01-31',
      end: '2026-02-04',
      duration: 5,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_group4',
    projectId,
    parentId: null,
    name: '测试上线',
    description: '测试阶段和正式上线',
    progress: 0,
    plannedStart: '2026-02-05',
    plannedEnd: '2026-02-14',
    duration: 10,
    isMilestone: false,
    isGroup: true,
    collapsed: false,
    resourceIds: [],
    order: order++,
    baseline: {
      start: '2026-02-05',
      end: '2026-02-14',
      duration: 10,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_8',
    projectId,
    parentId: 'task_group4',
    name: '测试',
    description: '功能测试、性能测试和安全测试',
    progress: 0,
    plannedStart: '2026-02-05',
    plannedEnd: '2026-02-11',
    duration: 5,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_zhangsan'],
    order: order++,
    baseline: {
      start: '2026-02-05',
      end: '2026-02-11',
      duration: 5,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_9',
    projectId,
    parentId: 'task_group4',
    name: '上线发布',
    description: '正式上线发布，里程碑节点',
    progress: 0,
    plannedStart: '2026-02-12',
    plannedEnd: '2026-02-12',
    duration: 1,
    isMilestone: true,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_zhangsan', 'resource_lisi', 'resource_wangwu'],
    order: order++,
    baseline: {
      start: '2026-02-12',
      end: '2026-02-12',
      duration: 1,
    },
    createdAt: now,
    updatedAt: now,
  }));

  tasks.push(createTask({
    id: 'task_10_old_system',
    projectId,
    parentId: 'task_group4',
    name: '旧系统下线',
    description: 'SF依赖演示：新系统上线（task_9）开始后，旧系统才能完成下线',
    progress: 0,
    plannedStart: '2026-02-10',
    plannedEnd: '2026-02-14',
    duration: 5,
    isMilestone: false,
    isGroup: false,
    collapsed: false,
    resourceIds: ['resource_wangwu'],
    order: order++,
    baseline: {
      start: '2026-02-10',
      end: '2026-02-14',
      duration: 5,
    },
    createdAt: now,
    updatedAt: now,
  }));

  const dependencies: Dependency[] = [
    createDependency({
      id: 'dep_1',
      projectId,
      fromTaskId: 'task_1',
      toTaskId: 'task_2',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_2',
      projectId,
      fromTaskId: 'task_2',
      toTaskId: 'task_3',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_3',
      projectId,
      fromTaskId: 'task_3',
      toTaskId: 'task_4',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_4',
      projectId,
      fromTaskId: 'task_4',
      toTaskId: 'task_5',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_5',
      projectId,
      fromTaskId: 'task_5',
      toTaskId: 'task_6',
      type: 'SS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_6',
      projectId,
      fromTaskId: 'task_5',
      toTaskId: 'task_7',
      type: 'FF',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_7',
      projectId,
      fromTaskId: 'task_6',
      toTaskId: 'task_7',
      type: 'FF',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_8',
      projectId,
      fromTaskId: 'task_7',
      toTaskId: 'task_8',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_9',
      projectId,
      fromTaskId: 'task_8',
      toTaskId: 'task_9',
      type: 'FS',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
    createDependency({
      id: 'dep_10_sf',
      projectId,
      fromTaskId: 'task_9',
      toTaskId: 'task_10_old_system',
      type: 'SF',
      lag: 0,
      createdAt: now,
      updatedAt: now,
    }),
  ];

  return {
    project,
    tasks,
    dependencies,
    resources,
  };
}

export async function initializeSampleDataIfEmpty(): Promise<boolean> {
  const { getAllProjects, saveProjectData } = await import('../storage/indexedDB');
  const projects = await getAllProjects();

  if (projects.length === 0) {
    const sampleData = createSampleProject();
    await saveProjectData(sampleData);
    return true;
  }

  return false;
}

export default createSampleProject;
