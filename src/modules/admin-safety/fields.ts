import type { Field } from 'payload';

const privateAccess = { read: () => false, create: () => false, update: () => false };
export const secondFactorFields: Field[] = [
  {
    name: 'totpSecret',
    type: 'text',
    hidden: true,
    access: privateAccess,
    label: { ru: 'Ключ второго фактора', uk: 'Ключ другого фактора' },
  },
  {
    name: 'totpEnabled',
    type: 'checkbox',
    defaultValue: false,
    access: privateAccess,
    admin: { hidden: true },
    label: { ru: 'Второй фактор включён', uk: 'Другий фактор увімкнено' },
  },
  {
    name: 'totpLastCounter',
    type: 'number',
    hidden: true,
    access: privateAccess,
    label: { ru: 'Последний код', uk: 'Останній код' },
  },
  {
    name: 'totpRecoveryHashes',
    type: 'json',
    hidden: true,
    access: privateAccess,
    label: { ru: 'Резервные коды', uk: 'Резервні коди' },
  },
];
