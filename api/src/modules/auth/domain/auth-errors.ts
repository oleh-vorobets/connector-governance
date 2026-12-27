export class InvalidCredentialsError extends Error {
  constructor() {
    super('Wrong email or password');
    this.name = 'InvalidCredentialsError';
  }
}

export class InvalidSessionError extends Error {
  constructor() {
    super('The session is over');
    this.name = 'InvalidSessionError';
  }
}

export class NotAuthenticatedError extends Error {
  constructor() {
    super('Sign in first');
    this.name = 'NotAuthenticatedError';
  }
}

export class InvalidEmailError extends Error {
  constructor() {
    super('This is not an email address');
    this.name = 'InvalidEmailError';
  }
}

export class PasswordTooShortError extends Error {
  constructor(minLength: number) {
    super(`The password needs at least ${minLength} characters`);
    this.name = 'PasswordTooShortError';
  }
}
