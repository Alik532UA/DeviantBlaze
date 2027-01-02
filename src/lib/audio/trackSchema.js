/**
 * Scalable Audio Media & Album Schema Validator.
 * Validates dynamic track, album, and playlist manifests before loading into Web Audio graph.
 */

/**
 * @param {string} value
 * @returns {boolean}
 */
function hasControlChar(value) {
	for (let i = 0; i < value.length; i += 1) {
		const code = value.charCodeAt(i);
		if (code < 0x20 || code === 0x7f) return true;
	}
	return false;
}

/**
 * Дозволяє лише безпечні джерела аудіо (SECURITY-v11 § 5.1):
 * відносні шляхи (без protocol-relative `//`), `https:` і `blob:`.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isAllowedAudioSrc(raw) {
	if (typeof raw !== 'string') return false;
	const trimmed = raw.trim();
	if (!trimmed || hasControlChar(trimmed) || /^[\\/]{2}/.test(trimmed)) return false;

	if (trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
		return true;
	}

	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol === 'https:') return /^https:\/\//i.test(trimmed);
		return parsed.protocol === 'blob:';
	} catch {
		const colon = trimmed.indexOf(':');
		const slash = trimmed.indexOf('/');
		return colon === -1 || (slash !== -1 && slash < colon);
	}
}

/**
 * @param {unknown} track
 * @returns {track is import('../types/audio').TrackMetadata}
 */
export function validateTrack(track) {
	if (!track || typeof track !== 'object') return false;
	const t = /** @type {Record<string, unknown>} */ (track);

	if (typeof t.id !== 'string' || !t.id.trim()) return false;
	if (typeof t.title !== 'string' || !t.title.trim()) return false;
	if (!isAllowedAudioSrc(t.audioSrc)) return false;
	if (typeof t.duration !== 'number' || !Number.isFinite(t.duration) || t.duration <= 0)
		return false;

	return true;
}

/**
 * @param {unknown} album
 * @returns {album is import('../types/audio').AlbumMetadata}
 */
export function validateAlbum(album) {
	if (!album || typeof album !== 'object') return false;
	const a = /** @type {Record<string, unknown>} */ (album);

	if (typeof a.id !== 'string' || !a.id.trim()) return false;
	if (typeof a.title !== 'string' || !a.title.trim()) return false;
	if (!Array.isArray(a.tracks) || a.tracks.length === 0) return false;

	return a.tracks.every((track) => validateTrack(track));
}
