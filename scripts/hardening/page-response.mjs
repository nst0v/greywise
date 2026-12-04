/** @param {{status: number, body?: unknown}} response */
export function renderedPage(response) {
  return (
    response.status === 200 &&
    typeof response.body === 'string' &&
    response.body.includes('id="main-content"') &&
    !response.body.includes('NEXT_REDIRECT;') &&
    !response.body.includes('NEXT_HTTP_ERROR_FALLBACK;') &&
    !response.body.includes('id="__next_error__"')
  );
}
