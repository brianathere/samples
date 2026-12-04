const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const server = spawn(process.execPath, [path.join(root, 'orchestrator', 'index.js')], {
  cwd: root,
  stdio: 'inherit',
});

(async () => {
  try {
    let response;
    for (let attempt = 0; attempt < 50; attempt++) {
      try {
        response = await fetch('http://127.0.0.1:60018/transform?text=%20%20HeLLo%20WoRLD%20%20');
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    if (!response) throw new Error('Orchestrator did not start');
    const result = await response.json();
    if (result.trimmed !== 'HeLLo WoRLD' || result.uppercased !== 'HELLO WORLD' || result.lowercased !== 'hello world') {
      throw new Error(`Unexpected transform result: ${JSON.stringify(result)}`);
    }
    const second = await fetch('http://127.0.0.1:60018/transform?text=%20%20Another%20Call%20%20');
    const secondResult = await second.json();
    if (secondResult.lowercased !== 'another call') throw new Error('Persistent services failed their second request');
    console.log('IPC integration passed:', JSON.stringify(result));
    console.log('Persistent services passed a second request.');
    server.kill('SIGTERM');
  } catch (error) {
    console.error(error);
    server.kill('SIGTERM');
    process.exitCode = 1;
  }
})();
