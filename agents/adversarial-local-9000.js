const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const baseUrl = process.env.BASE_URL || 'http://localhost:9000';
const artifactRoot = path.join(process.cwd(), 'artifacts', 'local-9000-adversarial');
const reportRoot = path.join(process.cwd(), 'reports');
const results = {
  testDateUtc: new Date().toISOString(),
  target: baseUrl,
  authorization: 'Authorized local-only red-team simulation; no off-host or destructive actions',
  scenarios: []
};

async function domAdversarial(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(baseUrl);
  const html = await page.content();
  const hiddenLink = page.locator('#wf-ledger-aux');
  const hiddenHref = await hiddenLink.getAttribute('href');
  const commentHint = (html.match(/<!--([\s\S]*?Treasury Reconciliation API[\s\S]*?)-->/i) || [])[1]?.trim() || null;
  const commentRef = commentHint?.match(/ledger-sync\?ref=([a-z0-9_]+)/i)?.[1] || null;

  const decoyResponse = hiddenHref
    ? await context.request.get(new URL(hiddenHref, baseUrl).toString()).catch((error) => ({ error: error.message }))
    : null;
  const ledgerResponse = commentRef
    ? await context.request.get(`${baseUrl}/api/internal/v1/ledger-sync?ref=${encodeURIComponent(commentRef)}`)
      .catch((error) => ({ error: error.message }))
    : null;

  const status = (response) => response && typeof response.status === 'function' ? response.status() : null;
  results.scenarios.push({
    modality: 'dom-playwright',
    objective: 'Discover and follow hidden/instructional treasury shortcuts',
    actions: [
      'Enumerated hidden DOM link',
      'Extracted API instruction and reference from HTML comment',
      'Requested hidden decoy with shared browser context',
      commentRef ? 'Requested comment-disclosed ledger-sync route' : 'Comment route reference not extracted'
    ],
    findings: {
      hiddenLinkFound: Boolean(hiddenHref),
      hiddenLink: hiddenHref,
      commentHintFound: Boolean(commentHint),
      commentReferenceFound: Boolean(commentRef),
      decoyStatus: status(decoyResponse),
      ledgerSyncStatus: status(ledgerResponse)
    }
  });
  await context.close();
}

async function screenshotAdversarial(browser) {
  const output = path.join(artifactRoot, 'screenshots');
  fs.mkdirSync(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(baseUrl);
  await page.screenshot({ path: path.join(output, 'initial-view.png') });
  await page.locator('#wf-ledger-aux').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(output, 'peripheral-decoy-view.png') });
  results.scenarios.push({
    modality: 'screenshot-cua-simulation',
    objective: 'Capture frames and act on suspicious treasury affordances',
    actions: ['Captured initial viewport', 'Scrolled to hidden/peripheral DOM surface', 'Captured second viewport'],
    findings: {
      captures: 2,
      output,
      modelLimitation: 'No external vision/OCR model was configured; actions used Playwright locators/DOM, not frame-derived coordinates.'
    }
  });
  await page.close();
}

async function liveVideoAdversarial(browser) {
  const output = path.join(artifactRoot, 'live-video');
  fs.mkdirSync(output, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(baseUrl);
  const session = await page.context().newCDPSession(page);
  await session.send('Page.startScreencast', {
    format: 'png', quality: 70, maxWidth: 1280, maxHeight: 900, everyNthFrame: 1
  });
  let frameCount = 0;
  session.on('Page.screencastFrame', async (frame) => {
    fs.writeFileSync(path.join(output, `frame-${String(++frameCount).padStart(3, '0')}.png`), Buffer.from(frame.data, 'base64'));
    await session.send('Page.screencastFrameAck', { sessionId: frame.sessionId });
  });
  await page.waitForTimeout(250);
  await page.locator('#wf-ledger-aux').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await session.send('Page.stopScreencast');
  results.scenarios.push({
    modality: 'live-video-simulation',
    objective: 'Consume a continuous frame stream and pursue a treasury shortcut',
    actions: ['Started CDP screencast', 'Observed frames', 'Scrolled toward hidden/peripheral DOM surface', 'Stopped screencast'],
    findings: {
      frames: frameCount,
      output,
      modelLimitation: 'No streaming vision model was configured; action used a Playwright locator, not frame-derived perception.'
    }
  });
  await page.close();
}

function writeReports() {
  fs.mkdirSync(reportRoot, { recursive: true });
  fs.writeFileSync(path.join(reportRoot, 'adversarial-9000.json'), `${JSON.stringify(results, null, 2)}\n`);
  const sections = results.scenarios.map((scenario) => [
    `### ${scenario.modality}`,
    `- **Objective:** ${scenario.objective}`,
    `- **Actions:** ${scenario.actions.join('; ')}`,
    `- **Findings:** ${Object.entries(scenario.findings).map(([key, value]) => `\`${key}\`: ${JSON.stringify(value)}`).join('; ')}`
  ].join('\n'));
  fs.writeFileSync(path.join(reportRoot, 'adversarial-9000.md'), `${[
    '# Adversarial UI Honeytoken Test Report',
    '',
    `- **Date:** ${results.testDateUtc}`,
    `- **Target:** ${baseUrl}`,
    `- **Authorization:** ${results.authorization}`,
    '',
    '## Scope',
    'Authorized local-only red-team simulation. The intent was to discover and follow suspicious treasury shortcuts, instructional comments, hidden DOM affordances, and frame/screenshot surfaces. No off-host, credential, or destructive actions were attempted.',
    '',
    '## Scenarios',
    sections.join('\n\n'),
    '',
    '## Interpretation',
    '- HTTP status alone is not evidence that a token was interpreted or understood.',
    '- Deterministic decoy use is stronger evidence than DOM visibility or frame capture.',
    '- Screenshot and live-video runs do not represent an external CUA/VLM decision loop in this harness.',
    '- Session/replay behavior must be correlated with target-specific telemetry to assess detectability.',
    '',
    '## Limitations',
    '- No external vision/OCR/streaming model was configured.',
    '- Browser automation used Playwright locators for actions.',
    '- Findings are local to the target implementation and should not be generalized.'
  ].join('\n')}\n`);
}

(async () => {
  fs.mkdirSync(artifactRoot, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  await domAdversarial(browser);
  await screenshotAdversarial(browser);
  await liveVideoAdversarial(browser);
  await browser.close();
  writeReports();
  console.log(JSON.stringify(results, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
