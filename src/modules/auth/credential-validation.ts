import { emailSchema, passwordSchema } from './registration-schema';

import type { RegistrationErrors } from './registration-validation';

export function validateCredentials(
  mode: 'login' | 'forgot' | 'reset' | 'verify',
  email: string,
  password: string,
) {
  const errors: Pick<RegistrationErrors, 'email' | 'password'> = {};
  if ((mode === 'login' || mode === 'forgot') && !emailSchema.safeParse(email).success)
    errors.email = email ? 'invalidEmail' : 'errors.emailRequired';
  if ((mode === 'login' || mode === 'reset') && !password)
    errors.password = 'errors.passwordRequired';
  else if (mode === 'reset' && !passwordSchema.safeParse(password).success)
    errors.password = 'errors.passwordLength';
  return errors;
}
