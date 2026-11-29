import 'server-only';

export const dependencyNames = ['db', 'redis', 'storage'] as const;
export type DependencyName = (typeof dependencyNames)[number];
export type HealthStatus = 'ok' | 'error';
export type HealthProbes = Record<DependencyName, () => Promise<void>>;
export type HealthReport = {
  status: HealthStatus;
  checks: Record<DependencyName, HealthStatus>;
};

async function withTimeout(probe: () => Promise<void>, timeoutMs: number): Promise<void> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.resolve().then(probe),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(() => reject(new Error('Dependency probe timed out')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkHealth(
  probes: HealthProbes,
  onFailure: (dependency: DependencyName) => void,
  timeoutMs = 3_000,
): Promise<HealthReport> {
  const checks: HealthReport['checks'] = { db: 'error', redis: 'error', storage: 'error' };
  await Promise.all(
    dependencyNames.map(async (dependency) => {
      try {
        await withTimeout(probes[dependency], timeoutMs);
        checks[dependency] = 'ok';
      } catch {
        onFailure(dependency);
      }
    }),
  );
  return {
    status: dependencyNames.every((dependency) => checks[dependency] === 'ok') ? 'ok' : 'error',
    checks,
  };
}
