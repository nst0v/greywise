export function contentSecurityPolicy(
  nonce: string,
  storageOrigin: string,
  development = false,
  admin = false,
): string {
  const editorAssets = admin ? ' https://cdn.jsdelivr.net/npm/monaco-editor@0.55.1/min/' : '';
  // App Router keeps the original document policy when navigating to the fan club.
  const mapTiles = admin ? '' : ' https://tiles.openfreemap.org';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    "script-src-attr 'none'",
    // Payload/Radix, image focal points and the player use dynamic style attributes.
    `style-src 'self' 'unsafe-inline'${editorAssets}`,
    "img-src 'self' blob: data:",
    `font-src 'self'${editorAssets}`,
    `connect-src 'self' ${storageOrigin}${editorAssets}${mapTiles}${development ? ' ws: wss:' : ''}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "frame-src 'self' https://www.youtube-nocookie.com https://vk.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
}
