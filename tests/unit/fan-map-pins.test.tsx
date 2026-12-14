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

        onRead={vi.fn()}
        onEdit={onEdit}
      />
    </NextIntlClientProvider>,
  );
}

describe('fan map markers', () => {
  const shared: Group = {
    cells: [{ lat: 0, lng: 0 }],
    x: 0.5,
    y: 0.5,
    count: 8,
    colors: [...pinColors],
  };
  it('opens a compact group without requiring a zoom', () => {
    const html = markers([{ ...shared, cells: [...shared.cells, { lat: 1, lng: 1 }] }], false);
    expect(html).toContain('data-cluster="true"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('>8</span>');
    expect(html.match(/<svg/gu)).toHaveLength(1);
  });

  it('shows all colors at a shared location once further zooming is impossible', () => {
    const html = markers([shared], true);
    expect(html).toContain('data-pin-details=""');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(markers([shared], false)).not.toContain('data-cluster');
    for (const color of pinColors) expect(html).toContain(`var(--color-pin-${color})`);
  });

  it('keeps the viewer’s own color when someone else chose the same point', () => {
    const html = markers([{ ...shared, colors: ['teal', 'violet'], own: true }], false, vi.fn());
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

  it('keeps the editor preview inert and opens another participant’s note at any zoom', () => {
    const single = { ...shared, count: 1, colors: [pinColors[0]] };
    expect(markers([{ ...single, own: true }], false)).not.toContain('<button');
    expect(markers([single], false)).toContain(badges.atlas.explore);
    expect(markers([single], true)).toContain('data-pin-details');
  });

  it('bounds a marker by the remaining space at the date line', () => {
    const html = markers([{ ...shared, x: 1, count: 1, colors: ['blue'] }], false);
    expect(html).toContain('left:100%');
    expect(html).toContain('--pin-end:0');
  });
});
