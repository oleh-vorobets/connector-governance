export class WrongEnrollmentKeyError extends Error {
  constructor() {
    super('Wrong enrollment key');
  }
}

export class UnknownCredentialError extends Error {
  constructor() {
    super('Unknown credential');
  }
}

export class ComputerNotFoundError extends Error {
  constructor() {
    super('Computer not found');
  }
}
