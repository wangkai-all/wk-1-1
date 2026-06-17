## 1. 架构设计

本项目采用**模块化分层架构，严格遵循单一职责原则，各模块通过清晰的接口通信，禁止将业务逻辑塞入单一组件。

```mermaid
flowchart TB
    subgraph "表现层 (View Layer"
        V1["甘特图视图
        V2["资源视图
        V3["任务编辑面板
        V4["工具栏
    end

    subgraph "状态管理层 (State Layer)
        S1["Zustand Store
    end

    subgraph "核心引擎层 (Engine Layer)
        E1["依赖计算引擎
        E2["关键路径计算引擎
        E3["时间轴坐标换算
        E4["命令栈 (撤销重做)
    end

    subgraph "数据模型层 (Model Layer)
        M1["任务/依赖/资源类型
        M2["数据校验
    end

    subgraph "存储层 (Storage Layer)
        D1["IndexedDB 存储
        D2["导入导出
        D3["同步接口预留
    end

    V1 --> S1
    V2 --> S1
    V3 --> S1
    V4 --> S1
    S1 --> E1
    S1 --> E2
    S1 --> E3
    S1 --> E4
    E1 --> M1
    E2 --> M1
    E4 --> M1
    S1 --> D1
    S1 --> D2
    S1 --> D3
```

## 2. 技术描述

- **前端框架**：React@18 + TypeScript
- **构建工具**：Vite@5
- **状态管理**：Zustand
- **样式方案**：Tailwind CSS@3
- **图标库**：Lucide React
- **Canvas 渲染**：原生 Canvas API（不引入额外图表库
- **本地存储**：IndexedDB（idb 库封装
- **导出图片**：html2canvas（仅用于图片导出）

### 模块依赖关系：
```
┌─────────────────────────────────────────────┐
│  UI 组件层                │
└─────────────┬───────────────────┘
              │
┌─────────────▼───────────────────┐
│  Zustand Store                 │
└─────────────┬───────────────────┘
              │
┌─────────────▼───────────────────┐
│  引擎层                    │
│  ├─ engine/dependency.ts   │
│  ├─ engine/criticalPath.ts │
│  ├─ engine/timeline.ts │
│  └─ engine/commandStack.ts │
└─────────────┬───────────────────┘
              │
┌─────────────▼───────────────────┐
│  数据模型层                  │
│  └─ models/                 │
│     ├─ task.ts             │
│     ├─ dependency.ts       │
│     └─ resource.ts       │
└─────────────┬───────────────────┘
              │
┌─────────────▼───────────────────┐
│  存储层                      │
│  ├─ storage/indexedDB.ts   │
│  ├─ io/importExport.ts     │
│  └─ sync/syncAdapter.ts  │
└───────────────────────────────────┘
```

## 3. 目录结构

```
src/
├── models/                    # 数据模型层（纯类型定义，零依赖
│   ├── task.ts            # 任务数据模型
│   ├── dependency.ts      # 依赖数据模型
│   ├── resource.ts        # 资源数据模型
│   └── project.ts         # 项目数据模型
│
├── engine/                  # 核心引擎层（纯函数，无副作用
│   ├── timeline.ts         # 时间轴坐标换算
│   ├── dependency.ts       # 依赖联动计算
│   ├── criticalPath.ts     # 关键路径计算
│   └── commandStack.ts    # 命令栈（撤销重做）
│
├── storage/                 # 存储层
│   ├── indexedDB.ts        # IndexedDB 封装
│   └── syncAdapter.ts     # 同步接口预留
│
├── io/                      # 导入导出层
│   ├── json.ts             # JSON 导入导出
│   ├── csv.ts              # CSV 导入
│   └── image.ts           # 图片导出
│
├── store/                   # 状态管理层
│   └── useProjectStore.ts  # Zustand Store
│
├── components/             # 组件层（仅渲染与交互）
│   ├── gantt/           # 甘特图相关组件
│   │   ├── GanttChart.tsx
│   │   ├── TaskList.tsx
│   │   ├── TimelineCanvas.tsx
│   │   ├── TaskBar.tsx
│   │   └── DependencyLine.tsx
│   │   └── TimelineHeader.tsx
│   │
│   ├── resource/          # 资源视图相关组件
│   │   ├── ResourceView.tsx
│   │   └── ResourceHeatmap.tsx
│   │
│   ├── editor/            # 编辑器组件
│   │   ├── TaskEditor.tsx
│   │   └── DependencyEditor.tsx
│   │
│   └── common/          # 通用组件
│       ├── Toolbar.tsx
│       └── ViewSwitcher.tsx
│
├── hooks/                 # 自定义 Hooks
│   ├── useDragDrop.ts
│   └── useKeyboardShortcuts.ts
│
├── utils/                 # 工具函数
│   ├── date.ts
│   └── math.ts
│
└── types/                # 全局类型定义
    └── index.ts
```

