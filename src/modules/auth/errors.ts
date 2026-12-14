export type AuthErrorCode =
  | 'secondFactorRequired'
  | 'validation'
  | 'rulesRequired'
  | 'nicknameTaken'
  | 'invalidNickname'
  | 'invalidInstagram'
  | 'passwordMismatch'
  | 'invalidBirthDate'
  | 'tooYoung'
  | 'credentials'
  | 'invalidCode'
  | 'alreadyRegistered'
  | 'unverified'
  | 'breachedPassword'
  | 'unavailable'
  | 'rateLimit'
  | 'invalidTelegram'
  | 'providerConflict'
  | 'lastLoginMethod'
  | 'forbidden'
  | 'expired';

export class AuthError extends Error {
  constructor(
    public readonly code: AuthErrorCode,
    public readonly status = 400,
  ) {
    super(code);
    this.name = 'AuthError';
  }
}
