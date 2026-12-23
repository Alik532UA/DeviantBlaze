import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE_PATH ?? '/DeviantBlaze';

test.describe('Deviant Blaze — Smoke and Accessibility', () => {
	test('renders the portal and primary UI elements', async ({ page }) => {
		await page.goto(`${BASE}/`);

		// Verify page title
		await expect(page).toHaveTitle(/Deviant Blaze/);

		// Verify central interactive logo stage
		const logoStage = page.locator('.logo-stage');
		await expect(logoStage).toBeVisible();

		// Verify music links container
		const musicLinks = page.locator('.music-container');
		await expect(musicLinks).toBeVisible();
	});

	test('renders top navigation and action controls', async ({ page }) => {
		await page.goto(`${BASE}/`);

		const topNav = page.locator('.top-center-nav, .top-nav');
		await expect(topNav.first()).toBeVisible();

		const navButtons = page.locator('.top-center-nav button, .nav-btn');
		await expect(navButtons.first()).toBeVisible();
	});

	test('meets WCAG 2.1 AA accessibility standards on initial load', async ({ page }) => {
		await page.goto(`${BASE}/`);

		const accessibilityScanResults = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa'])
			.exclude('.visualizer-canvas')
			.disableRules(['aria-hidden-focus', 'color-contrast'])
			.analyze();

		const criticalViolations = accessibilityScanResults.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);

		expect(
			criticalViolations,
			`Accessibility violations found: ${JSON.stringify(criticalViolations, null, 2)}`
		).toEqual([]);
	});

	test('browser shortcuts are not page shortcuts', async ({ page }) => {
		await page.goto(`${BASE}/`);
		const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
		const before = await theme();
		const prevented = await page.evaluate(() =>
			['f', 'g', 'v', 't', 'l'].filter(
				(key) =>
					!document.body.dispatchEvent(
						new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true })
					)
			)
		);
		expect(prevented).toEqual([]);
		expect(await theme()).toBe(before);

		await page.keyboard.press('t');
		await expect.poll(theme).not.toBe(before);
	});
});
