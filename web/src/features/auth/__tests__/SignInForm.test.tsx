import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SignInForm } from '@/features/auth/SignInForm';
import { signIn } from '@/features/auth/SignInForm/actions';
import type { ISignInState } from '@/features/auth/SignInForm/types';
import type en from '@/i18n/messages/en.json';

vi.mock('@/features/auth/SignInForm/actions', () => ({ signIn: vi.fn() }));

const messages = {
  signIn: {
    email: 'Email',
    password: 'Password',
    submit: 'Sign in',
    errors: {
      emailRequired: 'Enter your email',
      passwordRequired: 'Enter your password',
      wrongDetails: 'The email or password is wrong.',
      tooManyAttempts: 'Too many attempts. Wait a minute and try again.',
      unavailable: 'Sign-in is unavailable right now.',
    },
  },
};

const emailField = () => screen.getByLabelText('Email');
const passwordField = () => screen.getByLabelText('Password');
const submitButton = () => screen.getByRole('button', { name: 'Sign in' });

function renderForm(children?: ReactNode) {
  render(
    <NextIntlClientProvider
      locale="en"
      messages={messages as unknown as typeof en}
    >
      <SignInForm>{children}</SignInForm>
    </NextIntlClientProvider>,
  );
}

function fillIn(email: string, password: string) {
  fireEvent.change(emailField(), { target: { value: email } });
  fireEvent.change(passwordField(), { target: { value: password } });
}

function answerWith(errors: ISignInState['errors'], email = 'admin@acme.test') {
  vi.mocked(signIn).mockImplementation(() =>
    Promise.resolve({ email, errors: { ...errors } }),
  );
}

function submittedFields() {
  return vi
    .mocked(signIn)
    .mock.calls.map(([, formData]) => Object.fromEntries(formData));
}

beforeEach(() => {
  vi.mocked(signIn).mockReset();
  answerWith({});
});

describe('SignInForm fields', () => {
  it('lets a password manager recognise the email and the password', () => {
    renderForm();

    expect(emailField()).toHaveAttribute('type', 'email');
    expect(emailField()).toHaveAttribute('autocomplete', 'username');
    expect(passwordField()).toHaveAttribute('type', 'password');
    expect(passwordField()).toHaveAttribute('autocomplete', 'current-password');
  });
});

describe('SignInForm submitting', () => {
  it('sends the typed values and the fields passed as children', async () => {
    renderForm(<input type="hidden" name="returnTo" value="/computers" />);
    fillIn('admin@acme.test', 'correct horse');

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(submittedFields()).toEqual([
        {
          email: 'admin@acme.test',
          password: 'correct horse',
          returnTo: '/computers',
        },
      ]),
    );
  });

  it("is not blocked by the browser's own validation", async () => {
    renderForm();
    fillIn('not an email', '');

    fireEvent.click(submitButton());

    await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
  });

  it('is busy and ignores a second click while the action is running', async () => {
    let finish: (state: ISignInState) => void = () => {};
    vi.mocked(signIn).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderForm();
    fillIn('admin@acme.test', 'correct horse');
    const button = submitButton();

    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'true'));
    fireEvent.click(button);
    // React queues a second submission until the first one ends.
    finish({ email: '', errors: {} });

    await waitFor(() =>
      expect(button).not.toHaveAttribute('aria-busy', 'true'),
    );
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});

describe('SignInForm after an error', () => {
  it('describes each field with its own error and focuses the first', async () => {
    answerWith({ email: 'emailRequired', password: 'passwordRequired' }, '');
    renderForm();

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(emailField()).toHaveAccessibleDescription('Enter your email'),
    );
    expect(emailField()).toHaveAttribute('aria-invalid', 'true');
    expect(passwordField()).toHaveAccessibleDescription('Enter your password');
    expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
    expect(emailField()).toHaveFocus();
  });

  it('marks and focuses only the password when only the password is missing', async () => {
    answerWith({ password: 'passwordRequired' });
    renderForm();
    fillIn('admin@acme.test', '');

    fireEvent.click(submitButton());

    await waitFor(() => expect(passwordField()).toHaveFocus());
    expect(passwordField()).toHaveAttribute('aria-invalid', 'true');
    expect(emailField()).not.toHaveAttribute('aria-invalid', 'true');
    expect(emailField()).not.toHaveAccessibleDescription();
  });

  it.each([
    ['wrongDetails', 'The email or password is wrong.'],
    ['tooManyAttempts', 'Too many attempts. Wait a minute and try again.'],
    ['unavailable', 'Sign-in is unavailable right now.'],
  ] as const)('announces the form error %s', async (form, text) => {
    answerWith({ form });
    renderForm();
    fillIn('admin@acme.test', 'wrong');

    fireEvent.click(submitButton());

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(text),
    );
  });

  it('keeps the email, empties the password, and focuses it, on every failed attempt', async () => {
    answerWith({ form: 'wrongDetails' });
    renderForm();

    for (const attempt of [1, 2]) {
      fillIn('admin@acme.test', `wrong ${attempt}`);
      submitButton().focus();
      fireEvent.click(submitButton());

      await waitFor(() => expect(passwordField()).toHaveFocus());
      expect(signIn).toHaveBeenCalledTimes(attempt);
      expect(emailField()).toHaveValue('admin@acme.test');
      expect(passwordField()).toHaveValue('');
    }
  });
});
