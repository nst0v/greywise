import { getCommonMessages } from '@/i18n/common';

import type { Locale } from '@/i18n/config';

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/gu, (character) => `&#${character.codePointAt(0)};`);
}

export function offlineDocument(locale: Locale, tokens: string): string {
  const messages = getCommonMessages(locale);
  const title = escapeHtml(messages.offline.title);
  const name = escapeHtml(messages.site.name);
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex"><title>${title} · ${name}</title><style>${tokens.replace('@theme static', ':root')}
html{min-height:100%;background:var(--color-background);color:var(--color-text);font-family:var(--font-ui)}body{margin:0}main{box-sizing:border-box;max-width:var(--reading-width);padding:var(--space-20) var(--page-gutter);margin:auto}h1{font-family:var(--font-display);font-size:var(--text-h2);font-weight:400;line-height:var(--leading-heading);text-wrap:balance;overflow-wrap:anywhere}p{line-height:var(--leading-body);max-width:55ch}a{display:inline-flex;align-items:center;min-height:var(--touch-target);padding:var(--space-2) var(--space-6);border-radius:var(--radius-pill);background:var(--color-ink);color:var(--color-cream);text-underline-offset:.25em}a:focus-visible{outline:2px solid currentColor;outline-offset:4px}</style></head><body><main><p>${name}</p><h1>${title}</h1><p>${escapeHtml(messages.offline.description)}</p><a href="/${locale}">${escapeHtml(messages.offline.retry)}</a></main></body></html>`;
}
