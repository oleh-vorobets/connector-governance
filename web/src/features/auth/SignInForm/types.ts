import type { ReactNode } from 'react';

/** Errors are keys of `signIn.errors` in the messages. */
export interface ISignInState {
  email: string;
  errors: {
    email?: 'emailRequired';
    password?: 'passwordRequired';
    form?: 'wrongDetails' | 'tooManyAttempts' | 'unavailable';
  };
}

export interface ISignInFormProps {
  /** Hidden fields, such as `returnTo`. */
  children?: ReactNode;
}
