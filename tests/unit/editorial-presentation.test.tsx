import Loadable from 'next/dist/shared/lib/loadable.shared-runtime';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { EpisodeCard, PlanCard, PostCard } from '@/components/brand/cards';
import { FilmStrip, FloatingReelCard } from '@/components/brand/reels';
import { PageBlocks } from '@/components/features/content/PageBlocks';
import { EditorialBlock } from '@/components/features/content/RichText';
import { contentCopy } from '@/modules/public-content/copy';

vi.mock('@/components/features/content/CoursePlans', () => ({ CoursePlans: () => null }));

beforeAll(async () => {
  await Loadable.preloadAll();
});

const image = {
  src: '/api/media/file/editorial.jpg',
  alt: 'Руки на клавішах',
  focalPoint: { x: 23, y: 68 },
};
const copy = {
  scope: 'pages:fixture',
  title: 'Тиха кімната',
  action: 'Відкрити',
  placeholder: 'Світлина',
  price: '20 €',
  secondTitle: 'Друга історія',
  reelTitle: 'Ранок із паперу',
  platform: 'instagram',
};
const hero = 'hero';
const callout = 'callout';
const locale = 'uk';

describe('editorial presentation', () => {
  it('keeps the editor’s crop and description through every photographic composition', () => {
    const cards = [
      <PostCard key={0} title={copy.title} image={image} />,
      <PlanCard
        key={1}
        title={copy.title}
        image={image}
        imageLabel={copy.placeholder}
        features={[]}
        price={copy.price}
        actionLabel={copy.action}
      />,
      <EpisodeCard
        key={2}
        title={copy.title}
        image={image}
        imageLabel={copy.placeholder}
        summary=""
        date="1"
        href="/uk/courses"
        actionLabel={copy.action}
      />,
      <FloatingReelCard
        key={3}
        title={copy.title}
        image={image}
        platform={copy.title}
        placeholder={copy.placeholder}
      />,
      <FilmStrip
        key={4}
        label={copy.title}
        items={[{ image, caption: copy.title, placeholder: copy.placeholder }]}
      />,
    ];
    for (const card of cards) {
      const markup = renderToStaticMarkup(card);
      expect(markup).toContain('object-position:23% 68%');
      expect(markup).toContain(`alt="${image.alt}"`);
    }
  });

  it('omits absent optional plan photography while keeping explicit sample placeholders', () => {
    const props = { title: copy.title, features: [], price: copy.price, actionLabel: copy.action };
    const plain = renderToStaticMarkup(<PlanCard {...props} />);
    expect(plain).not.toContain('artist-image');
    const sample = renderToStaticMarkup(<PlanCard {...props} imageLabel={copy.placeholder} />);
    expect(sample).toContain('artist-image__placeholder');
    expect(sample).toContain('приклад картки');
  });

  it('keeps a top-level editorial callout directly below the page heading at H2', () => {
    const markup = renderToStaticMarkup(
      <EditorialBlock
        value={{ blockType: callout, title: copy.title, text: copy.action }}
        locale="uk"
        copy={contentCopy(locale)}
      />,
    );
    expect(markup).toContain(`<h2>${copy.title}</h2>`);
    expect(markup).not.toContain('<h3');
  });

  it('lets a page list follow its H1 with H2 cards without changing nested section headings', () => {
    expect(
      renderToStaticMarkup(
        <PlanCard
          title={copy.title}
          headingLevel={2}
          features={[]}
          price={copy.price}
          actionLabel={copy.action}
        />,
      ),
    ).toContain(`<h2>${copy.title}</h2>`);
    expect(renderToStaticMarkup(<PostCard title={copy.title} headingLevel={2} />)).toContain(
      `<h2>${copy.title}</h2>`,
    );
    expect(renderToStaticMarkup(<PostCard title={copy.title} />)).toContain(
      `<h3>${copy.title}</h3>`,
    );
  });

  it('renders only the first CMS hero as the page heading and preserves the illustrated wrapper', () => {
    const markup = renderToStaticMarkup(
      <PageBlocks
        contentScope={copy.scope}
        locale="uk"
        reels={[{ title: copy.reelTitle, platform: copy.platform, poster: image }]}
        blocks={[
          { blockType: hero, title: copy.title, text: copy.action, image },
          { blockType: hero, title: copy.secondTitle },
        ]}
      />,
    );
    expect(markup.match(/<h1\b/gu)).toHaveLength(1);
    expect(markup).toContain('<h2 class="brand-title">Друга історія</h2>');
    expect(markup).toContain(`<h2>${copy.reelTitle}</h2>`);
    expect(markup).toContain(`<h3>${copy.reelTitle}</h3>`);
    expect(markup).toContain('portal-hero--illustrated');
    expect(markup).toContain('portal-hero__heading');
    expect(markup).toContain(`</h1></div>`);
    expect(markup).toContain(`class="section-intro">${copy.action}</p>`);
    const [firstHeroMarkup, nextHeroMarkup] = markup.split('</section>');
    expect(firstHeroMarkup).not.toContain('loading="lazy"');
    expect(nextHeroMarkup).toContain('loading="lazy"');
    expect(markup).toContain('object-position:23% 68%');
  });
});
