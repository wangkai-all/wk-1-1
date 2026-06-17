# 依赖联动算法与视图扩展点说明

## 一、依赖联动算法详解

### 1.1 核心算法流程

依赖联动算法基于**关键路径法 (CPM, Critical Path Method)** 实现，支持四种依赖类型（FS/SS/FF/SF）。

```
任务变动触发
    ↓
构建依赖图 (DAG)
    ↓
拓扑排序 (检测环)
    ↓
前向传播 (计算最早开始/完成时间)
    ↓
反向传播 (计算最晚开始/完成时间)
    ↓
计算浮动时间
    ↓
识别关键路径
    ↓
生成更新任务集
```

### 1.2 依赖图构建

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L22-L48)

```typescript
interface DependencyGraph {
  nodes: Map<string, Task>;           // 所有任务节点
  incomingEdges: Map<string, Dependency[]>;  // 入边（指向该任务的依赖）
  outgoingEdges: Map<string, Dependency[]>;  // 出边（该任务指向的依赖）
}
```

每个任务维护两个边列表：
- `incomingEdges`: 哪些任务是它的前置任务
- `outgoingEdges`: 哪些任务是它的后续任务

### 1.3 拓扑排序与环检测

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L50-L85)

使用 **Kahn 算法** 进行拓扑排序：
1. 计算所有节点的入度（incomingEdges 数量）
2. 入度为 0 的节点入队列
3. 依次出队，将其邻接节点入度 -1
4. 入度为 0 时继续入队
5. 如果最终出队节点数 ≠ 总节点数，说明存在环

```typescript
if (result.length !== graph.nodes.size) {
  throw new Error('Cycle detected in dependency graph');
}
```

### 1.4 前向传播（最早时间计算）

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L87-L134)

按拓扑顺序遍历，计算每个任务的最早开始时间 (ES) 和最早完成时间 (EF)：

| 依赖类型 | 约束公式 | 说明 |
|---------|---------|------|
| **FS** (完成到开始) | `ES = max(EF_前置 + lag + 1)` | 前置完成后才能开始 |
| **SS** (开始到开始) | `ES = max(ES_前置 + lag)` | 前置开始后才能开始 |
| **FF** (完成到完成) | `ES = max(EF_前置 + lag) - duration + 1` | 前置完成后才能完成 |
| **SF** (开始到完成) | `ES = max(ES_前置 + lag) - duration + 1` | 前置开始后才能完成 |

```typescript
// 以 FS 为例
case 'FS':
  constraintDates.push(addDays(fromEarly.earlyFinish, dep.lag));
  break;

// 最终取所有约束的最大值
if (constraintDates.length > 0) {
  earlyStart = constraintDates.reduce(maxDate);
}
```

**关键公式**: `EF = ES + duration - 1`

### 1.5 反向传播（最晚时间计算）

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L136-L192)

按拓扑逆序遍历，计算每个任务的最晚开始时间 (LS) 和最晚完成时间 (LF)：

| 依赖类型 | 约束公式 | 说明 |
|---------|---------|------|
| **FS** | `LF = min(LS_后续 - lag - 1)` | 必须在后续开始前完成 |
| **SS** | `LF = min(LS_后续 - lag) + duration - 1` | 必须在后续开始前开始 |
| **FF** | `LF = min(LF_后续 - lag - 1)` | 必须在后续完成前完成 |
| **SF** | `LF = min(LF_后续 - lag - 1)` | 必须在后续完成前开始 |

项目结束时间取所有任务 EF 的最大值。

**关键公式**: `LS = LF - duration + 1`

### 1.6 浮动时间计算

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L194-L249)

```typescript
// 总浮动时间：不影响项目工期的可延迟时间
totalFloat = diffDays(earlyStart, lateStart)

// 自由浮动时间：不影响后续任务的可延迟时间
freeFloat = min(ES_后续) - EF - 1

// 关键路径判定
isCritical = totalFloat <= 0
```

### 1.7 变动传播

