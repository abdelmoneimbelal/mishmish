/** The auth contract. One thin client, so every screen speaks the same language. */
import { AUTH_API, authConfigured } from './config';
import type { Tokens } from './session';

export type Profile = {
    userId: string;
    email: string;
    emailVerified: boolean;
    displayName: string;
    avatar: string | null;
    interfaceLanguage: 'ar' | 'en';
    learningGoals: string[];
    dailyTargetMinutes: number;
    onboardingCompleted: boolean;
    createdAt: string;
};

export type AuthErrorCode =
    | 'invalid_email'
    | 'password_too_short'
    | 'password_too_long'
    | 'invalid_display_name'
    | 'email_taken'
    | 'invalid_credentials'
    | 'email_unverified'
    | 'invalid_token'
    | 'token_expired'
    | 'token_reused'
    | 'unauthorized'
    | 'invalid_language'
    | 'invalid_goals'
    | 'invalid_target'
    | 'too_many_attempts'
    | 'invalid_json'
    | 'payload_too_large'
    | 'not_found'
    | 'network'
    | 'not_configured'
    | 'server_error';

export class AuthFailure extends Error {
    code: AuthErrorCode;
    status: number;
    constructor(code: AuthErrorCode, status = 0) {
        super(code);
        this.code = code;
        this.status = status;
    }
}

async function call<T>(method: string, path: string, body?: unknown, accessToken?: string): Promise<T> {
    if (!authConfigured()) throw new AuthFailure('not_configured');
    let res: Response;
    try {
        res = await fetch(AUTH_API + path, {
            method,
            headers: {
                'content-type': 'application/json',
                ...(accessToken ? { authorization: 'Bearer ' + accessToken } : {}),
            },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
    } catch {
        throw new AuthFailure('network');
    }
    let payload: any = null;
    try {
        payload = await res.json();
    } catch {
        payload = null;
    }
    if (!res.ok) {
        const code = (payload && payload.error && payload.error.code) || 'server_error';
        throw new AuthFailure(code as AuthErrorCode, res.status);
    }
    return payload as T;
}

export const authApi = {
    register: (email: string, password: string, displayName: string) =>
        call<{ userId: string; verificationSent: boolean; devVerificationToken?: string }>('POST', '/auth/register', { email, password, displayName }),
    verify: (token: string) => call<{ verified: boolean }>('POST', '/auth/verify', { token }),
    login: (email: string, password: string) =>
        call<{ accessToken: string; refreshToken: string; expiresIn: number; user: Profile }>('POST', '/auth/login', { email, password }),
    refresh: (refreshToken: string) =>
        call<{ accessToken: string; refreshToken: string; expiresIn: number; user: Profile }>('POST', '/auth/refresh', { refreshToken }),
    logout: (refreshToken: string, accessToken: string) => call<{ loggedOut: boolean }>('POST', '/auth/logout', { refreshToken, accessToken }),
    forgot: (email: string) => call<{ sent: boolean; devResetToken?: string }>('POST', '/auth/forgot', { email }),
    reset: (token: string, password: string) => call<{ reset: boolean }>('POST', '/auth/reset', { token, password }),
    me: (accessToken: string) => call<{ user: Profile }>('GET', '/me', undefined, accessToken),
    patchMe: (accessToken: string, patch: Partial<Omit<Profile, 'userId' | 'email' | 'emailVerified' | 'createdAt'>>) =>
        call<{ user: Profile }>('PATCH', '/me', patch, accessToken),
};

export const tokensFrom = (r: { accessToken: string; refreshToken: string; expiresIn: number }): Tokens => ({
    accessToken: r.accessToken,
    refreshToken: r.refreshToken,
    expiresAt: Date.now() + r.expiresIn * 1000,
});
