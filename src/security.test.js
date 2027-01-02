// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { svelteKitConfig } from '../vite.config.js';

/**
 * SECURITY-v11 § 16 — інваріанти безпеки по джерелах для DeviantBlaze.
 */

const ROOT = process.cwd();

function walk(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walk(full, out);
		else out.push(full.replace(/\\/g, '/'));
	}
	return out;
}

const sources = walk(join(ROOT, 'src'))
	.filter((f) => /\.(js|svelte|html|css)$/.test(f))
	.filter((f) => !/\.(test|spec)\.js$/.test(f))
	.map((f) => f.slice(ROOT.replace(/\\/g, '/').length + 1));

const read = (path) => readFileSync(join(ROOT, path), 'utf8');

const withoutComments = (source) =>
	source
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/\/\*[\s\S]*?\*\//g, '')
		.replace(/(^|[^:])\/\/.*$/gm, '$1');

const appHtml = read('src/app.html');
const viteConfig = read('vite.config.js');
const directives = svelteKitConfig?.csp?.directives ?? {};

describe('безпека — джерела (SECURITY-v11)', () => {
	it('перевірка жива: джерела знайдено', () => {
		expect(sources.length, 'сканер шукає не там').toBeGreaterThan(15);
	});

	it('немає eval, Function і заборонених викликів (SECURITY-v11 § 13)', () => {
		const bad = sources.filter((f) =>
			/(?<![\w$])(?:eval|Function|document\.write)\s*\(|\bset(?:Timeout|Interval)\s*\(\s*['"`]/.test(
				withoutComments(read(f))
			)
		);
		expect(bad, `заборонені конструкції:\n${bad.join('\n')}`).toEqual([]);
	});

	it('кожен {@html} санітизований через #lib/security/ або статичні іконки (SECURITY-v11 § 5.2, § 5.3)', () => {
		const bad = [];
		for (const file of sources.filter((f) => f.endsWith('.svelte'))) {
			const content = withoutComments(read(file));
			const importsJsonLd =
				/import\s+\{[^}]*\bjsonLdScript\b[^}]*\}\s+from\s+['"]#lib\/security\/jsonLd\.js['"]/.test(
					content
				);
			const importsSanitize =
				/import\s+\{[^}]*\bsanitizeHtml\b[^}]*\}\s+from\s+['"]#lib\/security\//.test(content);
			for (const match of content.matchAll(/\{@html\s+([^}]+)\}/g)) {
				const expression = match[1].trim();
				const isStaticIcon =
					/^(?:getIcon\(|isFullscreen\s*\?\s*getIcon\(|icon(?:Data)?\.svg$)/.test(expression);
				const isJsonLd = importsJsonLd && /\bjsonLdScript\s*\(/.test(expression);
				const isSanitized = importsSanitize && /\bsanitizeHtml\s*\(/.test(expression);
				if (!isStaticIcon && !isJsonLd && !isSanitized) {
					bad.push(`${file}: {@html ${expression.slice(0, 60)}}`);
				}
			}
		}
		expect(bad, `неперевірений {@html}:\n${bad.join('\n')}`).toEqual([]);
	});
});

describe('безпека — CSP (SECURITY-v11 § 6, § 12.1)', () => {
	it("script-src не має 'unsafe-inline' (§ 6.1)", () => {
		const scriptSrc = directives['script-src'] ?? [];
		expect(scriptSrc.length, 'директиву script-src не знайдено').toBeGreaterThan(0);
		expect(scriptSrc).not.toContain('unsafe-inline');
	});

	it('static meta-CSP не містить frame-ancestors, report-uri, sandbox (§ 12.1)', () => {
		const forbidden = ['frame-ancestors', 'report-uri', 'sandbox'].filter(
			(d) => directives[d] !== undefined
		);
		expect(forbidden, `не підтримуються у <meta http-equiv>: ${forbidden.join(', ')}`).toEqual([]);
	});

	it('хеш інлайн-скрипта рахується з app.html, а не вписаний рядком (§ 6.3.1)', () => {
		expect(/readFileSync\(['"]src\/app\.html['"]/.test(viteConfig)).toBe(true);
		expect(/'sha256-[A-Za-z0-9+/=]{20,}'/.test(viteConfig)).toBe(false);
	});

	it('усі зовнішні https-хости ресурсів із app.html дозволені в CSP (§ 12.1)', () => {
		const resourceHosts = [
			...appHtml
				.replace(/<!--[\s\S]*?-->/g, '')
				.matchAll(/<(?:link|script)\b[^>]*\b(?:href|src)=["'](https:\/\/[^/"']+)/gi)
		].map((m) => m[1]);
		const cspHosts = new Set(
			Object.values(directives)
				.flat()
				.filter((v) => typeof v === 'string' && v.startsWith('https://'))
		);
		const missing = [...new Set(resourceHosts)].filter((host) => !cspHosts.has(host));
		expect(missing, `зовнішні хости з app.html відсутні в CSP: ${missing.join(', ')}`).toEqual([]);
	});

	it('власні інлайн-скрипти стоять ПІСЛЯ %sveltekit.head% (§ 6.3)', () => {
		const head = appHtml.indexOf('%sveltekit.head%');
		expect(head, '%sveltekit.head% не знайдено').toBeGreaterThan(-1);

		const early = [...appHtml.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)]
			.map((m) => m.index ?? -1)
			.filter((index) => index < head);

		expect(early, 'інлайн-скрипт вище мета-політики').toEqual([]);
	});
});
