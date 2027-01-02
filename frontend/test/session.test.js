import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const key = 'tpo_auth_token';
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const originalFetch = globalThis.fetch;
let server, session, client, auth, students, reports;

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false,
    envDir: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
  });
  session = await server.ssrLoadModule('/src/api/session.js');
  client = await server.ssrLoadModule('/src/api/client.js');
  auth = await server.ssrLoadModule('/src/api/auth.js');
  students = await server.ssrLoadModule('/src/api/students.js');
  reports = await server.ssrLoadModule('/src/api/reports.js');
});

beforeEach(() => {
  const data = new Map([[key, 'first']]);
  globalThis.window = new EventTarget();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: k => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
      removeItem: k => data.delete(k),
    },
  });
  globalThis.fetch = async () => new Response('{}', { status: 401 });
});

after(async () => {
  globalThis.fetch = originalFetch;
  delete globalThis.window;
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete globalThis.localStorage;
  await server.close();
});

test('a late 401 cannot remove a newer login', async () => {
  const pending = client.apiClient('/drives');
  session.saveSession('second');
  await assert.rejects(pending, { status: 401 });
  assert.equal(session.getSessionToken(), 'second');
});

test('concurrent failures notify the current tab once', async () => {
  const changes = [];
  const unsubscribe = session.subscribeToSession(() => changes.push(session.getSessionToken()));
  await Promise.all(['/students', '/drives'].map(path =>
    assert.rejects(client.apiClient(path), { status: 401 })
  ));
  assert.deepEqual(changes, [null]);
  unsubscribe();
});

test('other tabs observe logout, replacement and storage clear, even without an API call', () => {
  const changes = [];
  const unsubscribe = session.subscribeToSession(() => changes.push(session.getSessionToken()));
  const notify = k => window.dispatchEvent(Object.assign(new Event('storage'), { key: k, storageArea: localStorage }));
  notify('sidebar');
  localStorage.removeItem(key);
  notify(key);
  localStorage.setItem(key, 'second');
  notify(key);
  localStorage.removeItem(key);
  notify(null);
  unsubscribe();
  notify(key);
  session.saveSession('third');
  assert.deepEqual(changes, [null, 'second', null]);
});

test('wrong credentials do not send or expire the stored token', async () => {
  globalThis.fetch = async (_, config) => {
    assert.equal(config.headers.Authorization, undefined);
    return new Response('{}', { status: 401 });
  };
  await assert.rejects(auth.loginApi({ email: 'test@example.com', password: 'wrong' }), { status: 401 });
  assert.equal(session.getSessionToken(), 'first');
});

test('permission, server and network errors preserve the session', async () => {
  for (const status of [403, 503]) {
    globalThis.fetch = async () => new Response('{}', { status });
    await assert.rejects(client.apiClient('/drives'), { status });
    assert.equal(session.getSessionToken(), 'first');
  }
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(auth.getMeApi('first'), /offline/);
  assert.equal(session.getSessionToken(), 'first');
});

test('CSV, document and report requests expire only their own session', async () => {
  const file = new File(['resume'], 'resume.pdf', { type: 'application/pdf' });
  for (const request of [
    () => students.validateStudentBatchCsvApi(new File(['row'], 'students.csv')),
    () => students.uploadMyDocumentApi(file),
    () => students.downloadStudentDocumentApi(1),
    () => reports.downloadReportPdfApi(),
  ]) {
    session.saveSession('first');
    const pending = request();
    session.saveSession('second');
    await assert.rejects(pending);
    assert.equal(session.getSessionToken(), 'second');
    await assert.rejects(request());
    assert.equal(session.getSessionToken(), null);
  }
});
