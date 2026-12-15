import type { NamespacedTranslator } from '@/i18n/messages';
import type { RegistrationMessage } from '@/modules/auth/registration-validation';

export function fieldError(t: NamespacedTranslator<'auth'>, key?: RegistrationMessage) {
  switch (key) {
    case 'errors.emailRequired':
      return t('errors.emailRequired');
    case 'errors.nicknameRequired':
      return t('errors.nicknameRequired');
    case 'errors.birthDateRequired':
      return t('errors.birthDateRequired');
    case 'errors.passwordRequired':
      return t('errors.passwordRequired');
    case 'errors.passwordLength':
      return t('errors.passwordLength');
    case 'errors.passwordConfirmRequired':
      return t('errors.passwordConfirmRequired');
    case 'errors.consentPdRequired':
      return t('errors.consentPdRequired');
    case 'errors.consentRulesRequired':
      return t('errors.consentRulesRequired');
    case 'errors.codeRequired':
      return t('errors.codeRequired');
    case 'errors.codeFormat':
      return t('errors.codeFormat');
    default:
      return key ? t(key) : undefined;
  }
}

export function focusInvalidField(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const field = form?.querySelector<HTMLElement>('[aria-invalid="true"]:not(:disabled)');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}
