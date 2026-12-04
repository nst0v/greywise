import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

import { JobJsonField } from '@/components/admin/JobJsonField';

const state = vi.hoisted(() => ({ value: undefined as unknown }));
vi.mock('@payloadcms/ui', () => ({
  useField: () => ({ value: state.value }),
  FieldLabel: ({ label }: { label: string }) => <span>{label}</span>,
}));
const field = { name: 'error', label: 'Помилка', type: 'json' } as const;
const path = 'log.0.error';

it('renders a complete long error with an accessible label and no editing controls', () => {
  const marker = 'failure-end';
  const longMessage = `${'x'.repeat(2000)} ${marker} <script>unsafe</script>`;
  state.value = { name: 'ReviewError', message: longMessage };
  const markup = renderToStaticMarkup(<JobJsonField field={field} path={path} />);
  expect(markup).toContain(field.label);
  expect(markup).toContain('aria-labelledby="field-log__0__error-label"');
  expect(markup).toContain('id="field-log__0__error"');
  expect(markup).toContain('x'.repeat(2000));
  expect(markup).toContain(marker);
  expect(markup).toContain('&lt;script&gt;');
  expect(markup).not.toContain('<script>');
  expect(markup).not.toMatch(/<(?:input|textarea|button)\b/u);
});

it.each([null, undefined])('renders absent JSON safely as %s', (value) => {
  state.value = value;
  expect(renderToStaticMarkup(<JobJsonField field={field} path={path} />)).toContain('>null</pre>');
});
