import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Agent, request } from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { build } from '../fixtures/dependency-canvas.mjs';

const { instanceSignature, readerSession } = await import(pathToFileURL(path.join(build, 'server/reader-session.js')));

test('accepted stop revokes entry and dispatch while an admitted response can finish', async t => {
  const key = 'e'.repeat(64);
  const challenge = 'a'.repeat(32);
  const proof = instanceSignature(key, 'proof', challenge);
  const control = { 'X-Aftertaste-Challenge': challenge, 'X-Aftertaste-Stop': instanceSignature(key, 'stop', challenge) };
  let stops = 0;
  let admitted;
  const held = new Promise(resolve => { admitted = resolve; });
  const seen = [];

  async function listen(session) {
    const server = session.serverFactory((req, res) => {
      seen.push(req.method);
      if (req.url === '/hold') admitted(res);
      else res.writeHead(200).end('handled');
    });
    t.after(() => {
      server.closeAllConnections();
      return new Promise(resolve => server.close(resolve));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    t.after(() => agent.destroy());
    let socket;
    const send = (path, { method = 'GET', headers = {}, reuse = false, sameSocket = false } = {}) => new Promise((resolve, reject) => {
      const call = request({ hostname: '127.0.0.1', port: server.address().port, path, method, headers,
        agent: reuse ? agent : false, signal: AbortSignal.timeout(5000) }, res => {
        const reused = reuse && res.socket === socket;
        if (reuse) socket = res.socket;
        let body = '';
        res.setEncoding('utf8').on('data', chunk => { body += chunk; });
        res.on('error', reject);
        res.on('end', () => {
          if (sameSocket && !reused) return reject(new Error('expected the original HTTP connection'));
          resolve({ status: res.statusCode, headers: res.headers, body });
        });
      });
      call.on('error', reject).end();
    });
    return { entry: session.entryPath, send };
  }

  const json = { Accept: 'application/json' };
  async function authorize(instance) {
    const reply = await instance.send(instance.entry, { headers: json });
    assert.equal(reply.status, 200);
    const { username, password } = JSON.parse(reply.body);
    return { Authorization: 'Basic ' + Buffer.from(username + ':' + password).toString('base64') };
  }

  const old = await listen(readerSession({ key, stop: () => { stops++; } }));
  const other = await listen(readerSession());
  const auth = await authorize(old);
  const otherAuth = await authorize(other);
  assert.equal((await old.send('/read', { headers: auth, reuse: true })).status, 200);
  assert.equal((await old.send('/write', { method: 'PUT', headers: auth })).status, 200);
  assert.equal((await old.send('/', { method: 'POST', headers: { ...control, 'X-Aftertaste-Stop': 'invalid' } })).status, 403);
  assert.equal(stops, 0);
  assert.equal((await old.send(old.entry, { headers: json })).status, 200);

  const pending = old.send('/hold', { headers: auth });
  // Observe any early rejection even when a later assertion fails.
  void pending.catch(() => {});
  const response = await held;
  const accepted = await old.send('/', { method: 'POST', headers: control });
  assert.equal(accepted.status, 204);
  assert.ok(accepted.headers['x-aftertaste-proof'] === proof);
  assert.equal(stops, 1);

  assert.equal((await old.send(old.entry, { headers: json, reuse: true, sameSocket: true })).status, 403);
  const handshake = await old.send(old.entry, { headers: { ...auth, 'X-Aftertaste-Session': '1' } });
  assert.equal(handshake.status, 403);
  assert.ok(!('www-authenticate' in handshake.headers));
  assert.equal((await old.send(old.entry)).status, 403);
  assert.equal((await old.send('/read', { headers: auth, reuse: true, sameSocket: true })).status, 403);
  assert.equal((await old.send('/write', { method: 'PUT', headers: auth, reuse: true, sameSocket: true })).status, 403);
  const presence = await old.send('/', { method: 'HEAD', headers: control });
  assert.equal(presence.status, 403);
  assert.ok(presence.headers['x-aftertaste-proof'] === proof);
  assert.equal((await old.send('/', { method: 'POST', headers: control })).status, 204);
  assert.equal((await old.send('/read', { headers: auth })).status, 403);
  assert.deepEqual(seen, ['GET', 'PUT', 'GET']);
  response.writeHead(200).end('admitted before stop');
  assert.equal((await pending).body, 'admitted before stop');

  assert.equal((await other.send('/read', { headers: otherAuth })).status, 200);
  const fresh = await listen(readerSession({ key: 'f'.repeat(64), stop: () => {} }));
  assert.equal((await fresh.send(old.entry, { headers: json })).status, 403);
  assert.equal((await fresh.send('/read', { headers: auth })).status, 403);
  assert.equal((await fresh.send('/read', { headers: await authorize(fresh) })).status, 200);
  t.diagnostic('Old entry and session returned 403 on the original connection. New dispatches: 0. Admitted response finished. Active and new instances authorized independently.');
});
