import { createHash } from 'node:crypto';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';

import { isEditor } from '@/access';
import { transliterateSlug } from '@/modules/schema/slugs';
import { isValidImageUpload, maxUploadBytes } from '@/modules/uploads/validation';

import { convertLegacyHtml } from './html';
import { assertCrawlAllowed, fetchMigrationBytes } from './network';
import { preserveCourseRows, preserveImportedRows } from './rows';
import { legacyHosts, legacyRedirects } from './source';

import type { SourceExport } from './source';
import type { User } from '@/payload-types';
import type { Payload } from 'payload';

export type ImportReport = {
  dryRun: boolean;
  created: string[];
  updated: string[];
  skipped: string[];
  failed: { url: string; error: string }[];
  warnings: { url: string; messages: string[] }[];
  redirects: { fromPath: string; toPath: string }[];
};
export type ImportOptions = { dryRun: boolean; mediaDirectory?: string; mediaHosts?: string[] };
type ImportContext = { payload: Payload; user: User };
function imageType(bytes: Buffer): {
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  extension: string;
} {
  if (bytes[0] === 137) return { mime: 'image/png', extension: 'png' };
  if (bytes[0] === 255) return { mime: 'image/jpeg', extension: 'jpg' };
  return { mime: 'image/webp', extension: 'webp' };
}
async function readImage(url: string, options: ImportOptions): Promise<Buffer> {
  if (options.mediaDirectory) {
    const root = await realpath(options.mediaDirectory);
    const candidate = await realpath(
      path.resolve(root, `.${decodeURIComponent(new URL(url).pathname)}`),
    );
    if (!candidate.startsWith(`${root}${path.sep}`))
      throw new Error('Image path escapes the media directory.');
    const data = await readFile(candidate);
    if (data.length > maxUploadBytes) throw new Error('Image exceeds 10 MiB.');
    return data;
  }
  if (legacyHosts.some((host) => host === new URL(url).hostname)) await assertCrawlAllowed(url);
  return fetchMigrationBytes(url, [...legacyHosts, ...(options.mediaHosts ?? [])]);
}
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function importLegacyContent(
  source: SourceExport,
  options: ImportOptions,
  context?: ImportContext,
): Promise<ImportReport> {
  if (!options.dryRun && (!context || !isEditor(context.user)))
    throw new Error('An artist or administrator is required for importing.');
  const report: ImportReport = {
    dryRun: options.dryRun,
    created: [],
    updated: [],
    skipped: [...source.skipped],
    failed: [],
    warnings: [],
    redirects: [],
  };
  const seen = new Set<string>();
  const unavailableImages = new Set<string>();
  for (const item of source.items) {
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) {
      report.skipped.push(`${item.url}: duplicate source identity ${key}`);
      continue;
    }
    seen.add(key);
    try {
      const messages: string[] = [...item.notes];
      const persistImage = async (url: string, alt: string): Promise<number | null> => {
        if (options.dryRun) {
          messages.push(`Would download image: ${url}${alt ? ` (alt: ${alt})` : ''}`);
          return null;
        }
        if (!context) throw new Error('Missing import context.');
        const digest = createHash('sha256').update(url).digest('hex').slice(0, 32);
        const name = `legacy-${digest}`;
        const existing = await context.payload.find({
          collection: 'media',
          user: context.user,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          where: { filename: { like: name } },
        });
        const previous = existing.docs.find((doc) => doc.filename?.startsWith(`${name}.`));
        if (previous) {
          await context.payload.update({
            collection: 'media',
            id: previous.id,
            locale: 'ru',
            user: context.user,
            overrideAccess: false,
            depth: 0,
            data: { alt: alt || item.title },
          });
          return previous.id;
        }
        const bytes = await readImage(url, options);
        const { mime, extension } = imageType(bytes);
        const file = {
          data: bytes,
          mimetype: mime,
          name: `${name}.${extension}`,
          size: bytes.length,
        };
        if (!isValidImageUpload(file))
          throw new Error(`Image MIME/magic bytes failed validation: ${url}`);
        const media = await context.payload.create({
          collection: 'media',
          user: context.user,
          overrideAccess: false,
          locale: 'ru',
          depth: 0,
          file,
          data: { alt: alt || item.title },
        });
        return media.id;
      };
      const importImage = async (url: string, alt: string): Promise<number | null> => {
        if (unavailableImages.has(url)) return null;
        try {
          return await persistImage(url, alt);
        } catch (error) {
          unavailableImages.add(url);
          report.failed.push({ url, error: errorMessage(error) });
          messages.push(`Image not imported; original markup retained for review: ${url}`);
          return null;
        }
      };
      const converted = await convertLegacyHtml(item.html, item.url, importImage);
      messages.push(...converted.warnings);
      const rules = legacyRedirects(item);
      if (options.dryRun) {
        if (item.image) messages.push(`Would download cover: ${item.image}`);
        report.created.push(item.url);
        report.redirects.push(...rules);
        if (messages.length) report.warnings.push({ url: item.url, messages });
        continue;
      }
      if (!context) throw new Error('Missing import context.');
      const { payload, user } = context;
      const collection = item.type === 'post' ? 'posts' : 'courses';
      const existing = await payload.find({
        collection,
        locale: 'ru',
        user,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        draft: true,
        where: { legacyId: { equals: item.id } },
      });
      const previous = existing.docs[0];
      const collision = await payload.find({
        collection,
        locale: 'ru',
        user,
        overrideAccess: false,
        depth: 0,
        limit: 1,
        draft: true,
        where: {
          and: [
            { slug: { equals: item.slug } },
            ...(previous ? [{ id: { not_equals: previous.id } }] : []),
          ],
        },
      });
      if (collision.totalDocs)
        throw new Error(`Slug already belongs to another document: ${item.slug}`);
      let category: number | undefined;
      if (item.type === 'post' && item.categories[0]) {
        const title = item.categories[0];
        const slug = transliterateSlug(title);
        const categories = await payload.find({
          collection: 'postCategories',
          locale: 'ru',
          user,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          draft: true,
          where: { slug: { equals: slug } },
        });
        category = categories.docs[0]?.id;
        if (!category)
          category = (
            await payload.create({
              collection: 'postCategories',
              locale: 'ru',
              user,
              overrideAccess: false,
              draft: true,
              data: { title, slug, _status: 'draft' },
            })
          ).id;
        if (item.categories.length > 1)
          messages.push(
            `Additional source categories retained in migration notes: ${item.categories.slice(1).join(', ')}`,
          );
      }
      const cover = item.image
        ? await importImage(item.image, item.imageAlt || item.title)
        : undefined;
      const shared = {
        title: item.title,
        slug: item.slug,
        _status: 'draft' as const,
        legacyId: item.id,
        legacyUrl: item.url,
        ...(item.publishedAt ? { publishedAt: item.publishedAt } : {}),
        ...(cover ? { cover } : {}),
        migrationNotes: {
          warnings: messages,
          unknownMarkup: converted.unknownMarkup,
          categories: item.categories,
          sourceUrl: item.url,
        },
      };
      if (collection === 'posts') {
        const data = {
          ...shared,
          body: converted.body,
          author: previous && 'author' in previous ? previous.author : user.id,
          tags: preserveImportedRows(
            item.tags.map((text) => ({ text })),
            previous && 'tags' in previous ? previous.tags : undefined,
            'text',
            `${item.id}:tags`,
          ),
          ...(category ? { category } : {}),
          ...(item.excerpt ? { excerpt: item.excerpt } : {}),
        };
        if (previous)
          await payload.update({
            collection,
            id: previous.id,
            locale: 'ru',
            user,
            overrideAccess: false,
            draft: true,
            data,
          });
        else
          await payload.create({
            collection,
            locale: 'ru',
            user,
            overrideAccess: false,
            draft: true,
            data,
          });
      } else {
        const courseData = preserveCourseRows(item.courseData, previous, item.id);
        const faqItems: number[] = [];
        for (const [index, faq] of item.faqs.entries()) {
          const group = `legacy:${item.id}`;
          const found = await payload.find({
            collection: 'faqs',
            locale: 'ru',
            user,
            overrideAccess: false,
            draft: true,
            depth: 0,
            limit: 1,
            where: { and: [{ group: { equals: group } }, { sort: { equals: index } }] },
          });
          const previousFaq = found.docs[0];
          const answer = await convertLegacyHtml(faq.html, item.url, importImage);
          messages.push(...answer.warnings);
          const data = {
            question: faq.question,
            answer: answer.body,
            group,
            sort: index,
            _status: 'draft' as const,
          };
          const saved = previousFaq
            ? await payload.update({
                collection: 'faqs',
                id: previousFaq.id,
                locale: 'ru',
                user,
                overrideAccess: false,
                draft: true,
                data,
              })
            : await payload.create({
                collection: 'faqs',
                locale: 'ru',
                user,
                overrideAccess: false,
                draft: true,
                data,
              });
          faqItems.push(saved.id);
        }
        const data = {
          ...courseData,
          ...shared,
          ...(faqItems.length ? { faqItems } : {}),
          description: converted.body,
          ...(previous ? {} : { status: 'comingSoon' as const }),
          ...(item.excerpt ? { promise: item.excerpt } : {}),
          ...(item.checkoutUrl ? { externalCheckoutUrl: item.checkoutUrl } : {}),
        };
        if (previous)
          await payload.update({
            collection,
            id: previous.id,
            locale: 'ru',
            user,
            overrideAccess: false,
            draft: true,
            data,
          });
        else
          await payload.create({
            collection,
            locale: 'ru',
            user,
            overrideAccess: false,
            draft: true,
            data,
          });
      }
      for (const rule of rules) {
        const found = await payload.find({
          collection: 'redirects',
          user,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          where: { fromPath: { equals: rule.fromPath } },
        });
        const redirect = found.docs[0];
        if (redirect && redirect.toPath !== rule.toPath)
          throw new Error(`Redirect already points elsewhere: ${rule.fromPath}`);
        const data = { ...rule, locale: 'ru' as const, status: 301 };
        if (redirect)
          await payload.update({
            collection: 'redirects',
            id: redirect.id,
            user,
            overrideAccess: false,
            data,
          });
        else await payload.create({ collection: 'redirects', user, overrideAccess: false, data });
        report.redirects.push(rule);
      }
      (previous ? report.updated : report.created).push(item.url);
      if (messages.length) report.warnings.push({ url: item.url, messages });
    } catch (error) {
      report.failed.push({ url: item.url, error: errorMessage(error) });
    }
  }
  return report;
}
