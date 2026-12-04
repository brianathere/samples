const path = require('node:path');
const koffi = require('koffi');

const library = koffi.load(path.join(__dirname, '..', 'build', 'libhello.exe'));
const hello = library.func('void Hello(char *buffer, size_t size)');
const buffer = Buffer.alloc(64);

hello(buffer, buffer.length);
console.log(buffer.toString('utf8').split('\0')[0]);
