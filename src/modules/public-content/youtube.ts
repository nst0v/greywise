import 'server-only';

import { DomUtils, parseDocument } from 'htmlparser2';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';

import { logger } from '@/lib/logger';
import { readBoundedBody } from '@/modules/security/request-body';

export const channelId = 'UC1cyGje-DRza7ei9M_oYHNA';
export const channelUrl = `https://www.youtube.com/channel/${channelId}`;
const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
const entrySchema = z.object({
  channelId: z.literal(channelId),
  externalId: z.string().regex(/^[A-Za-z0-9_-]{11}$/u),
  isShort: z.boolean(),
  title: z.string().trim().min(1).max(200),
  publishedAt: z.iso.datetime({ offset: true }),
});
type Entry = z.infer<typeof entrySchema>;
type XmlNode = ReturnType<typeof parseDocument>['children'][number];

function field(node: XmlNode, name: string) {
  if (!('children' in node)) return;
  const fields = node.children.filter((child) => DomUtils.isTag(child) && child.name === name);
  if (fields.length === 1 && fields[0]) return DomUtils.textContent(fields[0]).trim();
}

export function parseChannelFeed(xml: string): Entry[] | null {
  const root = parseDocument(xml, { xmlMode: true }).children.find(
    (node) => DomUtils.isTag(node) && node.name === 'feed',
  );
  if (!root || !('children' in root) || !xml.trimEnd().endsWith('</feed>')) return null;
  // YouTube sometimes omits the UC prefix on the feed, never on individual entries.
  const owner = field(root, 'yt:channelId');
  if (owner !== channelId && owner !== channelId.slice(2)) return null;
  const videos = new Map<string, Entry>();
  for (const node of root.children) {
    if (!DomUtils.isTag(node) || node.name !== 'entry') continue;
    const externalId = field(node, 'yt:videoId');
    const isShort = node.children.some(
      (child) =>
        DomUtils.isTag(child) &&
        child.name === 'link' &&
        child.attribs.rel === 'alternate' &&
        child.attribs.href === `https://www.youtube.com/shorts/${externalId}`,
    );
    const entry = entrySchema.safeParse({
      channelId: field(node, 'yt:channelId'),
      externalId,
      isShort,
      title: field(node, 'title'),
      publishedAt: field(node, 'published'),
    });
    if (entry.success) videos.set(entry.data.externalId, entry.data);
  }
  return [...videos.values()]
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 15);
}

async function fetchChannelFeed() {
  const options: RequestInit = {
    signal: AbortSignal.timeout(3500),
    redirect: 'error',
    cache: 'no-store',
  };
  let response = await fetch(feedUrl, options);
  if (response.status >= 500) {
    await response.body?.cancel();
    response = await fetch(feedUrl, options);
  }
  if (!response.ok) throw new Error('YouTube feed unavailable');
  const bytes = await readBoundedBody(response, 512 * 1024);
  const videos = parseChannelFeed(new TextDecoder().decode(bytes));
  if (!videos) throw new Error('Invalid YouTube feed');
  return videos;
}

export async function channelFeed() {
  const read = unstable_cache(fetchChannelFeed, ['youtube', channelId, 'formats'], {
    revalidate: 600,
  });
  try {
    return await read();
  } catch (error) {
    logger.warn({ err: error }, 'Could not load YouTube channel');
    return null;
  }
}
