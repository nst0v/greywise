import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SectionShell } from '@/components/brand/compositions';
import { SurfacePreview } from '@/components/features/SurfacePreview';

const labels = [
  { value: 'paper', label: 'Бумага' },
  { value: 'peach', label: 'Персик' },
  { value: 'olive', label: 'Олива' },
  { value: 'ink', label: 'Тушь' },
] as const;
const label = 'Поверхность';
const title = 'Образец';

describe('surface preview', () => {
  it('exposes a labeled native radio group with a single initial surface', () => {
    const markup = renderToStaticMarkup(
      <SurfacePreview labels={labels} label={label}>
        {title}
      </SurfacePreview>,
    );
    expect(markup).toContain(`<legend>${label}</legend>`);
    expect(markup.match(/type="radio"/gu)).toHaveLength(4);
    expect(markup.match(/checked=""/gu)).toHaveLength(1);
    expect(markup).toContain('data-preview-surface="paper"');
    for (const choice of labels) expect(markup).toContain(choice.label);
  });

  it('lets section content inherit the selected surface without adding a fixed palette', () => {
    const markup = renderToStaticMarkup(<SectionShell surface="inherit" title={title} />);
    expect(markup).toContain('surface-inherit');
    expect(markup).not.toContain('surface-paper');
  });
});
