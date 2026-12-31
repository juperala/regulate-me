import { expect, test, type Page } from '@playwright/test';

const reading = async (p: Page) => {
  let m: RegExpMatchArray | null = null;
  await expect.poll(async () => { m = ((await p.getByRole('img').getAttribute('aria-label')) ?? '').match(/([+-]\d+) s\/d, (\d+)°, ([\d.]+) ms/); return !!m; }, { timeout: 20_000 }).toBe(true);
  return { rate: Number(m![1]), amplitude: Number(m![2]), beat: Number(m![3]) };
};
const settle = (p: Page) => p.waitForTimeout(3200).then(() => reading(p));

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  (page as unknown as { errors: string[] }).errors = errors;
  await page.goto('/?seed=5&gfx=low');
  await page.click('#start');
});
test.afterEach(async ({ page }) => {
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
  await expect(page.locator('#nogl')).toBeHidden();
  // The whole game fits the screen: nothing scrolls
  expect(await page.evaluate(() => [document.documentElement, document.querySelector('main')!, document.querySelector('aside')!].every((e) => e.scrollWidth <= innerWidth && e.scrollHeight <= innerHeight))).toBe(true);
});

test('start screen: choices shape the game', async ({ page }) => {
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Regulate Me!');
  await expect(page.locator('#movement')).toHaveValue('nh35');
  await expect(page.locator('#movement option')).toHaveText(['TMI / SII NH35A', 'ETA 2824-2', 'Sellita SW200-1']);
  await page.check('#who-enthusiast');
  await page.click('#start');
  await expect(page.locator('#popup')).toContainText('Task 1 of 2');
  await expect(page.locator('#popup')).toContainText('±5 s/d');
  await page.click('#close');
  await expect(page.locator('#popup')).toBeHidden();
  await expect(page.locator('#task')).toContainText('±5 s/d');
  await expect(page.locator('#hint')).toHaveCount(0);
  await expect(page.locator('#cw span')).toHaveText('−');
  await page.reload();
  await expect(page.locator('#popup')).toContainText('Task 1 of 2'); await page.keyboard.press('Escape');
  await page.click('#menu');
  await expect(page.locator('#who-enthusiast')).toBeChecked();
});

test('beginners start with the lever tutorial', async ({ page }) => {
  await expect(page.locator('#popup h2')).toHaveText('The balance keeps time');
  await expect(page.locator('#tag-regulator')).toBeVisible();
  await page.click('#tutorial-next');
  await page.click('#close');
  await page.click('#ccw'); await page.click('#ccw');
  await expect(page.locator('#task .met')).toBeVisible();
  expect((await settle(page)).rate).toBeGreaterThan(25);
  await page.click('#tutorial-on');
  await page.click('#close');
  for (let i = 0; i < 3; i++) await page.click('#cw');
  await expect(page.locator('#task .met')).toBeVisible();
  expect((await settle(page)).beat).toBeGreaterThan(0.9);
  await page.click('#tutorial-on'); await page.click('#tutorial-next');
  await expect(page.locator('#popup')).toContainText('Task 1 of 2');
  await page.click('#close');
  await page.click('#menu');
  await expect(page.locator('#start')).toHaveText('Continue: Correct the rate');
});

test('practice: read five watches', async ({ page }) => {
  await page.goBack();
  await page.click('#practice-read');
  await expect(page.locator('#popup')).toContainText('at least 4 of 5');
  await page.click('#close');
  for (let i = 0; i < 5; i++) {
    const r = await reading(page);
    const fault = r.beat > 0.8 ? 'beatError' : r.amplitude < 220 ? 'lowAmplitude' : r.rate > 14 ? 'fast' : r.rate < -14 ? 'slow' : 'healthy';
    await page.click(`#fault-${fault}`);
    await expect(page.locator('#popup h2')).toHaveText('Correct.');
    await page.click('#next');
  }
  await expect(page.locator('#popup h2')).toHaveText('5 of 5 correct');
  await page.click('#next-level');
  await expect(page.locator('#popup')).toContainText('Step 1 of 4'); // back into the main flow
});

/** From the first tutorial popup to a started task 1. */
const skipTutorial = async (p: Page) => {
  await p.click('#tutorial-next');
  for (let i = 0; i < 2; i++) { await p.click('#close'); await p.click('#tutorial-on'); }
  await p.click('#tutorial-next');
  await expect(p.locator('#popup')).toContainText('Task 1 of 2');
  await p.click('#close');
};

