import { APIError } from 'payload';
import { z } from 'zod';

import { getAdminMessages } from '@/i18n/admin';

import type { CollectionBeforeValidateHook, Field } from 'payload';

const richText = z
  .object({
    root: z
      .object({
        type: z.literal('root'),
        children: z.array(z.object({ type: z.string() }).passthrough()),
      })
      .passthrough(),
  })
  .passthrough();
const id = z.union([z.number().int().positive(), z.string().min(1)]);
const relationship = z.union([
  id,
  z.object({ id }).passthrough(),
  z.object({ relationTo: z.string(), value: z.union([id, z.object({ id }).passthrough()]) }),
]);

export function fieldsWriteSchema(fields: Field[]): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    if (!('name' in field) || !field.name) continue;
    let rule: z.ZodType;
    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'email':
      case 'code': {
        let text = z.string();
        if ('maxLength' in field && field.maxLength) text = text.max(field.maxLength);
        if ('minLength' in field && field.minLength) text = text.min(field.minLength);
        rule = field.type === 'email' ? z.email() : text;
        if ('hasMany' in field && field.hasMany) rule = z.array(rule);
        break;
      }
      case 'number': {
        let numeric = z
          .number()
          .finite()
          .max(Number.MAX_SAFE_INTEGER)
          .min(-Number.MAX_SAFE_INTEGER);
        if (field.min !== undefined) numeric = numeric.min(field.min);
        if (field.max !== undefined) numeric = numeric.max(field.max);
        if (
          !['lat', 'lng', 'hotScore', 'x', 'y', 'durationSec', 'trimStart', 'trimEnd'].includes(
            field.name,
          )
        )
          numeric = numeric.int();
        rule = field.hasMany ? z.array(numeric) : numeric;
        break;
      }
      case 'select': {
        const values = field.options.map((option) =>
          typeof option === 'string' ? option : option.value,
        );
        rule = z.string().refine((value) => values.includes(value));
        if (field.hasMany) rule = z.array(rule);
        break;
      }
      case 'date':
        rule = z.union([z.iso.datetime({ offset: true }), z.date()]);
        break;
      case 'checkbox':
        rule = z.boolean();
        break;
      case 'relationship':
      case 'upload':
        rule = field.hasMany ? z.array(relationship) : relationship;
        break;
      case 'group':
        rule = fieldsWriteSchema(field.fields);
        break;
      case 'array':
        rule = z.array(fieldsWriteSchema(field.fields));
        break;
      case 'richText':
        rule = richText;
        break;
      case 'blocks': {
        const blocks = field.blocks.filter((block) => typeof block !== 'string');
        rule = z.array(
          z
            .object({ blockType: z.string() })
            .passthrough()
            .superRefine((entry, context) => {
              const block = blocks.find((candidate) => candidate.slug === entry.blockType);
              if (!block || !fieldsWriteSchema(block.fields).safeParse(entry).success)
                context.addIssue({ code: 'custom', message: 'invalid_block' });
            }),
        );
        break;
      }
      case 'json':
        rule = z.json();
        break;
      default:
        continue;
    }
    if ('localized' in field && field.localized)
      rule = z.union([rule, z.object({ ru: rule.nullish(), uk: rule.nullish() }).strict()]);
    shape[field.name] = rule.nullish();
  }
  return z.object(shape).passthrough();
}
export function validateWrite(fields: Field[]): CollectionBeforeValidateHook {
  const schema = fieldsWriteSchema(fields);
  return ({ data, req }) => {
    const parsed = schema.safeParse(data ?? {});
    if (!parsed.success) {
      const messages = getAdminMessages(req.i18n.language);
      throw new APIError(messages.schema.invalid, 400, parsed.error.issues);
    }
    return parsed.data;
  };
}
