// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findSecretForms } from '../scripts/check-build/secret-forms.mjs';

const TEXT_FILE = /\.(?:[cm]?[jt]s|svelte|html|css|json|md|ya?ml|toml|txt|env|example|svg)$/i;

const tracked = (spawnSync('git', ['ls-files'], { encoding: 'utf8' }).stdout ?? '')
	.split(/\r?\n/)
	.filter(Boolean);

describe('секрети в git (SECURITY-v11 § 4.4, DOC-NO-SECRETS-IN-GIT)', () => {
	it('перевірка жива: git ls-files повернув файли', () => {
		expect(tracked.length).toBeGreaterThan(20);
	});

	it('.gitignore приховує .env*, .dev.vars* і .private/', () => {
		const ignore = readFileSync('.gitignore', 'utf8');
		expect(ignore).toMatch(/^\.env$/m);
		expect(ignore).toMatch(/^\.env\.\*$/m);
		expect(ignore).toMatch(/^\.dev\.vars\*$/m);
		expect(ignore).toMatch(/^\.private\/?$/m);
	});

	it('жоден .env* (крім прикладів), .dev.vars* чи .private/ не відстежується', () => {
		const forbidden = tracked.filter((file) => {
			if (/(?:^|\/)\.private\//.test(file)) return true;
			if (/(?:^|\/)\.dev\.vars/.test(file)) return true;
			if (/(?:^|\/)\.env(?:\.|$)/.test(file)) {
				return !/(?:^|\/)\.env\.(?:example|test)$/.test(file);
			}
			return false;
		});
		expect(forbidden, `чутливі файли у git:\n${forbidden.join('\n')}`).toEqual([]);
	});

	it('у відстежуваних текстових файлах немає значень у формі секретів', () => {
		const hits = [];
		for (const file of tracked) {
			if (!TEXT_FILE.test(file) || !existsSync(file)) continue;
			if (file === 'scripts/check-build/secret-forms.mjs') continue;
			const content = readFileSync(file, 'utf8');
			const found = findSecretForms(content);
			if (found.length) hits.push(`${file}: ${found.join(', ')}`);
		}
		expect(hits, `знайдено форми секретів у відстежуваних файлах:\n${hits.join('\n')}`).toEqual([]);
	});
});
