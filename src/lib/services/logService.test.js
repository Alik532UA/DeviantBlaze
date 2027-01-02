import { describe, it, expect, beforeEach } from 'vitest';
import { logService, maskText, redactData, scrubUrl } from './logService.svelte.js';

describe('logService', () => {
	beforeEach(() => {
		logService.clear();
	});

	it('records info, warn, and error logs and counts errors', () => {
		logService.info('app', 'hello world');
		logService.warn('app', 'careful');
		logService.error('app', 'something broke');

		expect(logService.logs.length).toBe(3);
		expect(logService.errorCount).toBe(1);
	});

	it('masks sensitive emails, bearer tokens, and URL parameters', () => {
		expect(maskText('User test@example.com logged in')).toContain('***@***.***');
		expect(maskText('Auth Bearer abc.def.ghi failed')).toContain('Bearer [REDACTED]');
		expect(maskText('Failed https://example.com/?token=secret&email=a@b.co')).toBe(
			'Failed https://example.com/?token=REDACTED&email=REDACTED'
		);
		expect(scrubUrl('https://example.com/api?token=secret123&other=val')).toContain(
			'token=REDACTED'
		);
	});

	it('redacts sensitive fields and nested strings inside log data', () => {
		const circular = { ok: true };
		circular.self = circular;
		const redacted = redactData({
			url: 'https://example.com/?access_token=xyz&keep=1',
			password: 'pw',
			nested: { userEmail: 'a@b.co', note: 'contact user@test.org' },
			err: new Error('broken for alice@example.com'),
			circular
		});
		expect(redacted).toEqual({
			url: 'https://example.com/?access_token=REDACTED&keep=1',
			password: '[REDACTED]',
			nested: { userEmail: '***@***.***', note: 'contact ***@***.***' },
			err: expect.objectContaining({
				name: 'Error',
				message: 'broken for ***@***.***'
			}),
			circular: { ok: true, self: '[Circular]' }
		});
	});

	it('does not store raw PII or tokens in log entries', () => {
		logService.error('app', 'Fail for alice@example.com', {
			token: 'secret-token',
			url: 'https://example.com/?email=alice@example.com&password=123'
		});
		const serialized = JSON.stringify(logService.logs);
		expect(serialized).not.toContain('alice@example.com');
		expect(serialized).not.toContain('secret-token');
		expect(serialized).not.toContain('password=123');
	});

	it('generates formatted log report', () => {
		logService.error('net', 'Connection timeout');
		const report = logService.getReport();
		expect(report).toContain('--- LOG REPORT ---');
		expect(report).toContain('Connection timeout');
		expect(report).toContain('ERRORS: 1');
	});
});
