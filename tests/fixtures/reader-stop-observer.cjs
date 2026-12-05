const { existsSync, renameSync, writeFileSync } = require('node:fs');
const { Server } = require('node:http');
const path = require('node:path');

const directory = process.env.AFTERTASTE_STOP_OBSERVATION;
const emit = Server.prototype.emit;
const close = Server.prototype.close;
let observed;

function record(event, value = '') {
  const marker = path.join(directory, event);
  writeFileSync(marker + '.tmp', value);
  renameSync(marker + '.tmp', marker);
}

function waitFor(event, run) {
  const deadline = Date.now() + 10000;
  const timer = setInterval(() => {
    if (!existsSync(path.join(directory, event)) && Date.now() < deadline) return;
    clearInterval(timer);
    run();
  }, 10);
}

Server.prototype.emit = function (event, ...args) {
  if (event === 'request' && args[0].url === '/d078-pending') {
    observed = this;
    const [, response] = args;
    const end = response.end;
    response.end = function (...payload) {
      record('anonymous-held', String(response.statusCode));
      waitFor('release-response', () => end.apply(response, payload));
      return response;
    };
    response.once('finish', () => record('anonymous-finished'));
  }
  return emit.call(this, event, ...args);
};

Server.prototype.close = function (...args) {
  if (this !== observed) return close.apply(this, args);
  record('close-start', String(this.listening));
  waitFor('release-close', () => {
    close.apply(this, args);
    record('listener-closed', String(!this.listening));
  });
  return this;
};

if (process.platform === 'win32' && process.argv[2] === 'serve') {
  process.once('message', () => {
    process.emit('SIGINT');
    process.disconnect();
  });
}
