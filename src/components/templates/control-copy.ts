import type { NamespacedTranslator } from '@/i18n/messages';

type Copy = NamespacedTranslator<'design'>;

export function getControlCopy(t: Copy) {
  return {
    notificationsOn: t('notificationsOn'),
    notificationsDisabled: t('notificationsDisabled'),
    consentChecked: t('consentChecked'),
    consentDisabled: t('consentDisabled'),
    forms: t('forms'),
    name: t('name'),
    nameHint: t('nameHint'),
    message: t('message'),
    messagePlaceholder: t('messagePlaceholder'),
    invalid: t('invalid'),
    validation: t('validation'),
    city: t('city'),
    cityPlaceholder: t('cityPlaceholder'),
    cityOption: t('cityOption'),
    notifications: t('notifications'),
    consent: t('consent'),
    focus: t('focus'),
    help: t('help'),
    openDialog: t('openDialog'),
    dialog: t('dialog'),
    dialogDescription: t('dialogDescription'),
    close: t('close'),
    script: t('script'),
    openSheet: t('openSheet'),
    sheet: t('sheet'),
    sheetDescription: t('sheetDescription'),
    showToast: t('showToast'),
    saved: t('saved'),
    savedDescription: t('savedDescription'),
    components: t('components'),
    all: t('all'),
    vip: t('vip'),
    unavailableDescription: t('unavailableDescription'),
    vipDescription: t('vipDescription'),
  };
}
