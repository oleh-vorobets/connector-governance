const text = (formData: FormData, name: string): string => {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
};

/** Reads the sign-in form. Errors are keys of `signIn.errors` in the messages. */
export function readSignIn(formData: FormData) {
  const email = text(formData, 'email').trim();
  const password = text(formData, 'password');
  const errors = {
    ...(!email && { email: 'emailRequired' as const }),
    ...(!password && { password: 'passwordRequired' as const }),
  };

  return {
    email,
    password,
    returnTo: text(formData, 'returnTo'),
    errors: email && password ? undefined : errors,
  };
}
