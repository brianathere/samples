const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const socketPath = path.join(__dirname, '..', '..', 'run', 'trim.sock');
const server = net.createServer((connection) => {
  let input = '';
  connection.setEncoding('utf8');
  connection.on('data', (chunk) => {
    input += chunk;
    const newline = input.indexOf('\n');
    if (newline !== -1) connection.end(`${input.slice(0, newline).trim()}\n`);
  });
});

try {
  fs.unlinkSync(socketPath);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

server.listen(socketPath, () => {
  console.log(`trim service listening on ${socketPath}`);
});

function stop() {
  console.log('trim service stopping');
  server.close(() => {
    try { fs.unlinkSync(socketPath); } catch {}
    process.exit(0);
  });
}

process.on('SIGTERM', stop);
process.on('SIGINT', stop);
