import { afterEach, describe, expect, it, vi } from 'vitest';
import { storagePrefixFor } from './storagePrefix.js';

function memoryStorage(seed = {}) {
	const values = new Map(Object.entries(seed));
	return {
		get length() {
			return values.size;
		},
		key: (index) => [...values.keys()][index] ?? null,
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => values.set(key, String(value)),
		removeItem: (key) => values.delete(key),
		clear: () => values.clear()
	};
}

async function freshMigration(localStorage) {
	vi.resetModules();
	vi.stubGlobal('window', { localStorage });
	return (await import('./storage.js')).migrateLegacyKeys;
}

describe('owned legacy-key migration', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.resetModules();
	});

	it('moves only known project-owned keys and leaves generic neighbour keys intact', async () => {
		const prefix = storagePrefixFor(
			import.meta.env.VITE_ENV ?? (import.meta.env.DEV ? 'dev' : 'prod')
		);
		const localStorage = memoryStorage({
			'deviantblaze-theme': 'light',
			'deviantblaze-lang': 'en',
			'deviantblaze-icon-style': 'classic',
			theme: 'neighbour theme'
		});
		const migrate = await freshMigration(localStorage);

		migrate();

		expect(localStorage.getItem(`${prefix}theme`)).toBe('light');
		expect(localStorage.getItem(`${prefix}lang`)).toBe('en');
		expect(localStorage.getItem(`${prefix}icon_style`)).toBe('classic');
		expect(localStorage.getItem('deviantblaze-theme')).toBeNull();
		expect(localStorage.getItem('deviantblaze-lang')).toBe('en');
		expect(localStorage.getItem('deviantblaze-icon-style')).toBe('classic');
		expect(localStorage.getItem('theme')).toBe('neighbour theme');
		expect(localStorage.getItem(`${prefix}__migrated_v1`)).toBe('true');
	});

	it('does not overwrite a newer value or re-run after its marker is set', async () => {
		const prefix = storagePrefixFor(
			import.meta.env.VITE_ENV ?? (import.meta.env.DEV ? 'dev' : 'prod')
		);
		const localStorage = memoryStorage({
			'deviantblaze-theme': 'light',
			[`${prefix}theme`]: 'dark'
		});
		const migrate = await freshMigration(localStorage);

		migrate();
		localStorage.setItem('deviantblaze-theme', 'later value');
		migrate();

		expect(localStorage.getItem(`${prefix}theme`)).toBe('dark');
		expect(localStorage.getItem('deviantblaze-theme')).toBe('later value');
	});

	it('does not throw when the browser denies access to localStorage', async () => {
		vi.resetModules();
		vi.stubGlobal('window', {});
		Object.defineProperty(window, 'localStorage', {
			configurable: true,
			get() {
				throw new DOMException('blocked', 'SecurityError');
			}
		});
		const { migrateLegacyKeys } = await import('./storage.js');

		expect(() => migrateLegacyKeys()).not.toThrow();
	});
});
