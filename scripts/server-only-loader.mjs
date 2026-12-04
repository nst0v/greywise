// Standalone Node maintenance commands have no React client/server export conditions.
/** @param {string} specifier @param {unknown} context @param {(specifier: string, context: unknown) => unknown} nextResolve */
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'server-only')
    return { url: 'data:text/javascript,export{}', shortCircuit: true };
  return nextResolve(specifier, context);
}
