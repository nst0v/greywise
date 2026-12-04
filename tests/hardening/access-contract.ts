export type PageGuard = { kind: 'missing' } | { kind: 'redirect'; target: string };

// Next can flush its layout before redirect/notFound; recognize only the expected guard.
export function semanticPageStatus(status: number, body: string, guard?: PageGuard): number {
  if (status !== 200 || !guard) return status;
  if (!/<meta\b[^>]*\bname="robots"[^>]*\bcontent="[^"]*\bnoindex\b/iu.test(body)) return status;
  if (guard.kind === 'missing') return body.includes('NEXT_HTTP_ERROR_FALLBACK;404') ? 404 : status;
  return ['replace', 'push'].some((mode) =>
    body.includes(`NEXT_REDIRECT;${mode};${guard.target};307;`),
  )
    ? 307
    : status;
}
