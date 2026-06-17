import React, { useRef, useEffect, useState, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react';
import { Task } from '../../models/task';
import { Dependency } from '../../models/dependency';
import { TimelineConfig, getTimelineTicks, dateToX, getScaleUnitWidth, getVisibleRange, getTaskXAndWidth } from '../../engine/timeline';
import { isWeekend, getToday } from '../../utils/date';
import { TaskBar } from './TaskBar';
import { DependencyLine } from './DependencyLine';
import { useProjectStore } from '../../store/useProjectStore';

export interface TimelineCanvasRef {
  scrollToTask: (taskId: string) => void;
  getScrollX: () => number;
  getScrollY: () => number;
}

interface TimelineCanvasProps {
  width: number;
  height: number;
  headerRef?: React.RefObject<{ setScrollX: (x: number) => void }>;
}

interface TaskWithY extends Task {
  y: number;
  index: number;
}

interface VisibleRange {
  startIndex: number;
  endIndex: number;
  startX: number;
  endX: number;
}

export const TimelineCanvas = forwardRef<TimelineCanvasRef, TimelineCanvasProps>(({ width, height, headerRef }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollXRef = useRef(0);
  const scrollYRef = useRef(0);
  const [selectedDependencyId, setSelectedDependencyId] = useState<string | null>(null);
  const { tasks, dependencies, timelineConfig, selectedTaskId, criticalPath, resourceConflicts, showBaseline, setSelectedTaskId } = useProjectStore();

  const rowHeight = timelineConfig.rowHeight;
  const unitWidth = getScaleUnitWidth(timelineConfig.scale, timelineConfig);

  const conflictTaskIds = useMemo(() => {
    const ids = new Set<string>();
    resourceConflicts.forEach((conflict) => {
      tasks.forEach((task) => {
        if (task.resourceIds.includes(conflict.resourceId) &&
            task.plannedStart <= conflict.date &&
            task.plannedEnd >= conflict.date) {
          ids.add(task.id);
        }
      });
    });
    return ids;
  }, [resourceConflicts, tasks]);

  const tasksWithHierarchy = useMemo((): TaskWithY[] => {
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

    const result: TaskWithY[] = [];
    let index = 0;

    const traverse = (parentId: string | null, visible: boolean) => {
      const children = childrenMap.get(parentId) || [];
      children.forEach((task) => {
        const hasChildren = (childrenMap.get(task.id) || []).length > 0;
        const isCollapsed = task.collapsed === true;
        const isVisible = visible;

        if (isVisible) {
          result.push({
            ...task,
            y: index * rowHeight,
            index,
          });
          index++;
        }

        traverse(task.id, visible && !isCollapsed);
      });
    };

    traverse(null, true);

    return result;
  }, [tasks, rowHeight]);

  const taskYMap = useMemo(() => {
    const map = new Map<string, number>();
    tasksWithHierarchy.forEach((task) => {
      map.set(task.id, task.y);
    });
    return map;
  }, [tasksWithHierarchy]);

  const totalWidth = useMemo(() => {
    const ticks = getTimelineTicks(timelineConfig);
    const level1Ticks = ticks.filter((t) => t.level === 1);
    if (level1Ticks.length === 0) return 0;
    const lastTick = level1Ticks[level1Ticks.length - 1];
    return lastTick.x + lastTick.width;
  }, [timelineConfig]);

  const totalHeight = useMemo(() => {
    return tasksWithHierarchy.length * rowHeight;
  }, [tasksWithHierarchy.length, rowHeight]);

  const visibleRange = useMemo((): VisibleRange => {
    const scrollX = scrollXRef.current;
    const scrollY = scrollYRef.current;

    const startIndex = Math.max(0, Math.floor(scrollY / rowHeight) - 1);
    const endIndex = Math.min(
      tasksWithHierarchy.length,
      Math.ceil((scrollY + height) / rowHeight) + 1
    );

    return {
      startIndex,
      endIndex,
      startX: scrollX,
      endX: scrollX + width,
    };
  }, [height, width, rowHeight, tasksWithHierarchy.length]);

  const visibleTasks = useMemo(() => {
    return tasksWithHierarchy.slice(visibleRange.startIndex, visibleRange.endIndex);
  }, [tasksWithHierarchy, visibleRange.startIndex, visibleRange.endIndex]);

  const visibleDependencies = useMemo(() => {
    const visibleTaskIds = new Set(visibleTasks.map((t) => t.id));
    return dependencies.filter(
      (dep) => visibleTaskIds.has(dep.fromTaskId) || visibleTaskIds.has(dep.toTaskId)
    );
  }, [dependencies, visibleTasks]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const viewportWidth = width;
    const viewportHeight = height;
    const scrollX = scrollXRef.current;
    const scrollY = scrollYRef.current;

    canvas.width = viewportWidth * dpr;
    canvas.height = viewportHeight * dpr;
    canvas.style.width = `${viewportWidth}px`;
    canvas.style.height = `${viewportHeight}px`;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, viewportWidth, viewportHeight);

    const bgColor = '#0f172a';
    const gridColor = '#334155';
    const weekendBgColor = 'rgba(239, 68, 68, 0.05)';
    const todayColor = '#ef4444';
    const rowAltColor = 'rgba(30, 41, 59, 0.3)';

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    const ticks = getTimelineTicks(timelineConfig);
    const dayTicks = ticks.filter((t) => t.level === 1);

    const visibleTicks = dayTicks.filter((tick) => {
      const tickEnd = tick.x + tick.width;
      return tickEnd > scrollX && tick.x < scrollX + viewportWidth;
    });

    visibleTicks.forEach((tick) => {
      const x = tick.x - scrollX;

      if (timelineConfig.scale === 'day' && isWeekend(tick.date)) {
        ctx.fillStyle = weekendBgColor;
        ctx.fillRect(x, 0, tick.width, viewportHeight);
      }

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + tick.width - 0.5, 0);
      ctx.lineTo(x + tick.width - 0.5, viewportHeight);
      ctx.stroke();
    });

    const startRowIndex = Math.max(0, Math.floor(scrollY / rowHeight));
    const endRowIndex = Math.min(
      tasksWithHierarchy.length,
      Math.ceil((scrollY + viewportHeight) / rowHeight)
    );

    for (let i = startRowIndex; i < endRowIndex; i++) {
      const y = i * rowHeight - scrollY;

      if (i % 2 === 1) {
        ctx.fillStyle = rowAltColor;
        ctx.fillRect(0, y, viewportWidth, rowHeight);
      }

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y + rowHeight - 0.5);
      ctx.lineTo(viewportWidth, y + rowHeight - 0.5);
      ctx.stroke();
    }

    const today = getToday();
    const todayX = dateToX(today, timelineConfig) - scrollX;

    if (todayX > 0 && todayX < viewportWidth) {
      ctx.strokeStyle = todayColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(todayX, 0);
      ctx.lineTo(todayX, viewportHeight);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [width, height, timelineConfig, rowHeight, tasksWithHierarchy.length]);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const newScrollX = container.scrollLeft;
    const newScrollY = container.scrollTop;

    scrollXRef.current = newScrollX;
    scrollYRef.current = newScrollY;

    if (headerRef?.current) {
      headerRef.current.setScrollX(newScrollX);
    }

    drawCanvas();
  }, [headerRef, drawCanvas]);

  const scrollToTask = useCallback((taskId: string) => {
    const container = containerRef.current;
    if (!container) return;

    const task = tasksWithHierarchy.find((t) => t.id === taskId);
    if (!task) return;

    const { x } = getTaskXAndWidth(task, timelineConfig);
    const y = task.y;

    const targetScrollX = Math.max(0, x - width / 3);
    const targetScrollY = Math.max(0, y - height / 3);

    container.scrollTo({
      left: targetScrollX,
      top: targetScrollY,
      behavior: 'smooth',
    });

    scrollXRef.current = targetScrollX;
    scrollYRef.current = targetScrollY;

    if (headerRef?.current) {
      headerRef.current.setScrollX(targetScrollX);
    }
  }, [tasksWithHierarchy, timelineConfig, width, height, headerRef]);

  const getScrollX = useCallback(() => scrollXRef.current, []);
  const getScrollY = useCallback(() => scrollYRef.current, []);

  useImperativeHandle(ref, () => ({
    scrollToTask,
    getScrollX,
    getScrollY,
  }), [scrollToTask, getScrollX, getScrollY]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('scroll', handleScroll, { passive: true });
    return () => container.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  useEffect(() => {
    const handleResize = () => drawCanvas();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawCanvas]);

  const handleSelectTask = useCallback((taskId: string) => {
    setSelectedTaskId(taskId);
    setSelectedDependencyId(null);
  }, [setSelectedTaskId, setSelectedDependencyId]);

  const handleSelectDependency = useCallback((dependencyId: string) => {
    setSelectedDependencyId(dependencyId);
    setSelectedTaskId(null);
  }, [setSelectedDependencyId, setSelectedTaskId]);

  return (
    <div
      ref={containerRef}
      className="relative overflow-auto bg-slate-900"
      style={{ width, height }}
      onClick={() => {
        setSelectedTaskId(null);
        setSelectedDependencyId(null);
      }}
    >
      <canvas
        ref={canvasRef}
        className="absolute top-0 left-0 z-0"
        style={{
          position: 'sticky',
          pointerEvents: 'none',
        }}
      />

      <div
        className="relative z-10"
        style={{
          width: totalWidth,
          height: totalHeight,
          marginTop: -height,
        }}
      >
        {visibleTasks.map((task) => (
          <TaskBar
            key={task.id}
            task={task}
            y={task.y}
            timelineConfig={timelineConfig}
            isSelected={selectedTaskId === task.id}
            isCritical={criticalPath.includes(task.id)}
            hasConflict={conflictTaskIds.has(task.id)}
            showBaseline={showBaseline}
            onSelect={() => handleSelectTask(task.id)}
          />
        ))}

        <svg
          className="absolute top-0 left-0 z-20 pointer-events-none"
          style={{
            width: totalWidth,
            height: totalHeight,
            overflow: 'visible',
          }}
        >
          {visibleDependencies.map((dep) => {
            const fromTask = tasks.find((t) => t.id === dep.fromTaskId);
            const toTask = tasks.find((t) => t.id === dep.toTaskId);
            if (!fromTask || !toTask) return null;

            const fromY = taskYMap.get(dep.fromTaskId);
            const toY = taskYMap.get(dep.toTaskId);
            if (fromY === undefined || toY === undefined) return null;

            const isHighlighted = selectedDependencyId === dep.id ||
              selectedTaskId === dep.fromTaskId ||
              selectedTaskId === dep.toTaskId;

            return (
              <DependencyLine
                key={dep.id}
                dependency={dep}
                fromTask={fromTask}
                toTask={toTask}
                fromY={fromY}
                toY={toY}
                timelineConfig={timelineConfig}
                isHighlighted={isHighlighted}
                onClick={() => handleSelectDependency(dep.id)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
});

TimelineCanvas.displayName = 'TimelineCanvas';

export default TimelineCanvas;
