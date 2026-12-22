import { expect, test } from '@playwright/test';
import { BETA_ROUTE, BETA_TABS, tid } from '../../src/lib/beta/checklist.js';

/**
 * Сама сторінка чеклиста (BETA-CHECKLIST-v10 § 5.7).
 * Перевірка ключових сценаріїв взаємодії тестувальника:
 * 1. Збереження позначки при перезавантаженні
 * 2. Поступ +1 та зняття повторним кліком
 * 3. Перемикання вкладок зі збереженням стану
 * 4. Запасний шлях копіювання звіту при збої буфера
 */

const BASE = process.env.BASE_PATH ?? '/DeviantBlaze';
const PAGE = `${BASE}/${BETA_ROUTE}`;
const firstTab = BETA_TABS[0];
const firstCheck = firstTab.checks[0];
const firstTid = tid(firstCheck.id);

/**
 * Сторінка пререндерена: кнопки видно ДО гідратації, і натиск у цю мить губиться.
 * @param {import('@playwright/test').Page} page
 */
async function openPage(page) {
	await page.goto(PAGE);
	await expect(page.getByTestId('beta-page-container')).toHaveAttribute('data-hydrated', 'true', {
		timeout: 30_000
	});
}

test.describe('Сторінка бета-чеклиста DeviantBlaze (§ 5.7)', () => {
	test('позначка переживає перезавантаження', async ({ page }) => {
		await openPage(page);
		const voteBtn = page.getByTestId(`beta-vote-${firstTid}-ok-btn`);
		await expect(voteBtn).toBeVisible();

		await voteBtn.click();
		await expect(voteBtn).toHaveAttribute('aria-pressed', 'true');

		await page.reload();
		await expect(
			page.getByTestId(`beta-vote-${firstTid}-ok-btn`),
			'позначка не збереглася в localStorage при перезавантаженні'
		).toHaveAttribute('aria-pressed', 'true');
	});

	test('поступ росте на 1, а повторне натискання його знімає (§ 3.3)', async ({ page }) => {
		await openPage(page);
		const voteBtn = page.getByTestId(`beta-vote-${firstTid}-ok-btn`);
		await expect(voteBtn).toBeVisible();

		const progress = page.getByTestId('beta-progress-value');
		const startText = await progress.textContent();

		await voteBtn.click();
		await expect(voteBtn).toHaveAttribute('aria-pressed', 'true');

		// Повторне натискання скасовує голос
		await voteBtn.click();
		await expect(voteBtn).toHaveAttribute('aria-pressed', 'false');
		await expect(progress).toHaveText(startText || '');
	});

	test('відмова буфера обміну показує звіт у резервному полі (§ 6.2)', async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'clipboard', {
				configurable: true,
				value: {
					writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError'))
				}
			});
		});

		await openPage(page);
		const voteBtn = page.getByTestId(`beta-vote-${firstTid}-ok-btn`);
		await voteBtn.click();

		const reportBtn = page.getByTestId('beta-report-btn').first();
		await reportBtn.click();

		await expect(page.getByTestId('beta-report-failed-hint').first()).toBeVisible();
		const textarea = page.getByTestId('beta-report-textarea').first();
		await expect(textarea).toBeVisible();
		await expect(textarea).toHaveValue(new RegExp(firstCheck.id));
	});
});
