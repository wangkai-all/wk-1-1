import React, { useState, useEffect } from 'react';
import { X, Calendar, Users, Link, Target, ChevronDown, ChevronUp } from 'lucide-react';
import { Task } from '../../models/task';
import { Dependency, getDependencyTypeName } from '../../models/dependency';
import { DependencyType } from '../../types';
import { Resource } from '../../models/resource';
import useProjectStore from '../../store/useProjectStore';

interface TaskEditorProps {
  taskId: string | null;
  onClose: () => void;
}

export const TaskEditor: React.FC<TaskEditorProps> = ({ taskId, onClose }) => {
  const {
    tasks,
    dependencies,
    resources,
    updateTask,
    deleteTask,
    addDependency,
    deleteDependency,
    setSelectedTaskId,
  } = useProjectStore();

  const task = tasks.find((t) => t.id === taskId);
  const [localTask, setLocalTask] = useState<Partial<Task>>({});
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    time: true,
    resources: true,
    dependencies: true,
  });

  useEffect(() => {
    if (task) {
      setLocalTask({ ...task });
    }
  }, [task]);

  if (!task || !taskId) return null;

  const handleChange = (updates: Partial<Task>) => {
    setLocalTask((prev) => ({ ...prev, ...updates }));
    updateTask(taskId, updates, false);
  };

  const handleTimeChange = (updates: Partial<Task>) => {
    setLocalTask((prev) => ({ ...prev, ...updates }));
    updateTask(taskId, updates, true);
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  const handleDelete = () => {
    if (confirm(`确定要删除任务 "${task.name}" 吗?`)) {
      deleteTask(taskId);
      onClose();
    }
  };

  const handleAddDependency = () => {
    const availableTasks = tasks.filter(
      (t) =>
        t.id !== taskId &&
        !dependencies.some(
          (d) =>
            (d.fromTaskId === t.id && d.toTaskId === taskId) ||
            (d.fromTaskId === taskId && d.toTaskId === t.id)
        )
    );

    if (availableTasks.length === 0) {
      alert('没有可添加的依赖任务');
      return;
    }

    const fromTaskId = prompt(
      '选择前序任务 ID:\n' +
        availableTasks.map((t) => `${t.id} - ${t.name}`).join('\n')
    );

    if (fromTaskId && availableTasks.some((t) => t.id === fromTaskId)) {
      addDependency({
        fromTaskId,
        toTaskId: taskId,
        type: 'FS',
      });
    }
  };

  const toggleResource = (resourceId: string) => {
    const newResourceIds = task.resourceIds.includes(resourceId)
      ? task.resourceIds.filter((id) => id !== resourceId)
      : [...task.resourceIds, resourceId];
    handleChange({ resourceIds: newResourceIds });
  };

  const incomingDeps = dependencies.filter((d) => d.toTaskId === taskId);
  const outgoingDeps = dependencies.filter((d) => d.fromTaskId === taskId);

  return (
    <div className="w-80 bg-slate-800 border-l border-slate-700 h-full flex flex-col">
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <h3 className="font-semibold text-white">任务详情</h3>
        <button
          onClick={onClose}
          className="p-1 text-slate-400 hover:text-white hover:bg-slate-700 rounded transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="border-b border-slate-700">
          <button
            onClick={() => toggleSection('basic')}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
          >
            <span className="font-medium text-white">基本信息</span>
            {expandedSections.basic ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {expandedSections.basic && (
            <div className="px-4 pb-4 space-y-3">
              <div>
                <label className="block text-sm text-slate-400 mb-1">任务名称</label>
                <input
                  type="text"
                  value={localTask.name || ''}
                  onChange={(e) => handleChange({ name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">描述</label>
                <textarea
                  value={localTask.description || ''}
                  onChange={(e) => handleChange({ description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">进度 (%)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={localTask.progress ?? 0}
                  onChange={(e) => handleChange({ progress: parseInt(e.target.value, 10) })}
                  className="w-full"
                />
                <div className="text-right text-sm text-slate-400">{localTask.progress}%</div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={localTask.isMilestone || false}
                    onChange={(e) => handleChange({ isMilestone: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-700"
                  />
                  里程碑
                </label>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={localTask.isGroup || false}
                    onChange={(e) => handleChange({ isGroup: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-700"
                  />
                  分组
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="border-b border-slate-700">
          <button
            onClick={() => toggleSection('time')}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
          >
            <span className="font-medium text-white flex items-center gap-2">
              <Calendar size={16} className="text-teal-500" />
              时间设置
            </span>
            {expandedSections.time ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {expandedSections.time && (
            <div className="px-4 pb-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">计划开始</label>
                  <input
                    type="date"
                    value={localTask.plannedStart || ''}
                    onChange={(e) => handleTimeChange({ plannedStart: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">计划完成</label>
                  <input
                    type="date"
                    value={localTask.plannedEnd || ''}
                    onChange={(e) => handleTimeChange({ plannedEnd: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-400 mb-1">工期 (天)</label>
                <input
                  type="number"
                  min="1"
                  value={localTask.duration || 1}
                  onChange={(e) => {
                    const duration = parseInt(e.target.value, 10) || 1;
                    handleTimeChange({
                      duration,
                      plannedEnd: (() => {
                        const start = new Date(localTask.plannedStart || new Date());
                        start.setDate(start.getDate() + duration - 1);
                        return start.toISOString().split('T')[0];
                      })(),
                    });
                  }}
                  className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-slate-400 mb-1">实际开始</label>
                  <input
                    type="date"
                    value={localTask.actualStart || ''}
                    onChange={(e) => handleChange({ actualStart: e.target.value || null })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-sm text-slate-400 mb-1">实际完成</label>
                  <input
                    type="date"
                    value={localTask.actualEnd || ''}
                    onChange={(e) => handleChange({ actualEnd: e.target.value || null })}
                    className="w-full px-3 py-2 bg-slate-700 border border-slate-600 rounded text-white text-sm focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="border-b border-slate-700">
          <button
            onClick={() => toggleSection('resources')}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
          >
            <span className="font-medium text-white flex items-center gap-2">
              <Users size={16} className="text-blue-500" />
              资源分配
            </span>
            {expandedSections.resources ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {expandedSections.resources && (
            <div className="px-4 pb-4">
              {resources.length === 0 ? (
                <p className="text-sm text-slate-500">暂无资源，点击顶部 + 资源按钮添加</p>
              ) : (
                <div className="space-y-2">
                  {resources.map((resource) => (
                    <label
                      key={resource.id}
                      className="flex items-center gap-2 p-2 rounded hover:bg-slate-700/50 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={task.resourceIds.includes(resource.id)}
                        onChange={() => toggleResource(resource.id)}
                        className="rounded border-slate-600 bg-slate-700"
                      />
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: resource.color }}
                      />
                      <span className="text-sm text-slate-300">{resource.name}</span>
                      {resource.role && (
                        <span className="text-xs text-slate-500">({resource.role})</span>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-b border-slate-700">
          <button
            onClick={() => toggleSection('dependencies')}
            className="w-full flex items-center justify-between p-4 hover:bg-slate-700/50 transition-colors"
          >
            <span className="font-medium text-white flex items-center gap-2">
              <Link size={16} className="text-amber-500" />
              依赖关系
            </span>
            {expandedSections.dependencies ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
          {expandedSections.dependencies && (
            <div className="px-4 pb-4">
              <button
                onClick={handleAddDependency}
                className="w-full mb-3 flex items-center justify-center gap-1 px-3 py-2 border border-dashed border-slate-600 rounded text-slate-400 hover:border-teal-500 hover:text-teal-400 text-sm transition-colors"
              >
                <Link size={14} />
                添加依赖
              </button>

              {incomingDeps.length > 0 && (
                <div className="mb-3">
                  <h5 className="text-xs text-slate-500 mb-2">前置任务</h5>
                  <div className="space-y-1">
                    {incomingDeps.map((dep) => {
                      const fromTask = tasks.find((t) => t.id === dep.fromTaskId);
                      return (
                        <div
                          key={dep.id}
                          className="flex items-center justify-between p-2 bg-slate-700/50 rounded"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-1.5 py-0.5 bg-amber-600/30 text-amber-400 rounded">
                              {dep.type}
                            </span>
                            <span className="text-sm text-slate-300">
                              {fromTask?.name || dep.fromTaskId}
                            </span>
                          </div>
                          <button
                            onClick={() => deleteDependency(dep.id)}
                            className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {outgoingDeps.length > 0 && (
                <div>
                  <h5 className="text-xs text-slate-500 mb-2">后续任务</h5>
                  <div className="space-y-1">
                    {outgoingDeps.map((dep) => {
                      const toTask = tasks.find((t) => t.id === dep.toTaskId);
                      return (
                        <div
                          key={dep.id}
                          className="flex items-center justify-between p-2 bg-slate-700/50 rounded"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-xs px-1.5 py-0.5 bg-teal-600/30 text-teal-400 rounded">
                              {dep.type}
                            </span>
                            <span className="text-sm text-slate-300">
                              {toTask?.name || dep.toTaskId}
                            </span>
                          </div>
                          <button
                            onClick={() => deleteDependency(dep.id)}
                            className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {incomingDeps.length === 0 && outgoingDeps.length === 0 && (
                <p className="text-sm text-slate-500">暂无依赖关系</p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="p-4 border-t border-slate-700">
        <button
          onClick={handleDelete}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded text-sm transition-colors"
        >
          <X size={16} />
          删除任务
        </button>
      </div>
    </div>
  );
};

export default TaskEditor;
