declare const GREYWIESE_NODE_RUNTIME: boolean;

export async function register() {
  if (GREYWIESE_NODE_RUNTIME) {
    const { env } = await import('./lib/env');
    if (env.NODE_ENV === 'production') {
      const { installPrivateConsole } = await import('./lib/framework-logging');
      installPrivateConsole();
    }
  }
}

export async function onRequestError(
  error: unknown,
  request: { headers: Record<string, string | string[] | undefined> },
) {
  // The compile-time branch excludes the Node SDK from middleware's edge runtime.
  if (GREYWIESE_NODE_RUNTIME) {
    const { reportServerError } = await import('./lib/error-reporting');
    const requestId = request.headers['x-request-id'];
    await reportServerError(error, typeof requestId === 'string' ? requestId : undefined);
  }
}
