import prettier from 'eslint-config-prettier';
import path from 'node:path';
import { includeIgnoreFile } from '@eslint/compat';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	{ ignores: ['build/', '.svelte-kit/', 'coverage/', 'playwright-report/', 'test-results/'] },
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node
			}
		},
		rules: {
			'no-restricted-imports': [
				'error',
				{
					paths: [
						{
							name: 'svelte/store',
							importNames: ['writable', 'readable', 'derived'],
							message: 'Svelte 5: $state / $derived.'
						},
						{
							name: '$app/stores',
							message: 'SvelteKit 3: $app/stores видалено, бери з $app/state.'
						},
						{
							name: 'svelte',
							importNames: ['createEventDispatcher'],
							message: 'Колбек-пропси замість подій компонента.'
						}
					]
				}
			],
			'no-restricted-syntax': [
				'error',
				{
					selector:
						'CallExpression[callee.property.name=/^toLocale(Date|Time)?String$/]:matches([arguments.length=0], [arguments.0.type="Identifier"][arguments.0.name="undefined"], [arguments.0.type="UnaryExpression"][arguments.0.operator="void"], [arguments.0.type="ArrayExpression"][arguments.0.elements.length=0])',
					message: 'Локаль передається явно.'
				},
				{
					selector:
						':matches(NewExpression, CallExpression):matches([callee.object.name="Intl"], [callee.object.property.name="Intl"]):matches([arguments.length=0], [arguments.0.type="Identifier"][arguments.0.name="undefined"], [arguments.0.type="UnaryExpression"][arguments.0.operator="void"], [arguments.0.type="ArrayExpression"][arguments.0.elements.length=0])',
					message: 'Intl.* отримує локаль явно.'
				},
				{
					selector: 'VariableDeclarator[init.type="Identifier"][init.name="Intl"]',
					message: 'Intl.X(локаль) напряму: псевдонім Intl ховає виклик від перевірки локалі.'
				}
			],
			'no-eval': 'error',
			'no-implied-eval': 'error',
			'no-new-func': 'error',
			'no-script-url': 'error',
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/ban-ts-comment': [
				'error',
				{ 'ts-expect-error': 'allow-with-description' }
			],
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
			],
			'svelte/no-at-html-tags': 'error',
			'svelte/require-each-key': 'error',
			'svelte/valid-compile': 'error',
			'svelte/prefer-svelte-reactivity': 'warn',
			'svelte/no-navigation-without-resolve': 'warn',
			'svelte/no-inspect': 'error'
		}
	},
	{
		// Файлові винятки: статичні SVG-іконки з getIcon() та JSON-LD через jsonLdScript() — AST-наявність {@html} стереже eslint-baseline.test.js.
		files: [
			'src/lib/components/ContactsModal.svelte',
			'src/lib/components/GalleryModal.svelte',
			'src/lib/components/HiddenPanel.svelte',
			'src/lib/components/JsonLd.svelte',
			'src/lib/components/MusicLinks.svelte',
			'src/lib/components/PianoModal.svelte',
			'src/lib/components/TopNav.svelte',
			'src/lib/components/VisualizerBar.svelte',
			'src/lib/components/VisualizerModal.svelte'
		],
		rules: { 'svelte/no-at-html-tags': 'off' }
	},
	{
		files: ['**/*.svelte'],
		rules: { 'no-undef': 'off' }
	},
	{
		files: ['**/*.svelte', '**/*.svelte.js', '**/*.svelte.ts'],
		languageOptions: {
			parserOptions: {
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		files: ['src/**/*.{js,ts,svelte}'],
		rules: {
			'no-restricted-globals': [
				'error',
				{ name: 'localStorage', message: 'STORAGE-NAMESPACE-v11: use the storage facade.' },
				{ name: 'sessionStorage', message: 'STORAGE-NAMESPACE-v11: use the storage facade.' }
			],
			'no-restricted-properties': [
				'error',
				...['window', 'globalThis', 'self'].flatMap((object) => [
					{
						object,
						property: 'localStorage',
						message: 'STORAGE-NAMESPACE-v11: use the storage facade.'
					},
					{
						object,
						property: 'sessionStorage',
						message: 'STORAGE-NAMESPACE-v11: use the storage facade.'
					}
				])
			]
		}
	},
	{
		files: [
			'src/lib/services/storage.js',
			'src/**/*.test.js',
			'src/**/*.spec.js',
			'tests/**',
			'e2e/**'
		],
		rules: {
			'no-restricted-globals': 'off',
			'no-restricted-properties': 'off'
		}
	}
);
