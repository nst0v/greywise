import 'server-only';

const loopbacks = new Set(['localhost', '127.0.0.1', '[::1]']);

// Next may construct Request.url with localhost although the browser opened the
// same local server by IP. Only match the browser's own host, scheme and port.
export function samePreviewOrigin(source: URL, host: string | null, site: URL) {
  return (
    loopbacks.has(site.hostname) &&
    loopbacks.has(source.hostname) &&
    source.protocol === site.protocol &&
    source.port === site.port &&
    source.host === host
  );
}
