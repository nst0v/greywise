import { isTechnicalTextPath } from './admin-data';

import type { Field } from 'payload';

const component = '/components/admin/TextCheck#TextCheck';

export function withTextChecks(fields: Field[], inherited = false): Field[] {
  return fields.map((field): Field => {
    const localized = inherited || ('localized' in field && field.localized === true);
    if (field.type === 'tabs')
      return {
        ...field,
        tabs: field.tabs.map((tab) => ({
          ...tab,
          fields: withTextChecks(
            tab.fields,
            localized || ('localized' in tab && tab.localized === true),
          ),
        })),
      };
    if (field.type === 'blocks')
      return {
        ...field,
        blocks: field.blocks.map((block) =>
          typeof block === 'string'
            ? block
            : { ...block, fields: withTextChecks(block.fields, localized) },
        ),
      };
    if ('fields' in field) return { ...field, fields: withTextChecks(field.fields, localized) };
    if (
      localized &&
      'name' in field &&
      !isTechnicalTextPath(field.name) &&
      (field.type === 'text' || field.type === 'textarea' || field.type === 'richText')
    )
      return {
        ...field,
        admin: {
          ...field.admin,
          components: {
            ...field.admin?.components,
            afterInput: [...(field.admin?.components?.afterInput ?? []), component],
          },
        },
      } as Field;
    return field;
  });
}
