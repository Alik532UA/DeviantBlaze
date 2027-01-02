import { describe, expect, it } from 'vitest';
import { jsonLdScript } from './jsonLd.js';

describe('jsonLdScript (SECURITY-v11 § 5.3)', () => {
	it('екранує <, >, &, U+2028 та U+2029', () => {
		const input = {
			name: '</script><script>alert("x")</script> & ok',
			note: 'line\u2028sep\u2029end'
		};
		const serialized = jsonLdScript(input);
		expect(serialized).not.toContain('<');
		expect(serialized).not.toContain('>');
		expect(serialized).not.toContain('&');
		expect(serialized).not.toContain('\u2028');
		expect(serialized).not.toContain('\u2029');
		expect(serialized).toContain('\\u003c/script\\u003e');
		expect(serialized).toContain('\\u0026');
		expect(serialized).toContain('\\u2028');
		expect(serialized).toContain('\\u2029');
	});

	it('зберігає валідний JSON, який повертає початкові дані', () => {
		const input = {
			'@context': 'https://schema.org',
			name: 'Deviant Blaze & Friends <Live>',
			note: 'a\u2028b\u2029c'
		};
		expect(JSON.parse(jsonLdScript(input))).toEqual(input);
	});
});
