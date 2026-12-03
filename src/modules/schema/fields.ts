import { lexicalEditor } from '@payloadcms/richtext-lexical';

import { label } from './constants';

import type { Label } from './constants';
import type {
  ArrayField,
  CheckboxField,
  DateField,
  Field,
  GroupField,
  JSONField,
  NumberField,
  RelationshipField,
  RichTextField,
  SelectField,
  TextareaField,
  TextField,
} from 'payload';

const text = (name: string, labels: Label, options: Partial<TextField> = {}): TextField =>
  ({ type: 'text', name, label: label(labels), index: true, ...options }) as TextField;
const number = (name: string, labels: Label, options: Partial<NumberField> = {}): NumberField =>
  ({ type: 'number', name, label: label(labels), index: true, ...options }) as NumberField;
const select = (
  name: string,
  labels: Label,
  values: readonly string[],
  options: Partial<SelectField> = {},
): SelectField =>
  ({
    type: 'select',
    name,
    label: label(labels),
    index: true,
    options: values.map((value) => ({ value, label: { ru: value, uk: value } })),
    ...options,
  }) as SelectField;
const rel = (
  name: string,
  labels: Label,
  relationTo: string | string[],
  options: Partial<RelationshipField> = {},
): RelationshipField =>
  ({
    type: 'relationship',
    name,
    label: label(labels),
    index: true,
    relationTo,
    ...options,
  }) as RelationshipField;
export const f = {
  text,
  number,
  select,
  rel,
  textarea: (name: string, labels: Label, options: Partial<TextareaField> = {}): TextareaField => ({
    type: 'textarea',
    name,
    label: label(labels),
    ...options,
  }),
  date: (name: string, labels: Label, options: Partial<DateField> = {}): DateField => ({
    type: 'date',
    name,
    label: label(labels),
    index: true,
    ...options,
  }),
  checkbox: (name: string, labels: Label, options: Partial<CheckboxField> = {}): CheckboxField => ({
    type: 'checkbox',
    name,
    label: label(labels),
    index: true,
    defaultValue: false,
    ...options,
  }),
  json: (name: string, labels: Label, options: Partial<JSONField> = {}): JSONField => ({
    type: 'json',
    name,
    label: label(labels),
    ...options,
  }),
  rich: (name: string, labels: Label, options: Partial<RichTextField> = {}): RichTextField => ({
    type: 'richText',
    name,
    label: label(labels),
    editor: lexicalEditor(),
    ...options,
  }),
  array: (
    name: string,
    labels: Label,
    fields: Field[],
    options: Partial<ArrayField> = {},
  ): ArrayField => ({
    type: 'array',
    name,
    label: label(labels),
    labels: { singular: label(labels), plural: label(labels) },
    fields,
    ...options,
  }),
  group: (
    name: string,
    labels: Label,
    fields: Field[],
    options: Partial<GroupField> = {},
  ): GroupField => ({ type: 'group', name, label: label(labels), fields, ...options }),
  counter: (name: string, labels: Label): NumberField =>
    number(name, labels, {
      min: 0,
      defaultValue: 0,
      admin: { readOnly: true },
      access: { create: () => false, update: () => false },
      custom: { counter: true },
    }),
  slug: (): TextField =>
    text('slug', ['Адрес', 'Адреса'], { localized: true, unique: true, required: true }),
  title: (): TextField =>
    text('title', ['Название', 'Назва'], { localized: true, required: true, maxLength: 200 }),
};
