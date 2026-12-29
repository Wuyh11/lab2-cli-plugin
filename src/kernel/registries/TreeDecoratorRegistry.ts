import type { Shape } from '../domain/Shape.js';
import type { SvgDocument } from '../domain/SvgDocument.js';
import type { DocumentEvent, TreeDecorator } from '../extension-points/TreeDecorator.js';
import { DuplicateRegistrationError } from './DuplicateRegistrationError.js';

export interface DecoratorDiagnostic {
  readonly decoratorName: string;
  readonly hook: 'decorateRoot' | 'decorateShape' | 'onDocumentEvent';
  readonly reason: string;
  readonly tripped: boolean;
}

export class TreeDecoratorRegistry {
  private readonly decorators = new Map<string, TreeDecorator>();
  private readonly consecutiveFailures = new Map<string, number>();
  private readonly tripped = new Set<string>();
  private readonly diagnostics: DecoratorDiagnostic[] = [];

  constructor(private readonly maxConsecutiveFailures = 3) {
    if (!Number.isInteger(maxConsecutiveFailures) || maxConsecutiveFailures < 1) {
      throw new Error('maxConsecutiveFailures must be a positive integer');
    }
  }

  register(decorator: TreeDecorator): void {
    if (!decorator.name.trim()) throw new Error('invalid tree decorator name');
    if (this.decorators.has(decorator.name)) {
      throw new DuplicateRegistrationError('decorators', decorator.name);
    }
    this.decorators.set(decorator.name, decorator);
  }

  unregister(name: string): boolean {
    this.consecutiveFailures.delete(name);
    this.tripped.delete(name);
    return this.decorators.delete(name);
  }

  has(name: string): boolean { return this.decorators.has(name); }
  list(): readonly TreeDecorator[] { return [...this.decorators.values()]; }
  isTripped(name: string): boolean { return this.tripped.has(name); }
  getDiagnostics(): readonly DecoratorDiagnostic[] { return [...this.diagnostics]; }

  decorateRoot(document: SvgDocument): readonly string[] {
    const labels: string[] = [];
    for (const decorator of this.decorators.values()) {
      const hook = decorator.decorateRoot;
      if (!hook) continue;
      const label = this.invokeSafe(decorator, 'decorateRoot', () => hook.call(decorator, document))?.trim();
      if (label) labels.push(label);
    }
    return labels;
  }

  decorateShape(shape: Shape, document: SvgDocument): readonly string[] {
    const labels: string[] = [];
    const context = { document };
    for (const decorator of this.decorators.values()) {
      const hook = decorator.decorateShape;
      if (!hook) continue;
      const label = this.invokeSafe(decorator, 'decorateShape', () => hook.call(decorator, shape, context))?.trim();
      if (label) labels.push(label);
    }
    return labels;
  }

  notify(event: DocumentEvent): void {
    for (const decorator of this.decorators.values()) {
      const hook = decorator.onDocumentEvent;
      if (!hook) continue;
      this.invokeSafe(decorator, 'onDocumentEvent', () => hook.call(decorator, event));
    }
  }

  private invokeSafe<T>(
    decorator: TreeDecorator,
    hook: DecoratorDiagnostic['hook'],
    action: () => T,
  ): T | undefined {
    if (this.tripped.has(decorator.name)) return undefined;
    try {
      const result = action();
      this.consecutiveFailures.set(decorator.name, 0);
      return result;
    } catch (error) {
      const count = (this.consecutiveFailures.get(decorator.name) ?? 0) + 1;
      this.consecutiveFailures.set(decorator.name, count);
      const isNowTripped = count >= this.maxConsecutiveFailures;
      if (isNowTripped) this.tripped.add(decorator.name);
      this.diagnostics.push({
        decoratorName: decorator.name,
        hook,
        reason: error instanceof Error ? error.message : String(error),
        tripped: isNowTripped,
      });
      return undefined;
    }
  }
}
