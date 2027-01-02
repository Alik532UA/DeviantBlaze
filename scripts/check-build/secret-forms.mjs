/**
 * Спільні форми секретів для гейтів над `git ls-files` і `build/`
 * (`SECURITY-v11 § 4.4`, `DOC-NO-SECRETS-IN-GIT`).
 */
export const SECRET_FORMS = [
	{ name: 'AWS access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
	{
		name: 'GitHub token',
		re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{80,}\b/
	},
	{ name: 'Slack token', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
	{ name: 'Stripe secret/restricted key', re: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/ },
	{ name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
	{ name: 'Google AI auth key', re: /\bAQ\.Ab[0-9A-Za-z_-]{20,}\b/ },
	{ name: 'Service account JSON', re: /"type"\s*:\s*"service_account"/ },
	{
		name: 'OpenAI / Anthropic / Groq / HF / xAI key',
		re: /\b(?:sk-(?:proj-|ant-)?|gsk_|hf_|xai-)[A-Za-z0-9_-]{16,}\b/
	},
	{ name: 'Private key header', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ },
	{ name: 'Telegram bot token', re: /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/ }
];

/**
 * Повертає список імен форм секретів, знайдених у тексті.
 * @param {string} text
 * @returns {string[]}
 */
export function findSecretForms(text) {
	return SECRET_FORMS.filter(({ re }) => re.test(text)).map(({ name }) => name);
}
