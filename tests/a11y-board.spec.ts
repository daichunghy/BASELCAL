import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const wcagTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

for (const theme of ['light', 'dark'] as const) {
  test(`course board has no serious WCAG A/AA axe findings (1280 px, ${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((value) => localStorage.setItem('basel-ds-theme', JSON.stringify(value)), theme);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'UniBasel DS Planner' })).toBeVisible();
    if (theme === 'dark') await expect(page.locator('body')).toHaveClass(/\bdark\b/);
    else await expect(page.locator('body')).not.toHaveClass(/\bdark\b/);
    await expect(page.getByRole('button', { name: /Copy course code 12246/i }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const result = await new AxeBuilder({ page }).withTags(wcagTags).analyze();
    const blockers = result.violations
      .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
      .map(({ id, impact, nodes }) => ({ id, impact, count: nodes.length, first: nodes[0]?.target }));
    expect(blockers).toEqual([]);
  });
}

test('keyboard drag handle and course actions are separate controls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const card = page.locator('[data-rfd-draggable-id="M-12246"]');
  const handle = card.getByRole('button', { name: /Drag Numerical Methods for Partial Differential Equations/i });
  const copy = card.getByRole('button', { name: 'Copy course code 12246' });
  await expect(handle).toHaveAccessibleDescription(/space bar to start a drag/i);
  await expect(copy).toBeVisible();
  await expect(handle.getByRole('button')).toHaveCount(0);

  await handle.focus();
  await page.keyboard.press('Space');
  const live = page.locator('[aria-live="assertive"]');
  await expect(live).toContainText(/lifted/i);
  await page.keyboard.press('Escape');
  await expect(live).toContainText(/cancelled/i);
  await expect(handle).toBeFocused();
});

test('mobile still offers course quick add without a drag handle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('summary.catalog-summary').click();
  await expect(page.locator('details.catalog-panel')).toHaveJSProperty('open', true);
  const card = page.locator('[data-rfd-draggable-id="M-12246"]');
  await expect(card.getByRole('button', { name: /Drag Numerical Methods for Partial Differential Equations/i })).toHaveCount(0);
  await card.getByRole('button', { name: /^Add Numerical Methods/i }).click();
  await expect(page.locator('[data-rfd-draggable-id="M-12246_planned"]')).toHaveCount(1);
});
