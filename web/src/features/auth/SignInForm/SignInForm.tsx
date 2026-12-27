'use client';

import { useTranslations } from 'next-intl';
import { type SubmitEvent, useActionState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { TextField } from '@/components/ui/TextField';
import { signIn } from './actions';
import type { ISignInFormProps, ISignInState } from './types';

const initialState: ISignInState = { email: '', errors: {} };

export function SignInForm({ children }: ISignInFormProps) {
  const t = useTranslations('signIn');
  const [state, action, pending] = useActionState(signIn, initialState);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const { errors } = state;

  useEffect(() => {
    if (state.errors.email) emailRef.current?.focus();
    else if (state.errors.password || state.errors.form)
      passwordRef.current?.focus();
  }, [state]);

  // React would queue a second submission, and it counts against the limit.
  const ignoreWhilePending = (event: SubmitEvent) => {
    if (pending) event.preventDefault();
  };

  return (
    <form
      action={action}
      onSubmit={ignoreWhilePending}
      noValidate
      className="flex flex-col gap-6"
    >
      {children}
      {errors.form && <Notice>{t(`errors.${errors.form}`)}</Notice>}
      <TextField
        ref={emailRef}
        label={t('email')}
        name="email"
        type="email"
        autoComplete="username"
        defaultValue={state.email}
        error={errors.email && t(`errors.${errors.email}`)}
      />
      <TextField
        ref={passwordRef}
        label={t('password')}
        name="password"
        type="password"
        autoComplete="current-password"
        error={errors.password && t(`errors.${errors.password}`)}
      />
      <Button
        type="submit"
        pending={pending}
        className="min-h-11 self-start px-6"
      >
        {t('submit')}
      </Button>
    </form>
  );
}
