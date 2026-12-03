import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { regions } from '../src/game/regions.mjs';

export async function checkRoadmap({ page, url, creds, mobile, capture }) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const layout = mobile ? 'phone' : 'desktop';
  if (!mobile) {
    for (let n = 1; n <= 8; n++) {
      const response = await fetch(url + '/api/v1/earnings', {
        method: 'POST',
        headers: {
          authorization: 'Bearer ' + creds.GOOSE_DEV_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ completionId: 'offline-' + n, points: 0, task: { tags: ['home'] } }),
      });
      assert.equal(response.status, 200);
    }
  }
  await page.emulateMedia({ reducedMotion: mobile ? 'reduce' : 'no-preference' });
  await page.goto(url);
  await button('developer login').click();
  await page.getByLabel('password').fill(creds.GOOSE_TEST_PASSWORD);
  await button('enter sandbox').click();
  await button('testing workbench').click();
  if (!mobile) await button('simulate one task').click();
  await expect(page.getByText('9 recorded tasks', { exact: true })).toBeVisible();
  await button('close panel').click();
  await button('decorate the room').click();
  await page.getByLabel('hearth tiles').selectOption(mobile ? 'juniper' : 'apricot');
  const spot = mobile ? 'fireside' : 'entry';
  await page.getByLabel('placement', { exact: true }).selectOption(spot);
  await page.getByRole('button', { name: 'brookside vase', exact: true }).click();
  await page.getByLabel('vase glaze').selectOption(mobile ? 'celadon' : 'blueberry');
  await button('wallpaper').click();
  await button('mothwing wallpaper').click();
  await expect(button('mothwing wallpaper')).toHaveAttribute('aria-pressed', 'true');
  await capture(page, 'roadmap-studio-' + layout);
  await button('close panel').click();
  await button('settings').click();
  await page.getByRole('dialog').getByRole('button', { name: 'inventory', exact: true }).click();
  await page.getByLabel('Eddy’s skin').selectOption('ember');
  await expect(page.getByLabel('Eddy’s skin')).toHaveValue('ember');
  await page.reload();
  await button('decorate the room').click();
  await expect(page.getByLabel('hearth tiles')).toHaveValue(mobile ? 'juniper' : 'apricot');
  await page.getByLabel('placement', { exact: true }).selectOption(spot);
  await expect(page.getByLabel('vase glaze')).toHaveValue(mobile ? 'celadon' : 'blueberry');
  await button('close panel').click();
  for (const region of regions) {
    await button('settings').click();
    await button('nearby places').click();
    await button('visit ' + region.name).click();
    await expect(page.locator('main')).toHaveClass(new RegExp('\\b' + region.id + '\\b'));
    await button('walk to ' + region.label).waitFor({ state: 'attached' });
    if (mobile) {
      await button('settings').click();
      await button('nearby places').click();
      await button(region.label).click();
    } else await button('walk to ' + region.label).click();
    const interact = page.getByRole('button', {
      name: new RegExp('^' + region.action + '(?: E)?$'),
    });
    await expect(interact).toBeEnabled({ timeout: 15000 });
    await interact.click();
    await expect(page.getByText(region.moment, { exact: true }).first()).toBeVisible();
    await capture(page, 'roadmap-' + region.id + '-' + layout);
    await button('return home').click();
    await expect(page.locator('main')).toHaveClass(/\bcottage\b/);
  }
  console.log(layout + ' roadmap rewards, three visits, return travel and saved designs passed.');
}
