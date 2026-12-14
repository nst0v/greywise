import { DefaultTemplate } from '@payloadcms/next/templates';
import { notFound } from 'next/navigation';

import { isEditor } from '@/access';
import { defaultLocale, isLocale } from '@/i18n/config';
import { postCoverOptions } from '@/modules/admin-center/post-cover';
import { getSitePolicy } from '@/modules/settings/runtime';

import { BatchPhotos } from './BatchPhotos';
import { QuickPublication } from './QuickPublication';
import { ReelsManager } from './ReelsManager';

import type { AdminViewServerProps } from 'payload';

export async function CenterView(props: AdminViewServerProps) {
  const { req, visibleEntities } = props.initPageResult;
  if (!req.user || !isEditor(req.user)) notFound();
  const locale = isLocale(req.i18n.language) ? req.i18n.language : defaultLocale;
  const path = props.params?.segments?.at(-1);
  const rawPage = Number(props.searchParams?.page ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const { features } = await getSitePolicy();
  const publicationCollection = path === 'news' ? 'news' : 'posts';
  let content;
  if (path === 'post' || path === 'news' || path === 'vip') {
    if (!features.blog || (path === 'vip' && !features.vip)) notFound();
    content = (
      <QuickPublication
        key={path}
        locale={locale}
        collection={publicationCollection}
        vipOnly={path === 'vip'}
        allowVip={features.vip}
        coverOptions={publicationCollection === 'posts' ? await postCoverOptions(req) : undefined}
      />
    );
  } else if (path === 'photos') content = <BatchPhotos locale={locale} />;
  else if (path === 'reels' && features.watch) {
    const reels = await req.payload.find({
      collection: 'reels',
      req,
      user: req.user,
      overrideAccess: false,
      depth: 0,
      locale,
      fallbackLocale: false,
      limit: 30,
      page,
      sort: ['sort', 'id'],
      select: { title: true, views: true, likes: true },
    });
    content = (
      <ReelsManager
        key={page}
        initial={reels.docs.map((reel) => ({
          id: reel.id,
          title: reel.title,
          views: reel.views ?? 0,
          likes: reel.likes ?? 0,
        }))}
        locale={locale}
        page={page}
        hasNext={reels.hasNextPage}
      />
    );
  } else notFound();
  return (
    <DefaultTemplate {...props} req={req} visibleEntities={visibleEntities}>
      <main className="greywiese-admin-center">{content}</main>
    </DefaultTemplate>
  );
}
