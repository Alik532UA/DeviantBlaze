/**
 * Безпечна серіалізація JSON-LD для вставки у `<script type="application/ld+json">`
 * (`SECURITY-v11 § 5.3`, `SEC-JSONLD-ESCAPE`).
 *
 * Екранує `<`, `>`, `&`, U+2028 і U+2029, щоб закриття `</script>` або спецсимволи
 * не вийшли за межі тега.
 *
 * @param {unknown} data
 * @returns {string}
 */
export function jsonLdScript(data) {
	return JSON.stringify(data)
		.replace(/</g, '\\u003c')
		.replace(/>/g, '\\u003e')
		.replace(/&/g, '\\u0026')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
}
