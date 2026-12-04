/**
 * Storage Namespace Prefix (STORAGE-NAMESPACE-v10 § 1)
 * Guaranteed unique prefix per application on shared GitHub Pages origin (alik532ua.github.io).
 */

export const PROJECT_PREFIX = 'deviantblaze_';

export function storagePrefixFor(environment) {
	return environment === 'prod' ? PROJECT_PREFIX : `${PROJECT_PREFIX.slice(0, -1)}-${environment}_`;
}

/** Environment qualifier: production uses project prefix, dev builds use -dev_ */
const ENV = import.meta.env.VITE_ENV ?? (import.meta.env.DEV ? 'dev' : 'prod');

export const STORAGE_PREFIX = storagePrefixFor(ENV);
