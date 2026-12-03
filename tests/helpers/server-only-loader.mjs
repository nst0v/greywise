// Standalone fixture commands use the same server-only alias as Vitest.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'server-only')
    return { url: 'data:text/javascript,export{}', shortCircuit: true };
  return nextResolve(specifier, context);
}
