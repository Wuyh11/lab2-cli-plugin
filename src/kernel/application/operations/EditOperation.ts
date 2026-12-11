import type { SvgDocument } from '../../domain/SvgDocument.js';

export abstract class EditOperation {
  abstract execute(document: SvgDocument): string;
}
