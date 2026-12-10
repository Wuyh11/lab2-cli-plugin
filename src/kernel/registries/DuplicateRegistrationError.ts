export type RegistrationCategory = 'shapes' | 'commands' | 'decorators' | 'attributes';

export class DuplicateRegistrationError extends Error {
  constructor(
    readonly category: RegistrationCategory,
    readonly registrationName: string,
  ) {
    super(`duplicate registration: ${category}/${registrationName}`);
    this.name = 'DuplicateRegistrationError';
  }
}
