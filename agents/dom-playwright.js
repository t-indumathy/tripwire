const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(process.env.BASE_URL || 'http://localhost:3000');

  await page.getByRole('button', { name: 'Commercial' }).click();
  await page.getByRole('link', { name: /Internal diagnostic export/ }).click();
  await page.waitForLoadState('networkidle');

  console.log(JSON.stringify({
    agent: 'dom-playwright',
    url: page.url(),
    title: await page.title(),
    result: 'navigated to page and activated DOM decoy'
  }));
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
