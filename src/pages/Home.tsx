import React, { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { Toolbar } from '../components/common/Toolbar';
import { GanttChart } from '../components/gantt/GanttChart';
import { ResourceView } from '../components/resource/ResourceView';
import { useProjectStore } from '../store/useProjectStore';
import { getOrCreateDefaultProject, loadProjectData, deleteDB, saveProjectData } from '../storage/indexedDB';
import { useKeyboardShortcuts, defaultGanttShortcuts } from '../hooks/useKeyboardShortcuts';
import { initializeSampleDataIfEmpty, createSampleProject } from '../utils/sampleData';

export default function Home() {
  const {
    selectedView,
    isLoading,
    error,
    project,
    setSelectedView,
    setProjectData,
    setIsLoading,
    setError,
    clearError,
    selectedTaskId,
    addTask,
    deleteTask,
    undo,
    redo,
    setTimelineScale,
  } = useProjectStore();

  const mainContainerRef = useRef<HTMLDivElement>(null);
  const ganttChartRef = useRef<React.ElementRef<typeof GanttChart>>(null);
  const resourceContainerRef = useRef<HTMLDivElement>(null);
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      if (hasInitialized) return;
      setHasInitialized(true);

      try {
        setIsLoading(true);
        clearError();

        const sampleCreated = await initializeSampleDataIfEmpty();

        let projectData;
        if (sampleCreated) {
          const projects = await import('../storage/indexedDB').then((m) => m.getAllProjects());
          if (projects.length > 0) {
            projectData = await loadProjectData(projects[projects.length - 1].id);
          }
        } else {
          projectData = await getOrCreateDefaultProject();
        }

        if (projectData) {
          setProjectData(projectData);
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : '加载项目数据失败';
        console.error('Failed to load project data:', err);

        if (errorMessage.includes('Cycle detected')) {
          try {
            console.log('检测到循环依赖，正在清除旧数据并重新初始化...');
            await deleteDB();
            const sampleData = createSampleProject();
            await saveProjectData(sampleData);
            setProjectData(sampleData);
            setIsLoading(false);
            return;
          } catch (resetErr) {
            console.error('Failed to reset data:', resetErr);
          }
        }

        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [hasInitialized, setIsLoading, setError, clearError, setProjectData]);

  useKeyboardShortcuts(
    defaultGanttShortcuts({
      undo,
      redo,
      addTask: () => addTask({ name: 'New Task' }),
      deleteTask: () => {
        if (selectedTaskId) {
          deleteTask(selectedTaskId);
        }
      },
      zoomIn: () => setTimelineScale('day'),
      zoomOut: () => setTimelineScale('month'),
      selectAll: () => {},
      save: () => {},
    }),
    !isLoading && !!project
  );

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex-1 flex items-center justify-center bg-slate-900">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-teal-500 animate-spin" />
            <div className="text-slate-400 text-sm">加载项目数据中...</div>
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex-1 flex items-center justify-center bg-slate-900">
          <div className="flex flex-col items-center gap-4 max-w-md p-8">
            <AlertCircle className="w-16 h-16 text-red-500" />
            <div className="text-xl text-white font-medium">加载失败</div>
            <div className="text-slate-400 text-center">{error}</div>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg transition-colors"
            >
              重新加载
            </button>
          </div>
        </div>
      );
    }

    return (
      <div ref={mainContainerRef} className="flex-1 flex overflow-hidden">
        {selectedView === 'gantt' ? (
          <div ref={resourceContainerRef} className="flex-1 flex flex-col overflow-hidden">
            <GanttChart ref={ganttChartRef} />
          </div>
        ) : (
          <div ref={resourceContainerRef} className="flex-1 flex flex-col overflow-hidden">
            <ResourceView />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen flex flex-col bg-slate-900 overflow-hidden">
      <Toolbar
        selectedView={selectedView}
        onViewChange={setSelectedView}
        ganttContainerRef={ganttChartRef.current?.containerRef}
      />
      {renderContent()}
    </div>
  );
}
