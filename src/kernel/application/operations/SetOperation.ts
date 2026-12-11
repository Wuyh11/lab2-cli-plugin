import type { SvgDocument } from '../../domain/SvgDocument.js';
import type { AttributeHandlerRegistry } from '../../registries/AttributeHandlerRegistry.js';
import { EditOperation } from './EditOperation.js';

export class SetOperation extends EditOperation {
  constructor(
    private readonly attributeHandlers: AttributeHandlerRegistry,
    private readonly id: string,
    private readonly attribute: string,
    private readonly value: string,
  ) { super(); }

  execute(document: SvgDocument): string {
    const shape = document.find(this.id);
    const context = { document, shape };
    const matched = this.attributeHandlers.resolve(this.id, this.attribute, context);
    if (matched.length > 0) {
      let customMessage: string | undefined;
      for (const handler of matched) {
        const result = handler.apply(this.id, this.attribute, this.value, context);
        if (typeof result === 'string' && result.length > 0) customMessage = result;
      }
      return customMessage ?? `${shape.kind}#${shape.id} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
    }
    shape.set(this.attribute, this.value);
    return `${shape.tag}#${shape.id} updated: ${this.attribute}=${JSON.stringify(this.value)}`;
  }
}
