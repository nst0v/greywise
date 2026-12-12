export function assertDemoDatabase(
  databaseUri: string,
  nodeEnv: string,
  mode: 'reset' | 'purge' | 'placeholders' | 'participation',
) {
  const database = new URL(databaseUri);
  if (
    nodeEnv === 'production' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
    !['/greywiese', '/greywiese_demo_verify', '/greywiese_demo_purge_copy'].includes(
      database.pathname,
    )
  )
    throw new Error(
      `demo:${mode} only runs against local development greywiese databases. Purge before moving the database to production.`,
    );
}
