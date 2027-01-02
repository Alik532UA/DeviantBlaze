import { describe, expect, it } from 'vitest';
import * as sanitizeModule from './sanitize.js';
import { escapeHtml } from './sanitize.js';

describe('Security: HTML Escaping (SECURITY-v11 § 5.2)', () => {
	it('escapes standard HTML special characters', () => {
		const raw = `<script>alert("XSS & 'injection'")</script>`;
		const escaped = escapeHtml(raw);
		expect(escaped).toBe(
			'&lt;script&gt;alert(&quot;XSS &amp; &#39;injection&#39;&quot;)&lt;/script&gt;'
		);
		expect(escaped).not.toContain('<');
		expect(escaped).not.toContain('>');
	});

	it('does not expose unsafe regex HTML/SVG sanitizers', () => {
		expect('sanitizeSvg' in sanitizeModule).toBe(false);
		expect('sanitizeHtml' in sanitizeModule).toBe(false);
	});

	it('handles empty or nullish values gracefully', () => {
		expect(escapeHtml('')).toBe('');
		// @ts-expect-error testing null input
		expect(escapeHtml(null)).toBe('');
	});
});
