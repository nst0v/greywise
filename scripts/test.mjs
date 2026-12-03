import { spawnSync } from 'node:child_process';

import { testArguments } from './test-arguments.mjs';

const result = spawnSync('pnpm', ['exec', 'vitest', ...testArguments(process.argv.slice(2))], {
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
