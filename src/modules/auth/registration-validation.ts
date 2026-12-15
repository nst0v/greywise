import { z } from 'zod';

import { registrationCodeSchema, registrationFields } from './registration-schema';

import type { authSchemas } from './schema';

export type RegistrationDetails = Omit<
  z.input<typeof authSchemas.register>,
  'consentPd' | 'consentRules' | 'gender'
> & {
  consentPd: boolean;
  consentRules: boolean;
  gender?: string;
};

export type RegistrationField = keyof typeof registrationFields.shape | 'code';
export type RegistrationMessage =
  | 'errors.emailRequired'
  | 'invalidEmail'
  | 'errors.nicknameRequired'
  | 'errors.invalidNickname'
  | 'errors.nicknameTaken'
  | 'errors.birthDateRequired'
  | 'errors.invalidBirthDate'
  | 'errors.tooYoung'
  | 'errors.passwordRequired'
  | 'errors.passwordLength'
  | 'errors.breachedPassword'
  | 'errors.passwordConfirmRequired'
  | 'errors.passwordMismatch'
  | 'errors.invalidInstagram'
  | 'errors.consentPdRequired'
  | 'errors.consentRulesRequired'
  | 'errors.codeRequired'
  | 'errors.codeFormat'
  | 'errors.invalidCode';
export type RegistrationErrors = Partial<Record<RegistrationField, RegistrationMessage>>;

export function validateRegistration(details: RegistrationDetails): RegistrationErrors {
  const parsed = registrationFields.safeParse(details);
  if (parsed.success) return {};
  const { fieldErrors } = z.flattenError(parsed.error);
  const errors: RegistrationErrors = {};
  if (fieldErrors.email)
    errors.email = details.email.trim() ? 'invalidEmail' : 'errors.emailRequired';
  if (fieldErrors.nickname)
    errors.nickname = details.nickname.trim()
      ? 'errors.invalidNickname'
      : 'errors.nicknameRequired';
  if (fieldErrors.birthDate) {
    if (!details.birthDate) errors.birthDate = 'errors.birthDateRequired';
    else
      errors.birthDate =
        fieldErrors.birthDate[0] === 'tooYoung' ? 'errors.tooYoung' : 'errors.invalidBirthDate';
  }
  if (fieldErrors.password)
    errors.password = details.password ? 'errors.passwordLength' : 'errors.passwordRequired';
  if (fieldErrors.passwordConfirm)
    errors.passwordConfirm = details.passwordConfirm
      ? 'errors.passwordMismatch'
      : 'errors.passwordConfirmRequired';
  if (fieldErrors.instagram) errors.instagram = 'errors.invalidInstagram';
  if (fieldErrors.consentPd) errors.consentPd = 'errors.consentPdRequired';
  if (fieldErrors.consentRules) errors.consentRules = 'errors.consentRulesRequired';
  return errors;
}

export function validateRegistrationCode(code: string): RegistrationErrors {
  if (registrationCodeSchema.safeParse(code).success) return {};
  return { code: code ? 'errors.codeFormat' : 'errors.codeRequired' };
}

export function registrationServerError(code: string): RegistrationErrors | undefined {
  switch (code) {
    case 'nicknameTaken':
    case 'invalidNickname':
      return { nickname: `errors.${code}` };
    case 'invalidBirthDate':
    case 'tooYoung':
      return { birthDate: `errors.${code}` };
    case 'invalidInstagram':
      return { instagram: 'errors.invalidInstagram' };
    case 'breachedPassword':
      return { password: 'errors.breachedPassword' };
    case 'passwordMismatch':
      return { passwordConfirm: 'errors.passwordMismatch' };
    case 'invalidCode':
      return { code: 'errors.invalidCode' };
  }
}
