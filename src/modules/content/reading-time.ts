import type { CollectionBeforeChangeHook } from 'payload';

export function richTextWords(value: unknown): number {
  if (!value || typeof value !== 'object') return 0;
  if (Array.isArray(value))
    return value.reduce<number>((total, node) => total + richTextWords(node), 0);
  const text: unknown = Reflect.get(value, 'text');
  if (typeof text === 'string') return text.trim().split(/\s+/u).filter(Boolean).length;
  const children: unknown = Reflect.get(value, 'children');
  const root: unknown = Reflect.get(value, 'root');
  return richTextWords(root ?? children);
}

export const updateReadingTime: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const body: unknown = data.body ?? originalDoc?.body;
  return { ...data, readingTime: Math.max(1, Math.ceil(richTextWords(body) / 200)) };
};
