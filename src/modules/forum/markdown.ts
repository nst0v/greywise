import { Parser } from 'htmlparser2';

import { lexicalText, publicHref } from '@/modules/public-content/sanitize';

import type { Thread } from '@/payload-types';

export const forumHtmlAllowlist = ['p', 'br', 'strong', 'em', 'blockquote', 'span', 'a'] as const;
const escaped = (value: string) =>
  value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&#39;');

export function sanitizeForumHtml(html: string): string {
  const allowed = new Set<string>(forumHtmlAllowlist);
  const open: string[] = [];
  let result = '';
  let suppressed = 0;
  const parser = new Parser({
    onopentag(name, attrs) {
      if (['script', 'style', 'iframe', 'object', 'svg', 'math'].includes(name)) suppressed += 1;
      if (suppressed || !allowed.has(name)) return;
      if (name === 'a') {
        const href = publicHref(attrs.href);
        result += href
          ? `<a href="${escaped(href)}" rel="nofollow noopener ugc" target="_blank">`
          : '<span>';
        open.push(href ? 'a' : 'span');
      } else if (name === 'span') {
        result +=
          attrs.class === 'forum-spoiler' ? '<span class="forum-spoiler" tabindex="0">' : '<span>';
        open.push('span');
      } else {
        result += `<${name}>`;
        if (name !== 'br') open.push(name);
      }
    },
    ontext(value) {
      if (!suppressed) result += escaped(value);
    },
    onclosetag(name) {
      if (['script', 'style', 'iframe', 'object', 'svg', 'math'].includes(name)) {
        suppressed = Math.max(0, suppressed - 1);
        return;
      }
      if (suppressed || !allowed.has(name) || name === 'br') return;
      const tag = open.pop();
      if (tag) result += `</${tag}>`;
    },
  });
  parser.write(html);
  parser.end();
  while (open.length) result += `</${open.pop() ?? 'span'}>`;
  return result;
}

function inline(value: string, depth = 0): string {
  if (depth > 8) return escaped(value);
  const tokens = /\*\*([^\n]+?)\*\*|\*([^*\n]+?)\*|\|\|([^\n]+?)\|\||\[([^\]\n]+)\]\(([^\s)]+)\)/gu;
  let result = '';
  let start = 0;
  for (const match of value.matchAll(tokens)) {
    result += escaped(value.slice(start, match.index));
    if (match[1]) result += `<strong>${inline(match[1], depth + 1)}</strong>`;
    else if (match[2]) result += `<em>${inline(match[2], depth + 1)}</em>`;
    else if (match[3])
      result += `<span class="forum-spoiler" tabindex="0">${inline(match[3], depth + 1)}</span>`;
    else {
      const href = publicHref(match[5]);
      result += href
        ? `<a href="${escaped(href)}">${escaped(match[4] ?? '')}</a>`
        : escaped(match[4] ?? '');
    }
    start = match.index + match[0].length;
  }
  return result + escaped(value.slice(start));
}
export function renderForumMarkdown(source: string): string {
  if (!source.trim()) return '';
  return sanitizeForumHtml(
    source
      .slice(0, 5000)
      .split(/\n\s*\n/u)
      .map((paragraph) => {
        const quote = /^>\s?/mu.test(paragraph);
        const content = inline(quote ? paragraph.replace(/^>\s?/gmu, '') : paragraph).replace(
          /\n/gu,
          '<br>',
        );
        return quote ? `<blockquote><p>${content}</p></blockquote>` : `<p>${content}</p>`;
      })
      .join(''),
  );
}
export function forumBodyText(body: unknown, markdown?: string | null): string {
  return markdown ?? lexicalText(body);
}
export function forumLexicalBody(source: string): Thread['body'] {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: null,
      format: '',
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: null,
          format: '',
          indent: 0,
          children: [
            {
              type: 'text',
              version: 1,
              text: source,
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
            },
          ],
        },
      ],
    },
  };
}
