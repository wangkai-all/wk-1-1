import { deepClone, isEqual } from '../utils/math';

export interface Command {
  id: string;
  name: string;
  execute: () => void;
  undo: () => void;
  redo: () => void;
}

export interface CommandStackOptions {
  maxSize?: number;
  onChange?: () => void;
}

export class CommandStack {
  private stack: Command[] = [];
  private currentIndex = -1;
  private maxSize: number;
  private onChange?: () => void;
  private isExecuting = false;
  private batchGroup: Command[] | null = null;

  constructor(options: CommandStackOptions = {}) {
    this.maxSize = options.maxSize || 100;
    this.onChange = options.onChange;
  }

  execute(command: Command): void {
    if (this.isExecuting) {
      throw new Error('Cannot execute command while another command is executing');
    }

    this.isExecuting = true;

    try {
      command.execute();

      if (this.batchGroup) {
        this.batchGroup.push(command);
      } else {
        this.commitCommand(command);
      }
    } finally {
      this.isExecuting = false;
    }
  }

  private commitCommand(command: Command): void {
    if (this.currentIndex < this.stack.length - 1) {
      this.stack = this.stack.slice(0, this.currentIndex + 1);
    }

    this.stack.push(command);
    this.currentIndex = this.stack.length - 1;

    if (this.stack.length > this.maxSize) {
      const overflow = this.stack.length - this.maxSize;
      this.stack = this.stack.slice(overflow);
      this.currentIndex -= overflow;
    }

    this.notifyChange();
  }

  undo(): void {
    if (!this.canUndo()) return;

    this.isExecuting = true;
    try {
      const command = this.stack[this.currentIndex];
      command.undo();
      this.currentIndex--;
      this.notifyChange();
    } finally {
      this.isExecuting = false;
    }
  }

  redo(): void {
    if (!this.canRedo()) return;

    this.isExecuting = true;
    try {
      this.currentIndex++;
      const command = this.stack[this.currentIndex];
      command.redo();
      this.notifyChange();
    } finally {
      this.isExecuting = false;
    }
  }

  canUndo(): boolean {
    return this.currentIndex >= 0 && !this.isExecuting && !this.batchGroup;
  }

  canRedo(): boolean {
    return this.currentIndex < this.stack.length - 1 && !this.isExecuting && !this.batchGroup;
  }

  beginBatch(): void {
    if (this.batchGroup) {
      throw new Error('Already in a batch');
    }
    this.batchGroup = [];
  }

  endBatch(name?: string): void {
    if (!this.batchGroup) {
      throw new Error('Not in a batch');
    }

    const group = this.batchGroup;
    this.batchGroup = null;

    if (group.length === 0) return;

    const batchCommand: Command = {
      id: `batch_${Date.now()}`,
      name: name || `Batch (${group.length} commands)`,
      execute: () => {
        group.forEach((cmd) => cmd.execute());
      },
      undo: () => {
        for (let i = group.length - 1; i >= 0; i--) {
          group[i].undo();
        }
      },
      redo: () => {
        group.forEach((cmd) => cmd.redo());
      },
    };

    this.commitCommand(batchCommand);
  }

  cancelBatch(): void {
    if (this.batchGroup) {
      for (let i = this.batchGroup.length - 1; i >= 0; i--) {
        this.batchGroup[i].undo();
      }
    }
    this.batchGroup = null;
  }

  clear(): void {
    this.stack = [];
    this.currentIndex = -1;
    this.batchGroup = null;
    this.notifyChange();
  }

  getStack(): Command[] {
    return [...this.stack];
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  getUndoCount(): number {
    return this.currentIndex + 1;
  }

  getRedoCount(): number {
    return this.stack.length - this.currentIndex - 1;
  }

  getUndoName(): string | null {
    if (!this.canUndo()) return null;
    return this.stack[this.currentIndex].name;
  }

  getRedoName(): string | null {
    if (!this.canRedo()) return null;
    return this.stack[this.currentIndex + 1].name;
  }

  private notifyChange(): void {
    if (this.onChange) {
      this.onChange();
    }
  }

  setOnChange(callback: (() => void) | undefined): void {
    this.onChange = callback;
  }
}

export function createUpdateCommand<T>(
  target: T,
  updates: Partial<T>,
  applyUpdates: (target: T, updates: Partial<T>) => void,
  name: string = 'Update'
): Command {
  const previousValues: Partial<T> = {};
  Object.keys(updates).forEach((key) => {
    const k = key as keyof T;
    previousValues[k] = deepClone(target[k]);
  });

  const newValues = deepClone(updates);

  return {
    id: `update_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    name,
    execute: () => {
      applyUpdates(target, newValues);
    },
    undo: () => {
      applyUpdates(target, previousValues);
    },
    redo: () => {
      applyUpdates(target, newValues);
    },
  };
}

export function createPropertyCommand<T, K extends keyof T>(
  target: T,
  property: K,
  newValue: T[K],
  applyUpdate: (target: T, property: K, value: T[K]) => void,
  name?: string
): Command {
  const oldValue = deepClone(target[property]);
  const valueToSet = deepClone(newValue);

  return {
    id: `prop_${String(property)}_${Date.now()}`,
    name: name || `Update ${String(property)}`,
    execute: () => {
      applyUpdate(target, property, valueToSet);
    },
    undo: () => {
      applyUpdate(target, property, oldValue);
    },
    redo: () => {
      applyUpdate(target, property, valueToSet);
    },
  };
}

export interface CreateCommandOptions<T> {
  create: () => T;
  destroy: (item: T) => void;
  name?: string;
}

export function createAddCommand<T>(options: CreateCommandOptions<T>): { command: Command; getItem: () => T | null } {
  let item: T | null = null;

  return {
    getItem: () => item,
    command: {
      id: `add_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      name: options.name || 'Add item',
      execute: () => {
        item = options.create();
      },
      undo: () => {
        if (item) {
          options.destroy(item);
        }
      },
      redo: () => {
        if (item) {
          options.create();
        }
      },
    },
  };
}

export interface DeleteCommandOptions<T> {
  item: T;
  destroy: (item: T) => void;
  restore: (item: T) => void;
  name?: string;
}

export function createDeleteCommand<T>(options: DeleteCommandOptions<T>): Command {
  const itemCopy = deepClone(options.item);

  return {
    id: `delete_${Date.now()}`,
    name: options.name || 'Delete item',
    execute: () => {
      options.destroy(options.item);
    },
    undo: () => {
      options.restore(itemCopy);
    },
    redo: () => {
      options.destroy(options.item);
    },
  };
}

export interface MutableState<T> {
  getState: () => T;
  setState: (state: T) => void;
}

export function createStateUpdateCommand<T>(
  state: MutableState<T>,
  updates: Partial<T>,
  name: string = 'Update state'
): Command {
  const currentState = state.getState();
  const previousState = deepClone(currentState);
  const newState = deepClone({ ...currentState, ...updates });

  return {
    id: `state_${Date.now()}`,
    name,
    execute: () => {
      state.setState(newState);
    },
    undo: () => {
      state.setState(previousState);
    },
    redo: () => {
      state.setState(newState);
    },
  };
}
