import React, { useRef, useState, useMemo } from 'react';
import { Resource } from '../../models/resource';
import { Task } from '../../models/task';
import { TimelineConfig } from '../../engine/timeline';
import { useProjectStore } from '../../store/useProjectStore';
import { TimelineHeader, TimelineHeaderRef } from '../gantt/TimelineHeader';
import { ResourceHeatmap } from './ResourceHeatmap';
import { AlertTriangle, User, Calendar, X } from 'lucide-react';

const RESOURCE_LIST_WIDTH = 240;

interface ResourceViewProps {
  containerRef?: React.RefObject<HTMLElement | null>;
}

export const ResourceView: React.FC<ResourceViewProps> = ({ containerRef }) => {
  const { resources, tasks, timelineConfig, resourceConflicts } = useProjectStore();
  const timelineHeaderRef = useRef<TimelineHeaderRef>(null);
  const [scrollX, setScrollX] = useState(0);
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);

  const conflictsByResource = useMemo(() => {
    const map = new Map<string, number>();
    resourceConflicts.forEach((conflict) => {
      map.set(conflict.resourceId, (map.get(conflict.resourceId) || 0) + 1);
    });
    return map;
  }, [resourceConflicts]);

  const tasksByResource = useMemo(() => {
    const map = new Map<string, Task[]>();
    tasks.forEach((task) => {
      task.resourceIds.forEach((resourceId) => {
        if (!map.has(resourceId)) {
          map.set(resourceId, []);
        }
        map.get(resourceId)!.push(task);
      });
    });
    return map;
  }, [tasks]);

  const handleScrollXChange = (x: number) => {
    setScrollX(x);
    if (timelineHeaderRef.current) {
      timelineHeaderRef.current.setScrollX(x);
    }
  };

  const handleResourceClick = (resource: Resource) => {
    setSelectedResource(selectedResource?.id === resource.id ? null : resource);
  };

  const closeTaskModal = () => {
    setSelectedResource(null);
  };

  if (resources.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-400">
        <div className="text-center">
          <User className="w-12 h-12 mx-auto mb-4 opacity-50" />
          <p>暂无资源数据</p>
          <p className="text-sm mt-2">请先添加资源以查看负载热力图</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-900 overflow-hidden">
      <div className="flex border-b border-slate-700">
        <div
          className="flex-shrink-0 bg-slate-800 border-r border-slate-700 px-4 py-3 flex items-center gap-2"
          style={{ width: RESOURCE_LIST_WIDTH, height: timelineConfig.headerHeight }}
        >
          <User className="w-4 h-4 text-slate-400" />
          <span className="text-slate-300 font-medium text-sm">资源列表</span>
          {resourceConflicts.length > 0 && (
            <div className="flex items-center gap-1 ml-auto text-red-400">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-xs">{resourceConflicts.length}</span>
            </div>
          )}
        </div>
        <div className="flex-1 overflow-hidden">
          <TimelineHeader ref={timelineHeaderRef} />
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div
          className="flex-shrink-0 bg-slate-800 border-r border-slate-700 overflow-y-auto"
          style={{ width: RESOURCE_LIST_WIDTH }}
        >
          {resources.map((resource) => {
            const conflictCount = conflictsByResource.get(resource.id) || 0;
            const resourceTasks = tasksByResource.get(resource.id) || [];
            const isSelected = selectedResource?.id === resource.id;

            return (
              <div
                key={resource.id}
                onClick={() => handleResourceClick(resource)}
                className={`
                  px-4 py-3 border-b border-slate-700 cursor-pointer
                  hover:bg-slate-700/50 transition-colors
                  ${isSelected ? 'bg-slate-700/70' : ''}
                `}
                style={{ height: timelineConfig.rowHeight }}
              >
                <div className="flex items-center gap-3 h-full">
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: resource.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-slate-200 text-sm font-medium truncate">
                      {resource.name}
                    </div>
                    {resource.role && (
                      <div className="text-slate-500 text-xs truncate">
                        {resource.role}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-slate-500 text-xs">
                      {resourceTasks.length} 任务
                    </span>
                    {conflictCount > 0 && (
                      <div
                        className="w-3 h-3 rounded-full bg-red-500 flex items-center justify-center"
                        title={`${conflictCount} 个冲突`}
                      >
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex-1 overflow-hidden">
          <ResourceHeatmap
            resources={resources}
            tasks={tasks}
            timelineConfig={timelineConfig}
            scrollX={scrollX}
            onScrollXChange={handleScrollXChange}
          />
        </div>
      </div>

      {selectedResource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-slate-800 border border-slate-700 rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-700 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ backgroundColor: selectedResource.color }}
                />
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {selectedResource.name}
                  </h2>
                  {selectedResource.role && (
                    <p className="text-sm text-slate-400">{selectedResource.role}</p>
                  )}
                </div>
              </div>
              <button
                onClick={closeTaskModal}
                className="p-1 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-700 bg-slate-800/50">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-slate-500">容量</span>
                  <p className="text-white font-medium">
                    {selectedResource.capacity} FTE ({selectedResource.capacity * 8}h/天)
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">分配任务</span>
                  <p className="text-white font-medium">
                    {(tasksByResource.get(selectedResource.id) || []).length} 个
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">资源冲突</span>
                  <p
                    className={
                      (conflictsByResource.get(selectedResource.id) || 0) > 0
                        ? 'text-red-400 font-medium'
                        : 'text-green-400 font-medium'
                    }
                  >
                    {(conflictsByResource.get(selectedResource.id) || 0) > 0
                      ? `${conflictsByResource.get(selectedResource.id)} 个`
                      : '无'}
                  </p>
                </div>
                {selectedResource.email && (
                  <div>
                    <span className="text-slate-500">邮箱</span>
                    <p className="text-white font-medium">{selectedResource.email}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 overflow-y-auto max-h-[400px]">
              <h3 className="text-sm font-medium text-slate-400 mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                已分配任务
              </h3>
              <div className="space-y-2">
                {(tasksByResource.get(selectedResource.id) || []).map((task) => (
                  <div
                    key={task.id}
                    className="p-3 bg-slate-700/50 rounded-lg border border-slate-600/50"
                  >
                    <div className="text-white font-medium text-sm">{task.name}</div>
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                      <span>
                        {task.plannedStart} ~ {task.plannedEnd}
                      </span>
                      <span>{task.duration} 天</span>
                      <span
                        className={
                          task.progress === 100
                            ? 'text-green-400'
                            : task.progress > 0
                            ? 'text-yellow-400'
                            : 'text-slate-500'
                        }
                      >
                        {task.progress}%
                      </span>
                    </div>
                  </div>
                ))}
                {(tasksByResource.get(selectedResource.id) || []).length === 0 && (
                  <div className="text-center py-8 text-slate-500 text-sm">
                    暂无分配任务
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-3 border-t border-slate-700 bg-slate-800/50">
              <button
                onClick={closeTaskModal}
                className="w-full px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResourceView;
