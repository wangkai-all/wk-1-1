import React, { useRef, useState, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { TaskList } from './TaskList';
import { TimelineHeader, TimelineHeaderRef } from './TimelineHeader';
import { TimelineCanvas, TimelineCanvasRef } from './TimelineCanvas';
import { TaskEditor } from '../editor/TaskEditor';
import { useProjectStore } from '../../store/useProjectStore';
import { useKeyboardShortcuts, defaultGanttShortcuts } from '../../hooks/useKeyboardShortcuts';

export interface GanttChartRef {
  containerRef: React.RefObject<HTMLDivElement>;
  scrollToTask: (taskId: string) => void;
}

interface GanttChartProps {
  className?: string;
}

export const GanttChart = forwardRef<GanttChartRef, GanttChartProps>(({ className }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const taskListRef = useRef<HTMLDivElement>(null);
  const timelineHeaderRef = useRef<TimelineHeaderRef>(null);
  const timelineCanvasRef = useRef<TimelineCanvasRef>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const {
    selectedTaskId,
    setSelectedTaskId,
    timelineConfig,
    addTask,
    deleteTask,
    setTimelineScale,
    undo,
    redo,
    tasks,
  } = useProjectStore();

  const [leftWidth, setLeftWidth] = useState(280);
  const [isResizing, setIsResizing] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(true);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  const MIN_LEFT_WIDTH = 200;
  const MAX_LEFT_WIDTH = 480;
  const EDITOR_WIDTH = 320;

  const handleSelectTask = useCallback((taskId: string | null) => {
    setSelectedTaskId(taskId);
    if (taskId) {
      setIsEditorOpen(true);
    }
  }, [setSelectedTaskId]);

  const handleCloseEditor = useCallback(() => {
    setIsEditorOpen(false);
  }, []);

  const handleSplitterMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const containerRect = containerRef.current.getBoundingClientRect();
      const newWidth = e.clientX - containerRect.left;
      setLeftWidth(Math.max(MIN_LEFT_WIDTH, Math.min(MAX_LEFT_WIDTH, newWidth)));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  useEffect(() => {
    const updateCanvasSize = () => {
      if (!canvasContainerRef.current) return;
      const rect = canvasContainerRef.current.getBoundingClientRect();
      setCanvasSize({
        width: rect.width,
        height: rect.height,
      });
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    const resizeObserver = new ResizeObserver(updateCanvasSize);
    if (canvasContainerRef.current) {
      resizeObserver.observe(canvasContainerRef.current);
    }

    return () => {
      window.removeEventListener('resize', updateCanvasSize);
      resizeObserver.disconnect();
    };
  }, [isEditorOpen]);

  useEffect(() => {
    const taskListContainer = taskListRef.current?.querySelector('.overflow-y-auto');
    const timelineContainer = canvasContainerRef.current?.querySelector('.overflow-auto');

    if (!taskListContainer || !timelineContainer) return;

    let isSyncing = false;

    const handleTaskListScroll = () => {
      if (isSyncing) return;
      isSyncing = true;
      timelineContainer.scrollTop = taskListContainer.scrollTop;
      requestAnimationFrame(() => {
        isSyncing = false;
      });
    };

    const handleTimelineScroll = () => {
      if (isSyncing) return;
      isSyncing = true;
      taskListContainer.scrollTop = timelineContainer.scrollTop;
      requestAnimationFrame(() => {
        isSyncing = false;
      });
    };

    taskListContainer.addEventListener('scroll', handleTaskListScroll, { passive: true });
    timelineContainer.addEventListener('scroll', handleTimelineScroll, { passive: true });

    return () => {
      taskListContainer.removeEventListener('scroll', handleTaskListScroll);
      timelineContainer.removeEventListener('scroll', handleTimelineScroll);
    };
  }, []);

  const shortcuts = defaultGanttShortcuts({
    undo,
    redo,
    addTask: () => addTask({ name: '新任务' }),
    deleteTask: () => selectedTaskId && deleteTask(selectedTaskId),
    zoomIn: () => {
      const scales = ['day', 'week', 'month'] as const;
      const currentIndex = scales.indexOf(timelineConfig.scale);
      if (currentIndex > 0) {
        setTimelineScale(scales[currentIndex - 1]);
      }
    },
    zoomOut: () => {
      const scales = ['day', 'week', 'month'] as const;
      const currentIndex = scales.indexOf(timelineConfig.scale);
      if (currentIndex < scales.length - 1) {
        setTimelineScale(scales[currentIndex + 1]);
      }
    },
    selectAll: () => {
      if (tasks.length > 0) {
        setSelectedTaskId(tasks[0].id);
      }
    },
    save: () => {
    },
  });

  useKeyboardShortcuts(shortcuts);

  const scrollToTask = useCallback((taskId: string) => {
    timelineCanvasRef.current?.scrollToTask(taskId);
  }, []);

  useImperativeHandle(ref, () => ({
    containerRef,
    scrollToTask,
  }), [scrollToTask]);

  return (
    <div
      ref={containerRef}
      className={`flex h-full bg-slate-900 ${className || ''}`}
      style={{ cursor: isResizing ? 'col-resize' : 'default' }}
    >
      <div
        ref={taskListRef}
        className="flex-shrink-0 h-full flex flex-col"
        style={{ width: leftWidth }}
      >
        <TaskList
          onSelectTask={handleSelectTask}
        />
      </div>

      <div
        className={`flex-shrink-0 w-1 bg-slate-700 hover:bg-teal-500 cursor-col-resize transition-colors ${isResizing ? 'bg-teal-500' : ''}`}
        onMouseDown={handleSplitterMouseDown}
      />

      <div
        ref={canvasContainerRef}
        className="flex-1 flex flex-col h-full overflow-hidden"
      >
        <TimelineHeader
          ref={timelineHeaderRef}
          width={canvasSize.width}
        />
        <div className="flex-1 overflow-hidden">
          {canvasSize.width > 0 && canvasSize.height > 0 && (
            <TimelineCanvas
              ref={timelineCanvasRef}
              width={canvasSize.width}
              height={canvasSize.height}
              headerRef={timelineHeaderRef}
            />
          )}
        </div>
      </div>

      {selectedTaskId && (
        <div
          className={`flex-shrink-0 transition-all duration-300 ease-in-out overflow-hidden ${isEditorOpen ? 'opacity-100' : 'opacity-0 w-0'}`}
          style={{ width: isEditorOpen ? EDITOR_WIDTH : 0 }}
        >
          <TaskEditor
            taskId={selectedTaskId}
            onClose={handleCloseEditor}
          />
        </div>
      )}

      {selectedTaskId && (
        <button
          onClick={() => setIsEditorOpen(!isEditorOpen)}
          className="absolute bottom-4 right-4 z-50 p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg shadow-lg border border-slate-700 transition-all"
          title={isEditorOpen ? '收起详情面板' : '展开详情面板'}
        >
          {isEditorOpen ? <PanelRightClose size={20} /> : <PanelRightOpen size={20} />}
        </button>
      )}
    </div>
  );
});

GanttChart.displayName = 'GanttChart';

export default GanttChart;
