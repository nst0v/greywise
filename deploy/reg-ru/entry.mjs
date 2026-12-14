import { rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';

import { getRequestHandlers } from 'next/dist/server/lib/start-server.js';

// Start the standalone build on a private socket. Only the FastCGI adapter can reach it.
process.umask(0o077);
const socket = resolve('../../run/portal.sock');
const server = createServer();
const { requestHandler } = await getRequestHandlers({
  dir: process.cwd(),
  server,
  hostname: 'greywiese.site',
  port: 443,
  isDev: false,
  experimentalHttpsServer: true,
});
server.on('request', requestHandler);
rmSync(socket, { force: true });
server.listen(socket);
