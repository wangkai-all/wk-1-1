import { useEffect, useCallback } from 'react';

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  handler: (e: KeyboardEvent) => void;
  preventDefault?: boolean;
  enabled?: boolean;
}

export function useKeyboardShortcuts(shortcuts: ShortcutConfig[], enabled = true) {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!enabled) return;

      for (const shortcut of shortcuts) {
        if (shortcut.enabled === false) continue;

        const keyMatch = e.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = shortcut.ctrl ? e.ctrlKey || e.metaKey : !e.ctrlKey && !e.metaKey;
        const shiftMatch = shortcut.shift ? e.shiftKey : !e.shiftKey;
        const altMatch = shortcut.alt ? e.altKey : !e.altKey;
        const metaMatch = shortcut.meta ? e.metaKey : !e.metaKey;

        if (keyMatch && ctrlMatch && shiftMatch && altMatch && metaMatch) {
          if (shortcut.preventDefault !== false) {
            e.preventDefault();
          }
          shortcut.handler(e);
          break;
        }
      }
    },
    [shortcuts, enabled]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);
}

export function formatShortcut(shortcut: ShortcutConfig): string {
  const parts: string[] = [];

  if (shortcut.ctrl || shortcut.meta) parts.push('Ctrl');
  if (shortcut.shift) parts.push('Shift');
  if (shortcut.alt) parts.push('Alt');
  parts.push(shortcut.key.toUpperCase());

  return parts.join('+');
}

export const defaultGanttShortcuts = (actions: {
  undo: () => void;
  redo: () => void;
  addTask: () => void;
  deleteTask: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  selectAll: () => void;
  save: () => void;
}): ShortcutConfig[] => [
  { key: 'z', ctrl: true, handler: actions.undo },
  { key: 'y', ctrl: true, handler: actions.redo },
  { key: 'z', ctrl: true, shift: true, handler: actions.redo },
  { key: 'n', ctrl: true, handler: actions.addTask },
  { key: 'delete', handler: actions.deleteTask },
  { key: 'backspace', handler: actions.deleteTask },
  { key: '=', ctrl: true, handler: actions.zoomIn },
  { key: '-', ctrl: true, handler: actions.zoomOut },
  { key: 'a', ctrl: true, handler: actions.selectAll },
  { key: 's', ctrl: true, handler: actions.save },
];
