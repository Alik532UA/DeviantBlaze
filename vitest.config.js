import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import pkg from './package.json' with { type: 'json' };

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	plugins: [svelte()],
	test: {
		environment: 'node',
		pool: 'forks',
		include: ['src/**/*.{test,spec}.{js,ts}'],
		expect: { requireAssertions: true },
		testTimeout: 20_000
	},
	define: {
		__APP_VERSION__: JSON.stringify(pkg.version)
	},
	resolve: {
		alias: {
			'#lib': resolve(__dirname, 'src/lib'),
			'$app/environment': resolve(__dirname, 'test-mocks/app-environment.js')
		}
	}
});
