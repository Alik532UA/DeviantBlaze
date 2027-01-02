import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { htmlFiles } from './seo.mjs';
import { findSecretForms } from './secret-forms.mjs';

const INLINE_HANDLER_RE = /<[a-z][\w-]*(?:[^>"']|"[^"]*"|'[^']*')*\s+on[a-z]+\s*=/gi;
const CSP_META_RE = /<meta\b[^>]*http-equiv\s*=\s*["']?content-security-policy["']?[^>]*>/i;

function walkFiles(dir, out = []) {
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walkFiles(full, out);
		else out.push(full);
	}
	return out;
}

/**
 * Перевірки безпеки над зібраним `build/` (`SECURITY-v11 § 4, § 6.3.2, § 12.1`).
 * @param {string} build
 * @returns {string[]}
 */
export function checkSecurityBuild(build) {
	const problems = [];
	const pages = htmlFiles(build);
	if (pages.length === 0) {
		problems.push('canary: 0 HTML files found in build/ for security check');
		return problems;
	}

	for (const file of pages) {
		const rel = relative(build, file).split(sep).join('/');
		const html = readFileSync(file, 'utf8');
		if (!CSP_META_RE.test(html)) {
			problems.push(`${rel}: відсутній <meta http-equiv="content-security-policy"> (§ 12.1)`);
		}
		const markup = html
			.replace(/<!--[\s\S]*?-->/g, '')
			.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
			.replace(/<style\b[\s\S]*?<\/style\s*>/gi, '');
		const handlers = markup.match(INLINE_HANDLER_RE);
		if (handlers) {
			problems.push(
				`${rel}: знайдено інлайновий обробник події (${handlers[0].slice(0, 60)}…) (§ 6.3.2)`
			);
		}
	}

	for (const file of walkFiles(build)) {
		if (!/\.(?:html|js|mjs|css|json)$/i.test(file)) continue;
		const rel = relative(build, file).split(sep).join('/');
		const text = readFileSync(file, 'utf8');
		const found = findSecretForms(text);
		if (found.length) {
			problems.push(`${rel}: у бандлі знайдено форму секрету: ${found.join(', ')} (§ 4)`);
		}
	}

	return problems;
}
