/**
 * Where the auth service lives. It is a build-time value, not a secret: the apk
 * carries only the base URL, never a key. An empty value means no auth service
 * is configured, and the app says so instead of pretending to sign anyone in.
 */
declare const __AUTH_API__: string | undefined;

export const AUTH_API: string = typeof __AUTH_API__ === 'string' ? __AUTH_API__ : '';

export const authConfigured = (): boolean => AUTH_API.length > 0;