**代码位置**: [dependency.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/dependency.ts#L251-L276)

当一个任务的时间变动时：
1. 重新计算所有任务的 ES/EF/LS/LF
2. 对比每个任务的当前 `plannedStart` 与新的 `earlyStart`
3. 如果不一致，生成更新记录
4. 所有更新通过命令栈批量执行，支持撤销

```typescript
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
```

### 1.8 关键路径识别

**代码位置**: [criticalPath.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/engine/criticalPath.ts#L22-L65)

关键路径是总浮动时间为 0 的任务构成的路径，是项目的最短完成时间。

```typescript
const criticalTasks = schedules
  .filter((s) => s.isCritical)
  .map((s) => s.taskId);

const criticalDuration = tasks
  .filter((t) => criticalTasks.includes(t.id))
  .reduce((sum, t) => sum + t.duration, 0);
```

---

## 二、视图扩展点设计

### 2.1 视图系统架构

项目采用**插件化视图架构**，新视图只需实现统一接口即可无缝接入。

```
┌─────────────────────────────────────────────────┐
│                  View Interface                  │
│  ┌───────────────────────────────────────────┐  │
│  │  id: string                               │  │
│  │  label: string                            │  │
│  │  render(): React.ReactNode                │  │
│  │  getToolbarItems(): ToolbarItem[]         │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
                         ▲
                         │
           ┌─────────────┴─────────────┐
           │                           │
┌──────────────────┐       ┌──────────────────┐
│   GanttChart     │       │   ResourceView   │
│  (甘特图视图)    │       │  (资源视图)      │
└──────────────────┘       └──────────────────┘
```

### 2.2 视图接口定义

**代码位置**: [types/index.ts](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/types/index.ts#L42-L47)

```typescript
export interface View {
  id: string;                    // 唯一标识
  label: string;                 // 显示名称
  render: () => React.ReactNode; // 渲染函数
  getToolbarItems: () => ToolbarItem[]; // 工具栏扩展项
}
```

### 2.3 新增视图步骤

#### 步骤 1: 新增视图类型

在 `src/types/index.ts` 的 `ViewType` 中添加新类型：

```typescript
export type ViewType = 'gantt' | 'resource' | 'calendar'; // 新增 calendar
```

#### 步骤 2: 创建视图组件

在 `src/components/<viewName>/` 目录下创建视图组件：

```typescript
// src/components/calendar/CalendarView.tsx
import React from 'react';
import { useProjectStore } from '../../store/useProjectStore';

export const CalendarView: React.FC = () => {
  const { tasks, resources, selectedTaskId, setSelectedTaskId } = useProjectStore();
  
  // 复用引擎层计算能力
  // const schedules = calculateSchedules(tasks, dependencies);
  // const loads = calculateResourceLoad(tasks, resources, ...);
  
  return (
    <div className="h-full bg-slate-900">
      {/* 日历视图实现 */}
    </div>
  );
};

export default CalendarView;
```

#### 步骤 3: 实现 View 接口

在 `src/views/` 目录下创建视图定义：

```typescript
// src/views/calendarView.ts
import { Calendar } from 'lucide-react';
import { View, ToolbarItem } from '../types';
import { CalendarView } from '../components/calendar/CalendarView';
import useProjectStore from '../store/useProjectStore';

export const calendarView: View = {
  id: 'calendar',
  label: '日历视图',
  
  render: () => <CalendarView />,
  
  getToolbarItems: (): ToolbarItem[] => {
    const { tasks } = useProjectStore.getState();
    
    return [
      {
        id: 'toggle-weekends',
        label: '显示周末',
        icon: Calendar,
        onClick: () => { /* 视图特有逻辑 */ },
      },
      // 更多工具栏项...
    ];
  },
};
```

#### 步骤 4: 注册视图

在 `src/views/index.ts` 中注册新视图：

```typescript
import { ganttView } from './ganttView';
import { resourceView } from './resourceView';
import { calendarView } from './calendarView'; // 新增

export const VIEWS = {
  gantt: ganttView,
  resource: resourceView,
  calendar: calendarView, // 新增
};

export type ViewKey = keyof typeof VIEWS;
```

#### 步骤 5: 更新主页面

在 `src/pages/Home.tsx` 中接入新视图：

```typescript
const currentView = VIEWS[selectedView];

return (
  <div className="h-screen flex flex-col bg-slate-900">
    <Toolbar 
      selectedView={selectedView}
      onViewChange={setSelectedView}
      extraItems={currentView.getToolbarItems()} // 自动获取视图工具栏
    />
    <main className="flex-1 overflow-hidden">
      {currentView.render()} {/* 自动渲染当前视图 */}
    </main>
  </div>
);
```

### 2.4 可复用的引擎能力

新视图可以直接复用以下引擎层能力，无需重复实现：

| 引擎模块 | 可用能力 | 用途 |
|---------|---------|------|
| **timeline.ts** | `dateToX`, `xToDate`, `getTimelineTicks` | 时间坐标换算、刻度生成 |
| **dependency.ts** | `calculateSchedules`, `propagateTaskChanges` | 排程计算、依赖分析 |
| **criticalPath.ts** | `calculateCriticalPath`, `calculateResourceLoad`, `findResourceConflicts` | 关键路径、资源负载、冲突检测 |
| **commandStack.ts** | `CommandStack`, `create*Command` | 撤销重做、操作记录 |
| **date.ts** | `addDays`, `diffDays`, `getDatesBetween` | 日期运算 |

### 2.5 状态共享机制

所有视图通过 `useProjectStore` 共享同一状态，确保数据一致性：

```typescript
// 任何视图都可以访问和修改同一数据源
const { 
  tasks, dependencies, resources,    // 读数据
  addTask, updateTask, deleteTask,   // 写操作（自动触发依赖传播）
  criticalPath, resourceConflicts,   // 计算结果
  timelineConfig, selectedTaskId     // UI 状态
} = useProjectStore();
```

### 2.6 资源视图实现示例

**代码位置**: 
- [ResourceView.tsx](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/components/resource/ResourceView.tsx)
- [ResourceHeatmap.tsx](file:///c:/Users/Administrator/Desktop/0601wangkai/wk-1-1/src/components/resource/ResourceHeatmap.tsx)

资源视图完全复用了甘特图的：
- 时间轴组件 `TimelineHeader`
- 时间坐标换算 `dateToX`, `getScaleUnitWidth`
- 资源负载计算 `calculateResourceLoad`
- 冲突检测 `findResourceConflicts`
- 状态管理 `useProjectStore`

---

## 三、模块依赖关系图

```
┌─────────────────────────────────────────────────────────────────┐
│                        表现层 (UI)                               │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐                │
│  │ GanttChart │  │ ResourceV. │  │ TaskEditor │  <-- 可扩展     │
│  └──────┬─────┘  └──────┬─────┘  └──────┬─────┘                │
└─────────┼────────────────┼────────────────┼──────────────────────┘
          │                │                │
┌─────────▼────────────────▼────────────────▼──────────────────────┐
│                      状态管理层 (Zustand)                         │
│  ┌───────────────────────────────────────────────────────────┐   │
│  │                    useProjectStore                        │   │
│  └──────┬──────────────────┬──────────────────┬──────────────┘   │
└─────────┼──────────────────┼──────────────────┼──────────────────┘
          │                  │                  │
┌─────────▼──────────┐ ┌────▼─────────┐ ┌──────▼───────────┐       │
│  命令栈模块        │ │  导入导出    │ │  存储层          │       │
│  commandStack.ts   │ │  io/*.ts     │ │  indexedDB.ts    │       │
└─────────┬──────────┘ └──────────────┘ └──────────────────┘       │
          │                                                         │
┌─────────▼──────────────────────────────────────────────────────┐  │
│                      核心引擎层 (纯函数)                        │  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐     │  │
│  │  timeline.ts │  │ dependency.ts│  │ criticalPath.ts  │     │  │
│  │  时间轴换算   │  │  依赖计算    │  │  关键路径/资源   │     │  │
│  └──────┬───────┘  └──────┬───────┘  └─────────┬────────┘     │  │
└─────────┼──────────────────┼────────────────────┼────────────────┘
          │                  │                    │
┌─────────▼──────────────────▼────────────────────▼────────────────┐
│                       数据模型层 (纯类型)                         │
│  ┌──────────┐  ┌──────────────┐  ┌────────────┐  ┌──────────┐   │
│  │ task.ts  │  │ dependency.ts│  │ resource.ts│  │ project.ts│   │
│  └──────────┘  └──────────────┘  └────────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────────┘
          │
┌─────────▼────────────────────────────────────────────────────────┐
│                       工具函数层                                  │
│  ┌──────────────┐  ┌──────────────┐                              │
│  │   date.ts    │  │   math.ts    │                              │
│  └──────────────┘  └──────────────┘                              │
└─────────────────────────────────────────────────────────────────┘
```

---

## 四、关键设计原则

### 4.1 单一职责

- **模型层**: 只定义数据结构和验证，无业务逻辑
- **引擎层**: 纯函数计算，无副作用，便于测试和复用
- **状态层**: 状态管理 + 副作用协调，不做复杂计算
- **表现层**: 只负责渲染和交互，业务逻辑委托给下层

### 4.2 依赖倒置

上层依赖下层的抽象接口，不依赖具体实现：
```
UI → Store → Engine → Model
 （依赖）    （依赖）   （依赖）
```

### 4.3 可扩展性

通过以下设计保证扩展性：
1. 引擎层纯函数化，易于组合和复用
2. 视图层插件化，新增视图无需修改现有代码
3. 存储层 Adapter 模式，支持切换存储后端
4. 同步接口预留，支持未来接入后端
