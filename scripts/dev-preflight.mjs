import { spawnSync } from 'node:child_process';

for (const args of [
  ['scripts/setup-env.mjs'],
  ['--import', 'tsx', 'scripts/generate-i18n.ts'],
  ['--import', 'tsx', 'scripts/dev-preflight.ts'],
]) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