## 4. 核心模块设计

### 4.1 数据模型

```mermaid
erDiagram
    PROJECT ||--o{ TASK : contains
    PROJECT ||--o{ DEPENDENCY : contains
    PROJECT ||--o{ RESOURCE : contains
    TASK ||--o{ TASK : parent
    TASK }o--|| RESOURCE : assigned
    DEPENDENCY }o--|| TASK : from
    DEPENDENCY }o--|| TASK : to

    PROJECT {
        string id PK
        string name
        datetime baseline
    }

    TASK {
        string id PK
        string projectId FK
        string parentId FK
        string name
        number progress
        date plannedStart
        date plannedEnd
        date actualStart
        date actualEnd
        number duration
        boolean isMilestone
        boolean isGroup
        boolean collapsed
        string[] resourceIds
    }

    DEPENDENCY {
        string id PK
        string fromTaskId FK
        string toTaskId FK
        string type
        number lag
    }

    RESOURCE {
        string id PK
        string name
        string role
        number capacity
    }
```

### 4.2 依赖联动算法

**依赖类型定义：
- **FS (Finish-to-Start)**：完成到开始（默认类型。后续任务必须在前序任务完成后才能开始
- **SS (Start-to-Start)**：开始到开始。后续任务必须在前序任务开始后才能开始
- **FF (Finish-to-Finish)**：完成到完成。后续任务必须在前序任务完成后才能完成
- **SF (Start-to-Finish)**：开始到完成。后续任务必须在前序任务开始后才能完成

**算法流程：
1. 构建有向无环图 (DAG)
2. 对图进行拓扑排序
3. 按拓扑顺序遍历，根据依赖类型计算每个任务的最早开始/完成时间
4. 逆拓扑排序计算最晚开始/完成时间
5. 计算总浮动时间 (Total Float = LS - ES
6. 总浮动时间为 0 的任务构成关键路径

### 4.3 扩展点设计

**新增视图扩展方式：
1. 在 `src/components/` 下创建新视图目录
2. 实现 `View` 接口：
   - `render(): React.ReactNode`
   - `getToolbarItems(): ToolbarItem[]`
3. 在 `ViewSwitcher` 中注册新视图
4. 在 `useProjectStore` 中添加视图状态

**新增依赖类型扩展**：
1. 在 `DependencyType` 枚举中添加新类型
2. 在 `dependency.ts` 中添加对应计算逻辑
3. 在 `DependencyLine.tsx` 中添加对应渲染样式

## 5. 状态管理设计

Zustand Store 采用扁平化结构：
```typescript
interface ProjectState {
  // 数据
  tasks: Task[]
  dependencies: Dependency[]
  resources: Resource[]
  
  // 视图状态
  selectedTaskId: string | null
  selectedView: 'gantt' | 'resource'
  timelineScale: 'day' | 'week' | 'month'
  showBaseline: boolean
  
  // 操作
  addTask: (task: Task) => void
  updateTask: (id: string, updates: Partial<Task>) => void
  deleteTask: (id: string) => void
  
  // 命令栈
  undo: () => void
  redo: () => void
  
  // 计算属性
  criticalPath: string[]
  resourceConflicts: ResourceConflict[]
}
```

## 6. 命令栈设计

采用命令模式实现撤销重做：
```typescript
interface Command {
  execute(): void
  undo(): void
  redo(): void
}

class CommandStack {
  private stack: Command[]
  private currentIndex: number
  
  execute(command: Command): void
  undo(): void
  redo(): void
}
```

## 7. 同步接口预留

```typescript
interface SyncAdapter {
  // 拉取数据
  pull(): Promise<ProjectData>
  
  // 推送变更
  push(changes: ChangeSet): Promise<void>
  
  // 订阅变更
  subscribe(callback: (changes: ChangeSet) => void): () => void
}
```

## 8. 性能优化策略

1. **虚拟滚动**：仅渲染视口内的任务行
2. **Canvas 分层渲染**：背景层、任务层、交互层
3. **计算缓存**：关键路径计算结果缓存
4. **批量更新**：command 批量执行，减少重渲染
5. **requestAnimationFrame**：拖拽动画使用 RAF 节流
