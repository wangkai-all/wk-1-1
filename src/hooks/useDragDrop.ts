import { useState, useCallback, useRef, useEffect } from 'react';
import { rafThrottle } from '../utils/math';

export interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  deltaX: number;
  deltaY: number;
}

export interface DragHandlers {
  onDragStart?: (e: React.MouseEvent | React.TouchEvent) => void;
  onDragMove?: (state: DragState) => void;
  onDragEnd?: (state: DragState) => void;
  minDelta?: number;
}

export function useDragDrop(handlers: DragHandlers = {}) {
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<DragState | null>(null);
  const hasStartedRef = useRef(false);

  const getEventCoordinates = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
    if ('touches' in e && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if ('clientX' in e) {
      return { x: e.clientX, y: e.clientY };
    }
    return { x: 0, y: 0 };
  };

  const throttledMove = useCallback(
    rafThrottle((state: DragState) => {
      handlers.onDragMove?.(state);
    }),
    [handlers.onDragMove]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (!dragStateRef.current || !isDragging) return;

      const { x, y } = getEventCoordinates(e);
      const state = dragStateRef.current;

      state.currentX = x;
      state.currentY = y;
      state.deltaX = x - state.startX;
      state.deltaY = y - state.startY;

      if (!hasStartedRef.current) {
        const minDelta = handlers.minDelta ?? 5;
        if (Math.abs(state.deltaX) >= minDelta || Math.abs(state.deltaY) >= minDelta) {
          hasStartedRef.current = true;
        }
      }

      if (hasStartedRef.current) {
        throttledMove({ ...state });
      }
    },
    [isDragging, handlers.minDelta, throttledMove]
  );

  const handleMouseUp = useCallback(
    (e: MouseEvent | TouchEvent) => {
      if (dragStateRef.current && hasStartedRef.current) {
        handlers.onDragEnd?.({ ...dragStateRef.current });
      }

      setIsDragging(false);
      dragStateRef.current = null;
      hasStartedRef.current = false;

      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleMouseMove);
      document.removeEventListener('touchend', handleMouseUp);
    },
    [handleMouseMove, handlers.onDragEnd]
  );

  const handleDragStart = useCallback(
    (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      e.stopPropagation();

      const { x, y } = getEventCoordinates(e);

      dragStateRef.current = {
        isDragging: true,
        startX: x,
        startY: y,
        currentX: x,
        currentY: y,
        deltaX: 0,
        deltaY: 0,
      };

      hasStartedRef.current = false;
      setIsDragging(true);

      handlers.onDragStart?.(e);

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleMouseMove, { passive: false });
      document.addEventListener('touchend', handleMouseUp);
    },
    [handleMouseMove, handleMouseUp, handlers.onDragStart]
  );

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleMouseMove);
      document.removeEventListener('touchend', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return {
    isDragging,
    handleDragStart,
  };
}

export interface ResizeState {
  isResizing: boolean;
  edge: 'left' | 'right' | null;
  startX: number;
  startWidth: number;
  startLeft: number;
  currentX: number;
  deltaX: number;
}

export interface ResizeHandlers {
  onResizeStart?: (edge: 'left' | 'right', e: React.MouseEvent) => void;
  onResizeMove?: (state: ResizeState) => void;
  onResizeEnd?: (state: ResizeState) => void;
  minWidth?: number;
}

export function useResize(handlers: ResizeHandlers = {}) {
  const [isResizing, setIsResizing] = useState(false);
  const resizeStateRef = useRef<ResizeState | null>(null);

  const handleMouseMove = useCallback(
    rafThrottle((e: MouseEvent) => {
      if (!resizeStateRef.current) return;

      const state = resizeStateRef.current;
      state.currentX = e.clientX;
      state.deltaX = e.clientX - state.startX;

      const minWidth = handlers.minWidth ?? 20;
      if (state.edge === 'right') {
        const newWidth = Math.max(minWidth, state.startWidth + state.deltaX);
        state.currentX = state.startX + (newWidth - state.startWidth);
        state.deltaX = newWidth - state.startWidth;
      } else if (state.edge === 'left') {
        const newWidth = Math.max(minWidth, state.startWidth - state.deltaX);
        const newLeft = state.startLeft + (state.startWidth - newWidth);
        state.currentX = newLeft;
        state.deltaX = state.startLeft - newLeft;
      }

      handlers.onResizeMove?.({ ...state });
    }),
    [handlers.onResizeMove, handlers.minWidth]
  );

  const handleMouseUp = useCallback(
    (e: MouseEvent) => {
      if (resizeStateRef.current) {
        handlers.onResizeEnd?.({ ...resizeStateRef.current });
      }

      setIsResizing(false);
      resizeStateRef.current = null;

      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    },
    [handleMouseMove, handlers.onResizeEnd]
  );

  const handleResizeStart = useCallback(
    (edge: 'left' | 'right', initialRect: { left: number; width: number }) =>
      (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        resizeStateRef.current = {
          isResizing: true,
          edge,
          startX: e.clientX,
          startWidth: initialRect.width,
          startLeft: initialRect.left,
          currentX: e.clientX,
          deltaX: 0,
        };

        setIsResizing(true);
        handlers.onResizeStart?.(edge, e);

        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      },
    [handleMouseMove, handleMouseUp, handlers.onResizeStart]
  );

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  return {
    isResizing,
    handleResizeStart,
  };
}
