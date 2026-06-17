import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronRight, ChevronDown, Calendar, Clock } from 'lucide-react';
import { Task } from '../../models/task';
import { TimelineConfig } from '../../engine/timeline';
import { useProjectStore } from '../../store/useProjectStore';

interface TaskListProps {
  onSelectTask?: (taskId: string | null) => void;
  onToggleCollapse?: (taskId: string) => void;
  onUpdateTaskName?: (taskId: string, newName: string) => void;
}

interface TaskWithLevel extends Task {
  level: number;
  hasChildren: boolean;
}

export const TaskList: React.FC<TaskListProps> = ({
  onSelectTask,
  onToggleCollapse,
  onUpdateTaskName,
}) => {
  const { tasks, selectedTaskId, timelineConfig, updateTask } = useProjectStore();
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const tasksWithLevel = useMemo((): TaskWithLevel[] => {
    const taskMap = new Map<string, Task>();
    const childrenMap = new Map<string | null, Task[]>();

    tasks.forEach((task) => {
      taskMap.set(task.id, task);
      const parentId = task.parentId || null;
      if (!childrenMap.has(parentId)) {
        childrenMap.set(parentId, []);
      }
      childrenMap.get(parentId)!.push(task);
    });

    childrenMap.forEach((children) => {
      children.sort((a, b) => a.order - b.order);
    });

    const result: TaskWithLevel[] = [];

    const traverse = (parentId: string | null, level: number, visible: boolean) => {
      const children = childrenMap.get(parentId) || [];
      children.forEach((task) => {
        const hasChildren = (childrenMap.get(task.id) || []).length > 0;
        const isCollapsed = task.collapsed === true;
        const isVisible = visible;

        if (isVisible) {
          result.push({
            ...task,
            level,
            hasChildren,
          });
        }

        traverse(task.id, level + 1, visible && !isCollapsed);
      });
    };

    traverse(null, 0, true);

    return result;
  }, [tasks]);

  useEffect(() => {
    if (editingTaskId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingTaskId]);

  const handleSelectTask = (taskId: string) => {
    if (onSelectTask) {
      onSelectTask(taskId);
    } else {
      useProjectStore.getState().setSelectedTaskId(taskId);
    }
  };

  const handleToggleCollapse = (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    if (onToggleCollapse) {
      onToggleCollapse(taskId);
    } else {
      const task = tasks.find((t) => t.id === taskId);
      if (task) {
        updateTask(taskId, { collapsed: !task.collapsed }, false);
      }
    }
  };

  const handleDoubleClick = (task: Task) => {
    setEditingTaskId(task.id);
    setEditValue(task.name);
  };

  const handleEditBlur = () => {
    if (editingTaskId && editValue.trim()) {
      if (onUpdateTaskName) {
        onUpdateTaskName(editingTaskId, editValue.trim());
      } else {
        updateTask(editingTaskId, { name: editValue.trim() }, false);
      }
    }
    setEditingTaskId(null);
    setEditValue('');
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleEditBlur();
    } else if (e.key === 'Escape') {
      setEditingTaskId(null);
      setEditValue('');
    }
  };

  const renderProgressBar = (progress: number) => {
    return (
      <div className="w-20 h-1.5 bg-slate-600 rounded-full overflow-hidden">
        <div
          className="h-full bg-teal-500 rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
    );
  };

  return (
    <div className="h-full bg-slate-800 border-r border-slate-700 flex flex-col overflow-hidden">
      <div
        className="flex-shrink-0 bg-slate-800 border-b border-slate-700 text-slate-300 text-xs font-medium"
        style={{ height: timelineConfig.headerHeight }}
      >
        <div className="flex items-center h-full px-3">
          <span className="flex-1">任务名称</span>
          <div className="flex items-center gap-4 ml-auto">
            <span className="w-20 text-center">进度</span>
            <span className="w-16 text-center">工期</span>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        {tasksWithLevel.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-500 text-sm">
            暂无任务
          </div>
        ) : (
          tasksWithLevel.map((task) => (
            <div
              key={task.id}
              className={`flex items-center px-2 border-b border-slate-700/50 cursor-pointer transition-colors group ${
                selectedTaskId === task.id
                  ? 'bg-teal-600/20 border-l-2 border-l-teal-500'
                  : 'hover:bg-slate-700/50 border-l-2 border-l-transparent'
              }`}
              style={{
                height: timelineConfig.rowHeight,
                paddingLeft: task.level * 16 + 8,
              }}
              onClick={() => handleSelectTask(task.id)}
            >
              <button
                className={`flex-shrink-0 p-1 rounded transition-colors ${
                  task.hasChildren
                    ? 'text-slate-400 hover:text-white hover:bg-slate-600'
                    : 'text-transparent'
                }`}
                onClick={(e) => handleToggleCollapse(e, task.id)}
                disabled={!task.hasChildren}
              >
                {task.collapsed ? (
                  <ChevronRight size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </button>

              <div className="flex-1 flex items-center gap-2 ml-1 min-w-0">
                {task.isMilestone ? (
                  <div className="w-2 h-2 bg-amber-500 rounded-full flex-shrink-0" />
                ) : task.isGroup ? (
                  <div className="w-2 h-2 bg-blue-500 rounded-sm flex-shrink-0" />
                ) : (
                  <div className="w-2 h-2 bg-teal-500 rounded-sm flex-shrink-0" />
                )}

                {editingTaskId === task.id ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={handleEditBlur}
                    onKeyDown={handleEditKeyDown}
                    className="flex-1 bg-slate-700 text-white px-2 py-1 rounded text-sm outline-none border border-teal-500 min-w-0"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <span
                    className={`text-sm truncate ${
                      selectedTaskId === task.id
                        ? 'text-white'
                        : 'text-slate-200 group-hover:text-white'
                    }`}
                    onDoubleClick={() => handleDoubleClick(task)}
                  >
                    {task.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-4 ml-2 flex-shrink-0">
                <div className="flex items-center gap-1.5 w-20">
                  <span className="text-xs text-slate-400 w-8 text-right">
                    {task.progress}%
                  </span>
                  {renderProgressBar(task.progress)}
                </div>

                <div className="flex items-center gap-1 w-16 justify-end text-slate-400">
                  <Clock size={12} />
                  <span className="text-xs">
                    {task.duration}
                    <span className="text-slate-500 ml-0.5">天</span>
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TaskList;
