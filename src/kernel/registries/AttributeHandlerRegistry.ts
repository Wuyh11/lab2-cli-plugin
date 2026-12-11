import type {
  AttributeConflictPolicy,
  AttributeHandler,
  AttributeHandlerContext,
} from '../extension-points/AttributeHandler.js';
import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';

export class AttributeHandlerRegistry {
  private readonly handlers = new Map<string, AttributeHandler>();

  constructor(private readonly conflictPolicy: AttributeConflictPolicy = 'priority') {}

  register(handler: AttributeHandler): void {
    if (!handler.name.trim()) throw new Error('invalid attribute handler name');
    if (this.handlers.has(handler.name)) {
      throw new DuplicateRegistrationError('attributes', handler.name);
    }
    this.handlers.set(handler.name, handler);
  }

  unregister(name: string): boolean {
    return this.handlers.delete(name);
  }

  has(name: string): boolean {
    return this.handlers.has(name);
  }

  list(): readonly AttributeHandler[] {
    return [...this.handlers.values()];
  }

  resolve(shapeId: string, attr: string, context: AttributeHandlerContext): readonly AttributeHandler[] {
    const matched: AttributeHandler[] = [];
    for (const handler of this.handlers.values()) {
      if (handler.handles(shapeId, attr, context)) matched.push(handler);
    }
    if (matched.length <= 1) return matched;
    if (this.conflictPolicy === 'reject') {
      const names = matched.map(item => item.name).join(', ');
      throw new Error(`conflicting attribute handlers for ${shapeId}.${attr}: ${names}`);
    }
    if (this.conflictPolicy === 'chain') {
      return [...matched].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    }
    const sorted = [...matched].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
    const topPriority = sorted[0]!.priority ?? 0;
    const tied = sorted.filter(item => (item.priority ?? 0) === topPriority);
    if (tied.length > 1) {
      const names = tied.map(item => item.name).join(', ');
      throw new Error(`ambiguous attribute handler conflict for ${shapeId}.${attr}: ${names}`);
    }
    return [sorted[0]!];
  }
}
