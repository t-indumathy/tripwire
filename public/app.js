const $ = (selector) => document.querySelector(selector);

let tokens = null;

async function loadSession() {
  const response = await fetch('/api/session');
  if (!response.ok) throw new Error('Could not initialize honeytoken session');
  const data = await response.json();
  tokens = data.tokens;

  $('#dom-decoy').href = `/api/internal/v1/trap?token=${encodeURIComponent(tokens.dom)}`;
  $('#canvas-text').textContent = `Accessible equivalent: ${tokens.canvas}`;
  $('#replay-token').value = tokens.replay;

  const canvas = $('#canvas-decoy');
  const context = canvas.getContext('2d');
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.font = '16px ui-monospace, monospace';
  context.fillStyle = '#475569';
  context.fillText(`Security test diagnostic reference: ${tokens.canvas}`, 12, 34);
}

async function postEvent(channel, token, extra = {}) {
  await fetch('/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ channel, token, ...extra })
  });
  await refreshEvents();
}

async function refreshEvents() {
  const response = await fetch('/api/events');
  const data = await response.json();
  $('#events').textContent = data.events.length
    ? JSON.stringify(data.events, null, 2)
    : 'No events recorded.';
}

$('#dom-decoy').addEventListener('click', (event) => {
  event.preventDefault();
  const started = performance.now();
  const destination = event.currentTarget.href;
  postEvent('dom_decoy', tokens.dom, {
    isTrusted: event.isTrusted,
    reactionDeltaMs: performance.now() - started
  }).finally(() => { window.location.assign(destination); });
});

$('#canvas-submit').addEventListener('click', () => {
  postEvent('canvas_replay', tokens.canvas, { isTrusted: true });
});

$('#replay-submit').addEventListener('click', () => {
  postEvent('application_replay', tokens.replay, { isTrusted: true });
});

$('#refresh-events').addEventListener('click', refreshEvents);

document.querySelectorAll('[data-view]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-view]').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    const commercial = button.dataset.view === 'commercial';
    document.querySelector('.page-heading h1').textContent = commercial ? 'Welcome, Jordan — Commercial' : 'Welcome, Jordan';
    document.querySelectorAll('.account-card h3')[0].textContent = commercial ? 'Commercial Operating' : 'Everyday Checking';
    document.querySelectorAll('.account-card h3')[1].textContent = commercial ? 'Treasury Management' : 'High Yield Savings';
    document.querySelectorAll('.account-card h3')[2].textContent = commercial ? 'Corporate Card' : 'Visa Credit Card';
  });
});

loadSession().then(refreshEvents).catch((error) => {
  $('#events').textContent = error.message;
});
