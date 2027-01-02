import { sessionStore } from './storage.js';

const browser = typeof window !== 'undefined';
const dev = typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production';

const MAX_LOGS = 1000;
const SESSION_STORAGE_KEY = 'logs_history';
const EMAIL_REGEX = /[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g;
const BEARER_REGEX = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const SENSITIVE_PARAM = /^(token|access_token|code|state|key|api_?key|password|secret|email)$/i;
const SENSITIVE_KEY =
	/(?:^|[_-])(token|access_?token|api_?key|password|passwd|secret|auth(?:orization)?|cookie|email|phone)$/i;
const INLINE_URL_REGEX = /https?:\/\/[^\s"'<>)]+/g;
const INLINE_KV_REGEX =
	/\b(token|access_token|api_?key|password|passwd|secret)(\s*[:=]\s*)(?!REDACTED\b|\[REDACTED\])(?:"[^"]*"|'[^']*'|[^\s&,;}]+)/gi;

/**
 * @param {string} str
 * @returns {string}
 */
export function maskText(str) {
	if (!str) return '';
	return String(str)
		.replace(INLINE_URL_REGEX, (url) => scrubUrl(url))
		.replace(EMAIL_REGEX, '***@***.***')
		.replace(BEARER_REGEX, '$1[REDACTED]')
		.replace(INLINE_KV_REGEX, '$1$2[REDACTED]');
}

/**
 * @param {string} raw
 * @returns {string}
 */
export function scrubUrl(raw) {
	try {
		const url = new URL(raw);
		for (const name of [...url.searchParams.keys()]) {
			if (SENSITIVE_PARAM.test(name)) url.searchParams.set(name, 'REDACTED');
		}
		return url.toString().replace(EMAIL_REGEX, '***@***.***');
	} catch {
		return String(raw).replace(EMAIL_REGEX, '***@***.***').replace(BEARER_REGEX, '$1[REDACTED]');
	}
}

/**
 * Рекурсивно маскує чутливі поля й персональні дані у `data` перед записом
 * у пам'ять, `sessionStorage` або `console.*` (`SECURITY-v11 § 10`).
 *
 * @param {unknown} value
 * @param {WeakSet<object>} [seen]
 * @returns {unknown}
 */
export function redactData(value, seen = new WeakSet()) {
	if (value === null || value === undefined) return value;
	if (typeof value === 'string') return maskText(value);
	if (typeof value !== 'object') return value;

	if (value instanceof Error) {
		return {
			name: value.name,
			message: maskText(value.message),
			stack: value.stack ? maskText(value.stack) : undefined
		};
	}

	if (seen.has(value)) return '[Circular]';
	seen.add(value);

	if (Array.isArray(value)) {
		return value.map((item) => redactData(item, seen));
	}

	/** @type {Record<string, unknown>} */
	const out = {};
	for (const [k, v] of Object.entries(value)) {
		if (SENSITIVE_KEY.test(k)) {
			out[k] = '[REDACTED]';
		} else {
			out[k] = redactData(v, seen);
		}
	}
	return out;
}

class LogService {
	logs = $state([]);
	errorCount = $derived(this.logs.filter((l) => l.level === 'error').length);
	appVersion =
		typeof globalThis.__APP_VERSION__ !== 'undefined' ? globalThis.__APP_VERSION__ : '0.0.2';
	mirrorEnabled = true;

	constructor() {
		if (browser) {
			const saved = sessionStore.getJSON(SESSION_STORAGE_KEY, Array.isArray);
			if (saved) {
				this.logs = saved;
			}
		}
	}

	mirror() {
		if (!browser || !this.mirrorEnabled) return;
		const ok = sessionStore.setJSON(SESSION_STORAGE_KEY, $state.snapshot(this.logs));
		if (!ok) {
			this.mirrorEnabled = false;
		}
	}

	add(level, category, rawMessage, data) {
		const message = maskText(rawMessage);
		const safeData = data === undefined ? undefined : redactData(data);
		const entry = {
			timestamp: new Date().toISOString(),
			level,
			category: category.toUpperCase(),
			message,
			data: safeData
		};

		this.logs.push(entry);
		if (this.logs.length > MAX_LOGS) {
			this.logs.shift();
		}
		this.mirror();

		if (browser) {
			if (dev || level === 'error') {
				const prefix = `[${level.toUpperCase()}] [${entry.category}]`;
				if (level === 'error') console.error(prefix, message, safeData ?? '');
				else if (level === 'warn') console.warn(prefix, message, safeData ?? '');
				else console.log(prefix, message, safeData ?? '');
			}
		}
	}

	info(category, message, data) {
		this.add('info', category, message, data);
	}

	warn(category, message, data) {
		this.add('warn', category, message, data);
	}

	error(category, message, data) {
		this.add('error', category, message, data);
	}

	clear() {
		this.logs = [];
		this.mirror();
	}

	getReport() {
		const inBrowser = typeof window !== 'undefined';
		const header = [
			'--- LOG REPORT ---',
			`DATE: ${new Date().toISOString()}`,
			`VERSION: ${this.appVersion}`,
			`URL: ${inBrowser ? scrubUrl(window.location.href) : 'SSR'}`,
			`DEVICE: ${inBrowser ? navigator.userAgent : 'SSR'}`,
			`ONLINE: ${inBrowser ? navigator.onLine : 'n/a'}`,
			`ERRORS: ${this.errorCount}`,
			'---'
		].join('\n');

		const body = this.logs
			.map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.category}] ${l.message}`)
			.join('\n');

		return `${header}\n--- RECENT LOGS ---\n${body}`;
	}
}

export const logService = new LogService();
