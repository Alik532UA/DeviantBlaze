import { spawnSync } from 'node:child_process';

/**
 * `npm audit`, який падає від ЗНАХІДОК і помилок запуску/запиту, а не від
 * тимчасової недоступності реєстру (`SECURITY-v11 § 9`, `CI-CD-AND-TOOLS-v11 § 1.15`).
 *
 * Ознака успіху — наявність `metadata.vulnerabilities`, а НЕ відсутність поля
 * `error`: npm кладе в успішний звіт `error: { summary: '', detail: '' }`.
 */
const COMMAND = 'npm audit --audit-level=high --include=dev --json';
const [COMMAND_BIN, ...COMMAND_ARGS] = COMMAND.split(' ');
const THRESHOLD = ['high', 'critical'];
const ATTEMPTS = 3;
const PAUSE_MS = 5000;
const TIMEOUT_MS = 60_000;
const NETWORK_OUTAGE_RE =
	/\b(?:ETIMEDOUT|ESOCKETTIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH)\b|network timeout/i;

function isOutage(report, stderr = '') {
	const httpStatus = Number(
		report?.statusCode ?? /^E(\d{3})$/.exec(report?.error?.code ?? '')?.[1]
	);
	const text = [report?.message, report?.error?.code, report?.error?.summary, stderr]
		.filter(Boolean)
		.join(' ');
	return { down: httpStatus >= 500 || NETWORK_OUTAGE_RE.test(text), text };
}

function attempt() {
	/*
	 * Команда ОДНИМ рядком на Windows (з `shell: true`, інакше `npm.cmd` кидає
	 * EINVAL — CVE-2024-27980, а масив аргументів дає DEP0190). На POSIX —
	 * `bin + args` без шелла, інакше рядок із пробілами шукається як один файл
	 * і завжди падає з `ENOENT` (CI `deps-audit.yml` біжить на `ubuntu-latest`).
	 */
	const spawnOptions = {
		encoding: 'utf8',
		timeout: TIMEOUT_MS,
		killSignal: 'SIGKILL'
	};
	const out =
		process.platform === 'win32'
			? spawnSync(COMMAND, { ...spawnOptions, shell: true })
			: spawnSync(COMMAND_BIN, COMMAND_ARGS, { ...spawnOptions, shell: false });

	if (out.error) {
		const code = out.error.code;
		// Немережеві помилки запуску не можна пропускати з кодом 0 (SECURITY-v11 § 9).
		if (code !== 'ETIMEDOUT') {
			console.error(`❌ npm audit не запустився (${code ?? 'error'}): ${out.error.message}`);
			process.exit(1);
		}
	}

	if (out.signal || out.error?.code === 'ETIMEDOUT') {
		return {
			failure: `не відповів за ${TIMEOUT_MS / 1000} с — процес припинено (${out.signal ?? out.error.code})`
		};
	}

	if (out.status === 127 || out.status === 9009) {
		console.error(
			`❌ npm не знайдено (код ${out.status}): ${out.stderr?.trim() || 'невідома помилка'}`
		);
		process.exit(1);
	}

	const text = (out.stdout ?? '').trim();
	const stderr = (out.stderr ?? '').trim();
	if (!text) {
		const outage = isOutage(null, stderr);
		if (!outage.down) {
			console.error(
				`❌ npm audit не віддав звіт (код ${out.status}): ${stderr || 'порожній вивід'}`
			);
			process.exit(1);
		}
		return { failure: outage.text || `npm audit не віддав нічого (код ${out.status})` };
	}

	try {
		const report = JSON.parse(text);
		if (report?.metadata?.vulnerabilities) return { report };
		const outage = isOutage(report, stderr);
		if (!outage.down) {
			console.error(
				`❌ npm audit завершився з помилкою проєкту/запиту: ${outage.text || 'відсутнє metadata.vulnerabilities'}`
			);
			process.exit(1);
		}
		return { failure: outage.text || 'реєстр віддав звіт без metadata.vulnerabilities' };
	} catch {
		console.error(`❌ розбір JSON з npm audit не вдався: ${text.slice(0, 200)}`);
		process.exit(1);
	}
}

let report = null;
let lastFailure = '';

for (let i = 1; i <= ATTEMPTS; i += 1) {
	const result = attempt();
	if (result.report?.metadata?.vulnerabilities) {
		report = result.report;
		break;
	}
	lastFailure =
		result.failure ??
		result.report?.error?.summary ??
		'реєстр віддав звіт без metadata.vulnerabilities';
	console.warn(`⚠️  npm audit: спроба ${i} з ${ATTEMPTS} не вдалася — ${lastFailure}`);
	if (i < ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
}

if (!report) {
	console.warn(
		'⚠️  Реєстр npm не відповів за три спроби — перевірку ПРОПУЩЕНО.\n' +
			'   Це не «уразливостей немає»: це «дізнатися не вдалося».\n' +
			`   Остання відповідь: ${lastFailure}`
	);
	process.exit(0);
}

const levels = report.metadata?.vulnerabilities ?? {};
const blocking = THRESHOLD.reduce((sum, level) => sum + (levels[level] ?? 0), 0);
const total = levels.total ?? 0;

const breakdown = Object.entries(levels)
	.filter(([level, n]) => level !== 'total' && n > 0)
	.map(([level, n]) => `${n} ${level}`)
	.join(', ');

console.log(
	`🔒 npm audit: ${total} знахідок${breakdown ? ` (${breakdown})` : ''}, поріг ${THRESHOLD[0]}`
);

if (blocking > 0) {
	console.error(`❌ уразливостей рівня ${THRESHOLD.join('/')}: ${blocking}`);
	console.error('   Подробиці: npm audit --audit-level=high --include=dev');
	process.exit(1);
}