test('task 1, then task 2, with the buttons', async ({ page }) => {
  const clicks = async (id: string, n: number) => { for (let i = 0; i < n; i++) await page.click(id); };
  const correctRate = async () => {
    // Starts on coarse steps, ends on fine
    let r = await reading(page);
    await clicks(r.rate > 0 ? '#cw' : '#ccw', Math.round(Math.abs(r.rate) / 17.7));
    r = await settle(page);
    if (Math.abs(r.rate) > 10) { // otherwise it is about to complete by itself
      await page.click('#step');
      await clicks(r.rate > 0 ? '#cw' : '#ccw', Math.round(Math.abs(r.rate) / 1.77));
    }
    await expect(page.locator('#popup h2')).toHaveText('Completed', { timeout: 20_000 });
  };
  await skipTutorial(page);
  await page.waitForTimeout(4000); // an untouched watch must not complete by itself
  await expect(page.locator('#popup')).toBeHidden();
  await correctRate();
  await page.click('#next-level');

  await expect(page.locator('#popup')).toContainText('Task 2 of 2');
  await page.click('#close');
  const before = await reading(page);
  if ((await page.locator('#step').textContent())?.startsWith('Fine')) await page.click('#step');
  const n = Math.round(before.beat / 0.39);
  await clicks('#cw', n);
  let after = await settle(page);
  if (after.beat > before.beat) { await clicks('#ccw', 2 * n); after = await settle(page); }
  expect(after.beat).toBeLessThanOrEqual(0.6);
  await page.click('#pick-regulator');
  await correctRate();
  await expect(page.locator('#next-level')).toHaveText('Next: Free bench');
});

for (const [id, name] of [['eta2824-2', 'ETA 2824-2'], ['sw200-1', 'Sellita SW200-1']] as const) test(`${name}: own model, texts, direction and progress`, async ({ page }) => {
  await page.click('#menu');
  await page.selectOption('#movement', id);
  await expect(page.locator('#home .note')).toContainText(name);
  await page.click('#start');
  await page.click('#tutorial-next');
  await expect(page.locator('#popup')).toContainText('fork');
  await page.click('#close');
  await expect(page.locator('#cw span')).toHaveText('+ faster'); // the other way round from the NH35
  await page.click('#cw'); await page.click('#cw');
  await expect(page.locator('#task .met')).toBeVisible();
  expect((await settle(page)).rate).toBeGreaterThan(25);
  await page.click('#tutorial-on'); await page.click('#close');
  await page.click('#tutorial-on'); await page.click('#tutorial-next');
  await expect(page.locator('#popup')).toContainText('Task 1 of 2');
  await page.click('#close');
  await page.waitForTimeout(1500);
  const before = await reading(page);
  // Drag the fork, right of the jewel, downwards: towards +
  const box = (await page.locator('#scene').boundingBox())!;
  const size = Math.min(box.width / 12.5, box.height / 11.5);
  const x = box.x + box.width / 2 + 3.1 * size, y = box.y + box.height * 0.4; // the close-up sits a tenth above the middle
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x, y + 40, { steps: 5 }); await page.mouse.up();
  expect((await settle(page)).rate).toBeGreaterThan(before.rate + 15);
  await page.reload();
  await page.click('#close'); await page.click('#menu');
  await expect(page.locator('#movement')).toHaveValue(id);
  await expect(page.locator('#start')).toHaveText('Continue: Correct the rate');
  await page.selectOption('#movement', 'nh35');
  await expect(page.locator('#start')).toHaveText('Start'); // progress is kept per movement
});

test('dragging the regulator tip changes the rate; Finnish works', async ({ page }) => {
  await skipTutorial(page);
  await page.waitForTimeout(2500);
  const before = await reading(page);
  const box = (await page.locator('#scene').boundingBox())!;
  // The tip sits below and right of the jewel.
  const size = Math.min(box.width / 12.5, box.height / 11.5);
  const x = box.x + box.width / 2 + 2.6 * size, y = box.y + box.height * 0.4 + 1.7 * size;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + 30, y - 40, { steps: 5 }); await page.mouse.up();
  expect((await settle(page)).rate).toBeGreaterThan(before.rate + 15);
  await page.click('#menu');
  await page.selectOption('#language', 'fi');
  await expect(page.locator('.tag')).toHaveText('Opi säätämään kelloa');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
});

test.describe('in a Finnish browser', () => {
  test.use({ locale: 'fi-FI' });
  test('the game opens in Finnish, and a choice of English is remembered', async ({ page }) => {
    await page.click('#menu');
    await expect(page.locator('.tag')).toHaveText('Opi säätämään kelloa');
    await page.selectOption('#language', 'en');
    await page.reload();
    await expect(page.locator('.tag')).toHaveText('Learn to regulate a watch');
  });
});
