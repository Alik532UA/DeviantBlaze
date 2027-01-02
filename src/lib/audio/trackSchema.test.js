import { describe, it, expect } from 'vitest';
import { validateTrack, validateAlbum } from './trackSchema.js';

describe('Scalable Audio Media & Album Schema (AUDIO-SCALE-v10)', () => {
	it('validates correct track payload', () => {
		const validTrack = {
			id: 'track-01',
			title: 'Neon Horizon',
			artist: 'Deviant Blaze',
			album: 'Reignition',
			year: 2026,
			duration: 214,
			audioSrc: '/audio/neon-horizon.mp3'
		};

		expect(validateTrack(validTrack)).toBe(true);
	});

	it('rejects invalid or incomplete track payload', () => {
		expect(validateTrack(null)).toBe(false);
		expect(validateTrack({ id: '', title: 'No ID' })).toBe(false);
		expect(
			validateTrack({ id: '1', title: 'Zero Duration', audioSrc: '/a.mp3', duration: 0 })
		).toBe(false);
		expect(
			validateTrack({ id: '1', title: 'NaN Duration', audioSrc: '/a.mp3', duration: Number.NaN })
		).toBe(false);
	});

	it.each([
		'/audio/neon-horizon.mp3',
		'./audio/neon-horizon.mp3',
		'../audio/neon-horizon.mp3',
		'audio/neon-horizon.mp3',
		'https://cdn.example.com/audio/neon-horizon.mp3',
		'blob:https://deviantblaze.example/123e4567-e89b-12d3-a456-426614174000'
	])('allows safe audioSrc URL (%s)', (audioSrc) => {
		expect(validateTrack({ id: '1', title: 'Ok', audioSrc, duration: 120 })).toBe(true);
	});

	it.each([
		'',
		'   ',
		'java' + 'script:alert(1)',
		'java\tscript:alert(1)',
		'data:audio/mpeg;base64,/+MYxAAAA',
		'http://cdn.example.com/a.mp3',
		'file:///etc/passwd',
		'//evil.example/a.mp3',
		'/\\evil.example/a.mp3',
		'/\t/evil.example/a.mp3',
		'/\n/evil.example/a.mp3',
		'/\r/evil.example/a.mp3',
		'/\t\\evil.example/a.mp3',
		'\u0001//evil.example/a.mp3',
		'foo:bar',
		'https:track.mp3'
	])('rejects disallowed audioSrc URL (%s)', (audioSrc) => {
		expect(validateTrack({ id: '1', title: 'Bad', audioSrc, duration: 120 })).toBe(false);
	});

	it('validates complete album metadata containing valid tracks', () => {
		const validAlbum = {
			id: 'album-01',
			title: 'Reignition',
			year: 2026,
			coverSrc: '/images/album-cover.webp',
			tracks: [
				{
					id: 'track-01',
					title: 'Neon Horizon',
					artist: 'Deviant Blaze',
					album: 'Reignition',
					year: 2026,
					duration: 214,
					audioSrc: '/audio/neon-horizon.mp3'
				}
			]
		};

		expect(validateAlbum(validAlbum)).toBe(true);
	});
});
