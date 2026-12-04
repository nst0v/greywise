import { APIError } from 'payload';

import type { CollectionBeforeValidateHook, CheckboxField } from 'payload';

export const demoField: CheckboxField = {
  name: 'demo',
  type: 'checkbox',
  index: true,
  defaultValue: false,
  label: { ru: 'Вымышленная демозапись', uk: 'Вигаданий демонстраційний запис' },
  admin: { readOnly: true, position: 'sidebar' },
  access: { create: () => false, update: () => false },
};

export const protectDemoMarker: CollectionBeforeValidateHook = ({ data, originalDoc, req }) => {
  if (
    data?.demo !== undefined &&
    data.demo !== (originalDoc?.demo ?? false) &&
    req.context.demoSeed !== true
  )
    throw new APIError(
      req.i18n.language === 'uk'
        ? 'Позначку демонстраційного запису змінює лише команда наповнення.'
        : 'Флаг демозаписи меняет только команда наполнения.',
      403,
    );
  return data;
};
