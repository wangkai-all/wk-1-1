import React, { useRef, useMemo, useState } from 'react';
import { AlertTriangle, Diamond, Users } from 'lucide-react';
import { Task } from '../../models/task';
import {
  TimelineConfig,
  getTaskXAndWidth,
  snapXToUnit,
  getMilestoneX,
  getScaleUnitWidth,
  xToDate,
} from '../../engine/timeline';
import { useDragDrop, useResize } from '../../hooks/useDragDrop';
import { useProjectStore } from '../../store/useProjectStore';

interface TaskBarProps {
  task: Task;
  y: number;
  timelineConfig: TimelineConfig;
  isSelected: boolean;
  isCritical: boolean;
  hasConflict: boolean;
  showBaseline: boolean;
  onSelect: () => void;
}

export const TaskBar: React.FC<TaskBarProps> = ({
  task,
  y,
  timelineConfig,
  isSelected,
  isCritical,
  hasConflict,
  showBaseline,
  onSelect,
}) => {
  const { updateTask } = useProjectStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const { x, width } = useMemo(() => {
    return getTaskXAndWidth(task, timelineConfig);
  }, [task, timelineConfig]);

  const milestoneX = useMemo(() => {
    return getMilestoneX(task.plannedStart, timelineConfig);
  }, [task.plannedStart, timelineConfig]);

  const baselineRect = useMemo(() => {
    if (!showBaseline || !task.baseline) return null;
    return getTaskXAndWidth(
      { plannedStart: task.baseline.start, plannedEnd: task.baseline.end },
      timelineConfig
    );
  }, [task, timelineConfig, showBaseline]);

  const { isDragging, handleDragStart } = useDragDrop({
    onDragStart: (e) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const clientX = 'clientX' in e ? e.clientX : e.touches[0]?.clientX || 0;
        setDragOffset(clientX - rect.left);
      }
    },
    onDragMove: (state) => {
      const container = containerRef.current;
      if (!container) return;
      const parentRect = container.parentElement?.getBoundingClientRect();
      if (!parentRect) return;

      const newX = state.currentX - parentRect.left - dragOffset;
      const snappedX = snapXToUnit(newX, timelineConfig);
      container.style.transform = `translateX(${snappedX - x}px)`;
      container.style.opacity = '0.6';
    },
    onDragEnd: (state) => {
      const container = containerRef.current;
      if (!container) return;
      const parentRect = container.parentElement?.getBoundingClientRect();
      if (!parentRect) return;

      container.style.transform = '';
      container.style.opacity = '';

      const newX = state.currentX - parentRect.left - dragOffset;
      const snappedX = snapXToUnit(newX, timelineConfig);
      const unitWidth = getScaleUnitWidth(timelineConfig.scale, timelineConfig);
      const deltaUnits = Math.round((snappedX - x) / unitWidth);

      if (deltaUnits !== 0) {
        const newStart = xToDate(snappedX, timelineConfig);
        const newEnd = xToDate(snappedX + width, timelineConfig);

        updateTask(task.id, {
          plannedStart: newStart,
          plannedEnd: newEnd,
        });
      }

      setDragOffset(0);
    },
    minDelta: 3,
  });

  const { isResizing, handleResizeStart } = useResize({
    onResizeStart: () => {
      if (containerRef.current) {
        containerRef.current.style.opacity = '0.6';
      }
    },
    onResizeMove: (state) => {
      const container = containerRef.current;
      if (!container) return;

      const unitWidth = getScaleUnitWidth(timelineConfig.scale, timelineConfig);
      const snappedDelta = snapXToUnit(state.deltaX, timelineConfig);

      if (state.edge === 'right') {
        const newWidth = Math.max(unitWidth, width + snappedDelta);
        container.style.width = `${newWidth}px`;
      } else if (state.edge === 'left') {
        const newWidth = Math.max(unitWidth, width - snappedDelta);
        const newXOffset = width - newWidth;
        container.style.width = `${newWidth}px`;
        container.style.transform = `translateX(${newXOffset}px)`;
      }
    },
    onResizeEnd: (state) => {
      const container = containerRef.current;
      if (!container) return;

      container.style.width = '';
      container.style.transform = '';
      container.style.opacity = '';

      const unitWidth = getScaleUnitWidth(timelineConfig.scale, timelineConfig);
      const snappedDelta = snapXToUnit(state.deltaX, timelineConfig);

      if (state.edge === 'right') {
        const newWidth = Math.max(unitWidth, width + snappedDelta);
        const newEnd = xToDate(x + newWidth, timelineConfig);
        const newDuration = Math.max(1, Math.round(newWidth / unitWidth));

        updateTask(task.id, {
          plannedEnd: newEnd,
          duration: newDuration,
        });
      } else if (state.edge === 'left') {
        const newWidth = Math.max(unitWidth, width - snappedDelta);
        const newX = x + (width - newWidth);
        const newStart = xToDate(newX, timelineConfig);
        const newDuration = Math.max(1, Math.round(newWidth / unitWidth));

        updateTask(task.id, {
          plannedStart: newStart,
          duration: newDuration,
        });
      }
    },
    minWidth: getScaleUnitWidth(timelineConfig.scale, timelineConfig),
  });

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
  };

  const getBorderClasses = () => {
    if (isSelected) {
      return 'ring-2 ring-teal-400';
    }
    if (isCritical) {
      return 'ring-2 ring-red-500 shadow-lg shadow-red-500/30';
    }
    return 'ring-1 ring-slate-600';
  };

  const getBackgroundClass = () => {
    if (task.isGroup) return 'bg-gradient-to-r from-blue-600 to-blue-500';
    if (task.isMilestone) return '';
    return 'bg-gradient-to-r from-teal-600 to-teal-500';
  };

  const isInteractive = !task.isMilestone && !task.isGroup;

  if (task.isMilestone) {
    return (
      <>
        {showBaseline && task.baseline && (
          <div
            className="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
            style={{
              left: `${getMilestoneX(task.baseline.start, timelineConfig)}px`,
              top: `${y + timelineConfig.rowHeight / 2}px`,
            }}
          >
            <Diamond
              size={timelineConfig.rowHeight * 0.5}
              className="text-amber-500/30"
              fill="currentColor"
            />
          </div>
        )}

        <div
          ref={containerRef}
          className={`absolute transform -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all ${
            isSelected ? 'scale-110' : 'hover:scale-110'
          } ${isCritical ? 'drop-shadow-lg' : ''}`}
          style={{
            left: `${milestoneX}px`,
            top: `${y + timelineConfig.rowHeight / 2}px`,
          }}
          onClick={handleClick}
          onMouseDown={handleDragStart}
        >
          <Diamond
            size={timelineConfig.rowHeight * 0.7}
            className={`${
              isCritical ? 'text-red-500' : 'text-amber-500'
            } transition-colors`}
            fill="currentColor"
          />
          <div
            className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-white text-[10px] font-bold pointer-events-none whitespace-nowrap"
            style={{ marginTop: '-1px' }}
          >
            {task.name.length > 6 ? task.name.slice(0, 6) + '...' : task.name}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {baselineRect && (
        <div
          className="absolute rounded-md border-2 border-dashed border-amber-500/50 bg-amber-500/10 pointer-events-none"
          style={{
            left: `${baselineRect.x}px`,
            top: `${y + 4}px`,
            width: `${baselineRect.width}px`,
            height: `${timelineConfig.rowHeight - 8}px`,
          }}
        />
      )}

      <div
        ref={containerRef}
        className={`absolute rounded-md ${getBackgroundClass()} ${getBorderClasses()} cursor-move overflow-hidden transition-all ${
          isDragging || isResizing ? 'z-20' : 'z-10'
        } hover:brightness-110`}
        style={{
          left: `${x}px`,
          top: `${y + 4}px`,
          width: `${width}px`,
          height: `${timelineConfig.rowHeight - 8}px`,
        }}
        onClick={handleClick}
        onMouseDown={isInteractive ? handleDragStart : undefined}
      >
        <div
          className="absolute top-0 left-0 h-full bg-black/30"
          style={{ width: `${task.progress}%` }}
        />

        <div className="relative h-full flex items-center px-2 gap-2">
          {task.isGroup && (
            <Users size={14} className="text-white/90 flex-shrink-0" />
          )}
          <span
            className="text-white text-xs font-medium truncate flex-1 min-w-0"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.3)' }}
          >
            {task.name}
          </span>
          {hasConflict && (
            <AlertTriangle
              size={14}
              className="text-yellow-300 flex-shrink-0 animate-pulse"
            />
          )}
          <span className="text-white/80 text-xs flex-shrink-0">
            {task.progress}%
          </span>
        </div>

        {isInteractive && (
          <>
            <div
              className={`absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-l-md ${
                isResizing ? 'bg-white/30' : ''
              }`}
              onMouseDown={(e) => {
                e.stopPropagation();
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect) {
                  handleResizeStart('left', {
                    left: rect.left,
                    width: rect.width,
                  })(e);
                }
              }}
            />
            <div
              className={`absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30 rounded-r-md ${
                isResizing ? 'bg-white/30' : ''
              }`}
              onMouseDown={(e) => {
                e.stopPropagation();
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect) {
                  handleResizeStart('right', {
                    left: rect.left,
                    width: rect.width,
                  })(e);
                }
              }}
            />
          </>
        )}
      </div>
    </>
  );
};

export default TaskBar;
