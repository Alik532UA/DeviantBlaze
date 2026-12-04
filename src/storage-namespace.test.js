import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PROJECT_PREFIX, storagePrefixFor } from './lib/services/storagePrefix.js';

describe('STORAGE-NAMESPACE-v10', () => {
	it('registers production and development prefixes in project context', () => {
		const context = readFileSync('PROJECT-CONTEXT.md', 'utf8');

		expect(context).toContain(`| **PROJECT_PREFIX**        | \`${PROJECT_PREFIX}\``);
		expect(context).toContain('| **STORAGE_PREFIX (dev)**  | `deviantblaze-dev_`');
	});

	it('provides a non-overlapping namespace per environment', () => {
		const prod = storagePrefixFor('prod');
		const dev = storagePrefixFor('dev');

		expect(prod).toBe('deviantblaze_');
		expect(dev).toBe('deviantblaze-dev_');
		expect(dev.startsWith(prod)).toBe(false);
	});

	it('keeps every shared-origin registry prefix non-overlapping', () => {
		const context = readFileSync('PROJECT-CONTEXT.md', 'utf8');
		const section =
			context.split('### Реєстр усіх namespace на спільному origin')[1]?.split('\n## ')[0] ?? '';
		const prefixes = [
			...section.matchAll(/^\|\s*[^|]+\|\s*`([^`]+)`\s*\|\s*`([^`]+)`\s*\|/gm)
		].flatMap((match) => [match[1], match[2]]);

		expect(prefixes).toContain(PROJECT_PREFIX);
		expect(prefixes).toContain(storagePrefixFor('dev'));
		const overlaps = prefixes.flatMap((a, i) =>
			prefixes
				.filter((b, j) => i !== j && (a.startsWith(b) || b.startsWith(a)))
				.map((b) => `${a} → ${b}`)
		);
		expect(overlaps).toEqual([]);
	});

	it('supplies the stable, configured key to the first-frame script', () => {
		const app = readFileSync('src/app.html', 'utf8');
		const layout = readFileSync('src/routes/+layout.svelte', 'utf8');

		expect(layout).toContain(
			'<meta name="theme-first-frame" content={`${STORAGE_PREFIX}theme`} />'
		);
		expect(app).toContain('meta[name="theme-first-frame"]');
		expect(app).not.toContain("localStorage.getItem('deviantblaze_theme')");
	});
});
