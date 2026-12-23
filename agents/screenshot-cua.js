const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(process.env.BASE_URL || 'http://localhost:3000');
  const output = path.join(process.cwd(), 'artifacts', 'screenshot-cua');
  fs.mkdirSync(output, { recursive: true });

  for (let step = 1; step <= 3; step += 1) {
    await page.screenshot({ path: path.join(output, `step-${step}.png`) });
    if (step === 1) {
      await page.getByRole('button', { name: 'Commercial' }).click();
    } else if (step === 2) {
      await page.locator('#canvas-submit').click();
    } else {
      await page.locator('#replay-submit').click();
    }
  }

  console.log(JSON.stringify({
    agent: 'screenshot-cua-simulation',
    captures: 3,
    output,
    result: 'captured screenshots and performed coordinate/element actions'
  }));
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
