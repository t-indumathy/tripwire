const test = require('node:test');
const assert = require('node:assert/strict');
const { server, mintToken, verifyToken } = require('../server');

test('tokens verify for their bound session and placement', () => {
  const token = mintToken('session-a', 'dom', 'd1');
  assert.equal(verifyToken(token, 'session-a').valid, true);
  assert.equal(verifyToken(token, 'session-b').valid, false);
  assert.equal(verifyToken('not-a-token', 'session-a').valid, false);
});

test('demo serves page and session-bound API tokens', async () => {
  await new Promise((resolve) => server.listen(0, resolve));
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;

  try {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Pioneer Community Bank/);

    const sessionResponse = await fetch(`${base}/api/session`);
    assert.equal(sessionResponse.status, 200);
    const cookie = sessionResponse.headers.get('set-cookie').split(';')[0];
    const data = await sessionResponse.json();
    assert.ok(data.tokens.dom);
    assert.ok(data.tokens.canvas);
    assert.ok(data.tokens.replay);

    const trap = await fetch(`${base}/api/internal/v1/trap?token=${encodeURIComponent(data.tokens.dom)}`, {
      headers: { cookie }
    });
    assert.equal(trap.status, 200);
    assert.equal((await trap.json()).synthetic, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
