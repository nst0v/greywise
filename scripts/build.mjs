import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { hasBuildDiagnostic } from './build-output.mjs';

const generated = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/generate-i18n.ts'], {
  stdio: 'inherit',
});
if (generated.status !== 0) process.exit(generated.status ?? 1);

const next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const build = spawn(process.execPath, [next, 'build'], { stdio: ['inherit', 'pipe', 'pipe'] });
let output = '';
build.stdout.setEncoding('utf8');
build.stderr.setEncoding('utf8');

build.stdout.on('data', (chunk) => {
  output += String(chunk);
  process.stdout.write(chunk);
});
build.stderr.on('data', (chunk) => {
  output += String(chunk);
  process.stderr.write(chunk);
});
build.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
build.on('close', (code) => {
  if (hasBuildDiagnostic(output)) {
    console.error('Build failed: resolve the diagnostics printed above before continuing.');
    process.exitCode = 1;
  } else {
    process.exitCode = code ?? 1;
  }
});
