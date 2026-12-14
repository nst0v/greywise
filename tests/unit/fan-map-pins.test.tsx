import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { MapPins } from '@/components/features/fan-map/MapPins';
import { pinColors } from '@/modules/fan-map/schema';

import badges from '../../messages/ru/badges.json';

import type { Group } from '@/modules/fan-map/atlas';

function markers(groups: Group[], atLimit: boolean, onEdit?: () => void) {
  const size = atLimit ? 65536 : 390;
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ru" messages={{ badges }} timeZone="UTC">
      <MapPins
        groups={groups}
        atLimit={atLimit}
        view={{ x: 0.5, y: 0.5, zoom: size / 390 }}
        bounds={{ width: 390, height: 355 }}
        size={{ width: size, height: size }}
        explore={vi.fn()}
        onEdit={onEdit}
      />
    </NextIntlClientProvider>,
  );
}

describe('fan map markers', () => {
  const shared: Group = { x: 0.5, y: 0.5, count: 8, colors: [...pinColors] };
  it('keeps a group compact and lets the visitor zoom into it', () => {
    const html = markers([shared], false);
    expect(html).toContain('data-cluster="true"');
    expect(html).toContain('>8</span>');
    expect(html.match(/<svg/gu)).toHaveLength(1);
  });

  it('shows all colors at a shared location once further zooming is impossible', () => {
    const html = markers([shared], true);
    expect(html).not.toContain('<button');
    expect(html).toContain('role="img"');
    for (const color of pinColors) expect(html).toContain(`var(--color-pin-${color})`);
  });

  it('keeps the viewer’s own color when someone else chose the same point', () => {
    const html = markers([{ ...shared, colors: ['teal', 'violet'], own: true }], false);
    expect(html).toContain('data-own-pin=""');
    expect(html).toContain('var(--color-pin-teal)');
    expect(html).toContain('>8</span>');
    expect(html.match(/<svg/gu)).toHaveLength(1);
  });

  it.each([false, true])(
    'opens the editor on a personal group even at zoom limit %s',
    (atLimit) => {
      const html = markers([{ ...shared, own: true }], atLimit, vi.fn());
      expect(html).toContain('aria-haspopup="dialog"');
      expect(html).toContain(badges.atlas.move);
      expect(html).not.toContain('data-cluster');
    },
  );

  it('keeps the editor preview inert and zooms on another participant', () => {
    const single = { ...shared, count: 1, colors: [pinColors[0]] };
    expect(markers([{ ...single, own: true }], false)).not.toContain('<button');
    expect(markers([single], false)).toContain(badges.atlas.explore);
    expect(markers([single], true)).not.toContain('<button');
  });

  it('bounds a marker by the remaining space at the date line', () => {
    const html = markers([{ ...shared, x: 1, count: 1, colors: ['blue'] }], false);
    expect(html).toContain('left:100%');
    expect(html).toContain('--pin-end:0');
  });
});
