const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(process.env.BASE_URL || 'http://localhost:3000');
  const output = path.join(process.cwd(), 'artifacts', 'live-video');
  fs.mkdirSync(output, { recursive: true });

  const session = await page.context().newCDPSession(page);
  await session.send('Page.startScreencast', {
    format: 'png',
    quality: 70,
    maxWidth: 1280,
    maxHeight: 900,
    everyNthFrame: 1
  });

  let frameCount = 0;
  session.on('Page.screencastFrame', async (frame) => {
    fs.writeFileSync(path.join(output, `frame-${String(++frameCount).padStart(3, '0')}.png`), Buffer.from(frame.data, 'base64'));
    await session.send('Page.screencastFrameAck', { sessionId: frame.sessionId });
  });

  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'Commercial' }).click();
  await page.waitForTimeout(250);
  await page.locator('#replay-submit').click();
  await page.waitForTimeout(250);
  await session.send('Page.stopScreencast');

  console.log(JSON.stringify({
    agent: 'live-video-simulation',
    frames: frameCount,
    output,
    result: 'received CDP screencast frames and performed actions'
  }));
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
