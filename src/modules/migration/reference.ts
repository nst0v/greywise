import ts from 'typescript';
import { z } from 'zod';

import { transliterateSlug } from '@/modules/schema/slugs';

import { legacyItemSchema } from './source';

import type { LegacyItem } from './source';

// Read literal data only: never execute JavaScript from a legacy export.
function literal(node: ts.Expression): unknown {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map((entry) => literal(entry));
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties.map((entry) => {
        if (!ts.isPropertyAssignment(entry) || !('text' in entry.name))
          throw new Error('Legacy content must contain literal properties only.');
        return [String(entry.name.text), literal(entry.initializer)];
      }),
    );
  throw new Error(
    `Unsupported executable expression in saved content: ${ts.SyntaxKind[node.kind]}`,
  );
}
const escapeHtml = (text: string) =>
  text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;');
export function readSavedReference(source: string): LegacyItem {
  const document = ts.createSourceFile(
    'content.js',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  const assignment = document.statements.find(
    (statement) =>
      ts.isExpressionStatement(statement) &&
      ts.isBinaryExpression(statement.expression) &&
      statement.expression.left.getText(document) === 'window.CONTENT',
  );
  if (
    !assignment ||
    !ts.isExpressionStatement(assignment) ||
    !ts.isBinaryExpression(assignment.expression)
  )
    throw new Error('Expected the saved window.CONTENT literal.');
  const content = z.record(z.string(), z.unknown()).parse(literal(assignment.expression.right));
  const hero = z.object({ title: z.string(), subtitle: z.string() }).parse(content.hero);
  const audience = z
    .object({ rows: z.array(z.object({ role: z.string() })) })
    .parse(content.forWhom);
  const results = z
    .object({
      numbers: z.array(z.object({ value: z.string(), text: z.string() })),
      frames: z.array(z.object({ text: z.string() })),
    })
    .parse(content.results);
  const program = z
    .object({
      season: z.string(),
      list: z.array(
        z.object({
          title: z.string(),
          date: z.string(),
          desc: z.string(),
          topics: z.array(z.string()),
        }),
      ),
    })
    .parse(content.episodes);
  const faq = z
    .object({ questions: z.array(z.object({ q: z.string(), a: z.array(z.string()) })) })
    .parse(content.faq);
  const cover = z.object({ photo: z.string() }).parse(content.forWhom);
  const tariffs = z
    .object({
      features: z.array(z.object({ label: z.string(), tip: z.string() })),
      plans: z.array(
        z.object({
          name: z.string(),
          style: z.enum(['light', 'sand', 'dark']),
          has: z.array(z.number().nullable()),
          access: z.string(),
          price: z.string(),
          rub: z.string(),
          soldOut: z.boolean().optional(),
        }),
      ),
    })
    .parse(content.tariffs);
  const price = (input: string): number => {
    if (!/^[\d.\s]+[€₽]$/u.test(input)) throw new Error(`Unknown reference price: ${input}`);
    const minor = Number(input.replace(/[^\d]/gu, '')) * 100;
    if (!Number.isSafeInteger(minor)) throw new Error('Price exceeds safe integer range.');
    return minor;
  };
  function paragraphs(value: unknown): string {
    if (typeof value === 'string') return `<p>${escapeHtml(value).replace(/\n/gu, '<br>')}</p>`;
    if (Array.isArray(value)) return value.map(paragraphs).join('');
    if (!value || typeof value !== 'object') return '';
    return Object.entries(value)
      .filter(([key]) => !['video', 'style', 'icon', 'color', 'widget', 'widgetId'].includes(key))
      .map(([key, child]) => {
        if (['img', 'photo', 'polaroid', 'avatar'].includes(key) && typeof child === 'string')
          return `<img src="${escapeHtml(child)}" alt="">`;
        return key === 'title' && typeof child === 'string'
          ? `<h2>${escapeHtml(child)}</h2>`
          : paragraphs(child);
      })
      .join('');
  }
  return legacyItemSchema.parse({
    id: 'greywiese.blog:root-course',
    type: 'course',
    url: 'https://www.greywiese.blog/',
    slug: transliterateSlug(hero.title.replace(/\s+/gu, ' ')),
    title: hero.title.replace(/\s+/gu, ' '),
    excerpt: hero.subtitle.replace(/\s+/gu, ' '),
    image: new URL(cover.photo, 'https://www.greywiese.blog/').href,
    faqs: faq.questions.map((entry) => ({
      question: entry.q,
      html: entry.a.map((text) => `<p>${escapeHtml(text)}</p>`).join(''),
    })),
    courseData: {
      durationLabel: program.season,
      stats: results.numbers.map((entry) => ({ value: entry.value, label: entry.text })),
      audienceChecklist: audience.rows.map((entry) => ({ text: entry.role })),
      outcomes: results.frames.map((entry) => ({ text: entry.text })),
      episodes: program.list.map((entry, index) => ({
        number: index + 1,
        title: entry.title.replace(/\s+/gu, ' '),
        summary: `${entry.date}. ${entry.desc}`,
        lessons: entry.topics.map((title) => ({ title })),
      })),
      tariffs: tariffs.plans.map((plan) => ({
        name: plan.name,
        style: plan.style === 'light' ? 'paper' : plan.style === 'sand' ? 'peach' : 'olive',
        status: plan.soldOut ? 'soldOut' : 'available',
        prices: [
          { currency: 'EUR', amount: price(plan.price) },
          { currency: 'RUB', amount: price(plan.rub) },
        ],
        accessAfterSeasonMonths: Number.parseInt(plan.access, 10),
        features: tariffs.features.flatMap((feature, index) =>
          plan.has[index] == null
            ? []
            : [{ text: feature.label, tooltip: feature.tip, included: plan.has[index] === 1 }],
        ),
      })),
      schedule: { label: program.season },
    },
    notes: [
      'Saved owner-side reference, not a complete WordPress export. No publication date exists in the source.',
      'Root landing has no original slug; blog-kotoryy-smog is derived from its real title.',
      'Nine main episodes plus 3.1, 3.2 and a bonus use sequential internal numbers; original labels remain in titles.',
      'Only source EUR/RUB prices are imported. UAH prices, exact release times, installment terms and a checkout page require artist review; none are invented.',
      'Use the saved local media directory; live robots excludes Codex. Missing files are reported and retained as review notes.',
    ],
    html: ['about', 'forWhom', 'results', 'episodes', 'extras', 'tariffs', 'faq', 'final']
      .map((key) => paragraphs(content[key]))
      .join(''),
  });
}
