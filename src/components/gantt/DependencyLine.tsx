import React, { useMemo } from 'react';
import { Dependency } from '../../models/dependency';
import { Task } from '../../models/task';
import { TimelineConfig, getTaskXAndWidth } from '../../engine/timeline';
import { getDependencyConnectionPoints } from '../../engine/dependency';
import { DependencyType } from '../../types';

interface DependencyLineProps {
  dependency: Dependency;
  fromTask: Task;
  toTask: Task;
  fromY: number;
  toY: number;
  timelineConfig: TimelineConfig;
  isHighlighted: boolean;
  onClick?: () => void;
}

const COLOR_MAP: Record<DependencyType, string> = {
  FS: '#14b8a6',
  SS: '#3b82f6',
  FF: '#f59e0b',
  SF: '#f43f5e',
};

const getDependencyTypeName = (type: DependencyType): string => {
  const names: Record<DependencyType, string> = {
    FS: 'FS',
    SS: 'SS',
    FF: 'FF',
    SF: 'SF',
  };
  return names[type];
};

export const DependencyLine: React.FC<DependencyLineProps> = ({
  dependency,
  fromTask,
  toTask,
  fromY,
  toY,
  timelineConfig,
  isHighlighted,
  onClick,
}) => {
  const { pathData, arrowPoints, labelPosition, midPoint } = useMemo(() => {
    const fromTaskRect = getTaskXAndWidth(fromTask, timelineConfig);
    const toTaskRect = getTaskXAndWidth(toTask, timelineConfig);

    const rowHeight = timelineConfig.rowHeight;

    const fromTaskWithRect = {
      ...fromTask,
      x: fromTaskRect.x,
      width: fromTaskRect.width,
      y: fromY,
      height: rowHeight,
    };

    const toTaskWithRect = {
      ...toTask,
      x: toTaskRect.x,
      width: toTaskRect.width,
      y: toY,
      height: rowHeight,
    };

    const connectionPoints = getDependencyConnectionPoints(
      fromTaskWithRect,
      toTaskWithRect,
      dependency.type
    );

    const { from, to } = connectionPoints;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const controlOffset = Math.min(Math.max(distance * 0.5, 30), 100);

    const cp1x = from.x + controlOffset;
    const cp1y = from.y;
    const cp2x = to.x - controlOffset;
    const cp2y = to.y;

    const pathD = `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;

    const arrowSize = 8;
    const angle = Math.atan2(to.y - cp2y, to.x - cp2x);

    const arrowPoints = [
      { x: to.x, y: to.y },
      { x: to.x - arrowSize * Math.cos(angle - Math.PI / 6), y: to.y - arrowSize * Math.sin(angle - Math.PI / 6) },
      { x: to.x - arrowSize * Math.cos(angle + Math.PI / 6), y: to.y - arrowSize * Math.sin(angle + Math.PI / 6) },
    ];

    const t = 0.5;
    const mt = 1 - t;
    const midX = mt * mt * mt * from.x + 3 * mt * mt * t * cp1x + 3 * mt * t * t * cp2x + t * t * t * to.x;
    const midY = mt * mt * mt * from.y + 3 * mt * mt * t * cp1y + 3 * mt * t * t * cp2y + t * t * t * to.y;

    const labelPosition = {
      x: midX,
      y: midY - 10,
    };

    return {
      pathData: pathD,
      arrowPoints,
      labelPosition,
      midPoint: { x: midX, y: midY },
    };
  }, [dependency.type, fromTask, toTask, fromY, toY, timelineConfig]);

  const baseColor = COLOR_MAP[dependency.type];
  const strokeColor = isHighlighted ? baseColor : '#64748b';
  const strokeWidth = isHighlighted ? 2.5 : 1.5;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.();
  };

  return (
    <g className="cursor-pointer" onClick={handleClick}>
      <path
        d={pathData}
        fill="none"
        stroke="transparent"
        strokeWidth={12}
        style={{ pointerEvents: 'stroke' }}
      />
      <path
        d={pathData}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        className="transition-all duration-200"
      />
      <polygon
        points={arrowPoints.map(p => `${p.x},${p.y}`).join(' ')}
        fill={strokeColor}
        className="transition-all duration-200"
      />
      {isHighlighted && (
        <>
          <circle
            cx={midPoint.x}
            cy={midPoint.y}
            r={12}
            fill="#1e293b"
            stroke={baseColor}
            strokeWidth={1.5}
          />
          <text
            x={labelPosition.x}
            y={labelPosition.y + 4}
            textAnchor="middle"
            fontSize={10}
            fontWeight={600}
            fill={baseColor}
          >
            {getDependencyTypeName(dependency.type)}
          </text>
        </>
      )}
    </g>
  );
};

export default DependencyLine;
