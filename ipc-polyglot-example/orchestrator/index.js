const { spawn } = require('node:child_process');
const http = require('node:http');
const net = require('node:net');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const children = [];
const socketPath = (name) => path.join(root, 'run', `${name}.sock`);
let stopping = false;

function startService(command, args = []) {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit' });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`service process exited unexpectedly (code=${code}, signal=${signal})`);
      shutdown(code || 1);
    }
  });
  children.push(child);
  return child;
}

function callService(name, value) {
  return new Promise((resolve, reject) => {
    const connection = net.createConnection(socketPath(name));
    let response = '';
    connection.setEncoding('utf8');
    connection.on('connect', () => connection.write(`${value}\n`));
    connection.on('data', (chunk) => {
      response += chunk;
      if (response.includes('\n')) connection.end();
    });
    connection.on('end', () => resolve(response.trimEnd()));
    connection.on('error', reject);
  });
}

async function waitForService(name, child) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${name} service exited during startup`);
    try {
      await new Promise((resolve, reject) => {
        const connection = net.createConnection(socketPath(name));
        connection.once('connect', () => { connection.destroy(); resolve(); });
        connection.once('error', reject);
      });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  throw new Error(`Timed out waiting for ${name} service`);
}

async function transform(original) {
  const trimmed = await callService('trim', original);
  const uppercased = await callService('uppercase', trimmed);
  const lowercased = await callService('lowercase', uppercased);
  return { original, trimmed, uppercased, lowercased };
}

async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  console.log('orchestrator stopping services');
  const exits = children.map((child) => child.exitCode !== null
    ? Promise.resolve()
    : new Promise((resolve) => child.once('exit', resolve)));
  for (const child of children) child.kill('SIGTERM');
  await Promise.race([
    Promise.all(exits),
    new Promise((resolve) => setTimeout(resolve, 2000)),
  ]);
  for (const name of ['trim', 'uppercase', 'lowercase']) {
    try { fs.unlinkSync(socketPath(name)); } catch {}
  }
  console.log('orchestrator stopped all services');
  process.exit(code);
}

async function main() {
  fs.mkdirSync(path.join(root, 'run'), { recursive: true });
  const go = startService(path.join(root, 'bin', 'uppercase.exe'));
  const c = startService(path.join(root, 'bin', 'lowercase.exe'));
  const node = startService(process.execPath, [path.join(root, 'services', 'node', 'trim.js')]);
  await Promise.all([
    waitForService('uppercase', go),
    waitForService('lowercase', c),
    waitForService('trim', node),
  ]);
  console.log('All transformation services are running.');

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (request.method !== 'GET' || url.pathname !== '/transform') {
      response.writeHead(404, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'Use GET /transform?text=...' }));
      return;
    }

    try {
      const original = url.searchParams.get('text') || '';
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(await transform(original)));
    } catch (error) {
      response.writeHead(502, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: error.message }));
    }
  });

  server.listen(60018, '127.0.0.1', () => {
    console.log('orchestrator listening on http://127.0.0.1:60018');
  });
  server.on('close', () => shutdown());
  process.on('SIGINT', () => server.close());
  process.on('SIGTERM', () => server.close());
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    shutdown(1);
  });
}

module.exports = { transform };
