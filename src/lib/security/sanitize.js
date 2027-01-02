/**
 * Екранування тексту для безпечної вставки в HTML (SECURITY-v11 § 5.2).
 * Для довільного HTML/SVG потрібен allowlist-парсер (наприклад, DOMPurify), а не regex.
 */

/**
 * Екранування спецсимволів HTML.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
	if (!str) return '';
	return String(str)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}
