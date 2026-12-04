import Loadable from 'next/dist/shared/lib/loadable.shared-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';

import { ArtistImage, Player } from '@/components/ui/media';
import { Checkbox, Input, Select, Switch, Textarea } from '@/components/ui/overlays';
import { EmptyState, ErrorState, PillButton, Stat } from '@/components/ui/primitives';

beforeAll(async () => {
  await Loadable.preloadAll();
});

const arrow = 'arrow';
const outsideId = 'outside';

const copy = {
  label: 'Написать',
  hint: 'Только для ответа',
  error: 'Добавьте имя',
  title: 'Пока тихо',
  description: 'Первый звук появится здесь',
  placeholder: 'Место для фотографии',
};

describe('visual primitives', () => {
  it('uses a real link for navigation and a disabled button for unavailable actions', () => {
    const active = renderToStaticMarkup(
      <PillButton href="/ru/fans" icon={arrow}>
        {copy.label}
      </PillButton>,
    );
    expect(active).toContain('href="/ru/fans"');
    expect(active).toContain('pill-button--ink');
    const inactive = renderToStaticMarkup(
      <PillButton href="/ru/fans" disabled>
        {copy.label}
      </PillButton>,
    );
    expect(inactive).toContain('<button');
    expect(inactive).toContain('disabled=""');
    expect(inactive).not.toContain('href=');
  });

  it('connects validation messages and hints to their labeled fields', () => {
    const markup = renderToStaticMarkup(
      <Input
        id="message"
        label={copy.label}
        hint={copy.hint}
        error={copy.error}
        aria-describedby={outsideId}
        required
      />,
    );
    expect(markup).toContain('for="message"');
    expect(markup).toContain('aria-invalid="true"');
    expect(markup).toContain('aria-describedby="outside message-description"');
    expect(markup).toContain(copy.error);
    expect(markup).not.toContain(copy.hint);
    const text = renderToStaticMarkup(<Textarea id="story" label={copy.label} hint={copy.hint} />);
    expect(text).toContain('aria-describedby="story-description"');
    expect(text).toContain(copy.hint);
  });

  it('retains explicit disabled and checked states on interactive controls', () => {
    expect(renderToStaticMarkup(<Checkbox label={copy.label} defaultChecked disabled />)).toContain(
      'data-state="checked"',
    );
    expect(renderToStaticMarkup(<Switch label={copy.label} defaultChecked />)).toContain(
      'role="switch"',
    );
    const select = renderToStaticMarkup(<Select label={copy.label} items={[]} disabled />);
    expect(select).toContain('role="combobox"');
    expect(select).toContain('disabled=""');
  });

  it('reserves an image aspect ratio and labels an unlicensed-photo placeholder', () => {
    const markup = renderToStaticMarkup(
      <ArtistImage alt={copy.title} placeholderLabel={copy.placeholder} aspect="9:16" />,
    );
    expect(markup).toContain('--image-aspect:9 / 16');
    expect(markup).toContain('role="img"');
    expect(markup).toContain('пример карточки');
    expect(markup).toContain('приклад картки');
    expect(markup).not.toContain('artist-image__frame');
    expect(markup).not.toContain('<img');
  });

  it('constrains focal points to image bounds while retaining responsive source candidates', () => {
    const markup = renderToStaticMarkup(
      <ArtistImage
        src="/api/media/file/photo.jpg"
        alt={copy.title}
        placeholderLabel={copy.placeholder}
        aspect="16:9"
        focalPoint={{ x: -30, y: 120 }}
      />,
    );
    expect(markup).toContain('object-position:0% 100%');
    expect(markup).toContain('srcSet=');
  });

  it('does not request media or fabricate playback when no source is supplied', () => {
    const markup = renderToStaticMarkup(
      <Player title={copy.title} emptyLabel={copy.description} />,
    );
    expect(markup).toContain(copy.description);
    expect(markup).not.toContain('<audio');
    expect(markup).not.toContain('<video');
  });
  it('delivers signed fan previews directly so their access checks run in the browser request', () => {
    const markup = renderToStaticMarkup(
      <ArtistImage
        src="/api/fans/media/1?variant=poster&signature=fixture"
        alt={copy.title}
        placeholderLabel={copy.placeholder}
      />,
    );
    expect(markup).toContain('src="/api/fans/media/1?variant=poster');
    expect(markup).not.toContain('/_next/image');
  });

  it('exposes an error announcement and valid stat definition semantics', () => {
    expect(
      renderToStaticMarkup(<ErrorState title={copy.title} description={copy.description} />),
    ).toContain('role="alert"');
    expect(
      renderToStaticMarkup(<EmptyState title={copy.title} description={copy.description} />),
    ).not.toContain('role="alert"');
    const markup = renderToStaticMarkup(
      <dl>
        <Stat value={0} label={copy.label} />
      </dl>,
    );
    expect(markup).toContain('<dt');
    expect(markup).toContain('<dd');
  });
});
