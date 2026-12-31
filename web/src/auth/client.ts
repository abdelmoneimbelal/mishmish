/** One place that owns the session: who is signed in, and what happens when a token ages out. */
import React from 'react';
import { authApi, AuthFailure, tokensFrom } from './api';
import type { Profile } from './api';
import { authConfigured } from './config';
import { loadTokens, saveTokens, persistentStorage } from './session';

export type AuthState =
    | { kind: 'unavailable' }
    | { kind: 'checking' }
    | { kind: 'signedOut' }
    | { kind: 'signedIn'; user: Profile; persistent: boolean };

let state: AuthState = authConfigured() ? { kind: 'checking' } : { kind: 'unavailable' };
const listeners = new Set<() => void>();

function set(next: AuthState) {
    state = next;
    listeners.forEach((f) => f());
}

export function getAuthState(): AuthState {
    return state;
}

export function useAuthState(): AuthState {
    const [snap, setSnap] = React.useState<AuthState>(state);
    React.useEffect(() => {
        const f = () => setSnap(state);
        listeners.add(f);
        f();
        return () => {
            listeners.delete(f);
        };
    }, []);
    return snap;
}

/** Called once on boot: a stored session is checked against the server, not trusted blindly. */
export async function restoreSession(): Promise<void> {
    if (!authConfigured()) return set({ kind: 'unavailable' });
    const tokens = loadTokens();
    if (!tokens) return set({ kind: 'signedOut' });
    try {
        if (tokens.expiresAt - Date.now() < 60_000) {
            const fresh = await authApi.refresh(tokens.refreshToken);
            saveTokens(tokensFrom(fresh));
            return set({ kind: 'signedIn', user: fresh.user, persistent: persistentStorage() });
        }
        const me = await authApi.me(tokens.accessToken);
        set({ kind: 'signedIn', user: me.user, persistent: persistentStorage() });
    } catch {
        saveTokens(null);
        set({ kind: 'signedOut' });
    }
}

export async function signIn(email: string, password: string): Promise<Profile> {
    const r = await authApi.login(email, password);
    saveTokens(tokensFrom(r));
    set({ kind: 'signedIn', user: r.user, persistent: persistentStorage() });
    return r.user;
}

export async function signUp(email: string, password: string, displayName: string) {
    return authApi.register(email, password, displayName);
}

export async function signOut(): Promise<void> {
    const tokens = loadTokens();
    saveTokens(null);
    set({ kind: 'signedOut' });
    if (tokens) {
        try {
            await authApi.logout(tokens.refreshToken, tokens.accessToken);
        } catch {
            /* the local session is already gone; the server copy expires on its own */
        }
    }
}

/** Any authenticated call goes through here so an expired access token is refreshed once. */
export async function withAuth<T>(fn: (accessToken: string) => Promise<T>): Promise<T> {
    const tokens = loadTokens();
    if (!tokens) throw new AuthFailure('unauthorized', 401);
    try {
        return await fn(tokens.accessToken);
    } catch (err) {
        if (!(err instanceof AuthFailure) || err.status !== 401) throw err;
        const fresh = await authApi.refresh(tokens.refreshToken);
        saveTokens(tokensFrom(fresh));
        set({ kind: 'signedIn', user: fresh.user, persistent: persistentStorage() });
        return fn(fresh.accessToken);
    }
}

export async function saveProfile(patch: Parameters<typeof authApi.patchMe>[1]): Promise<Profile> {
    const r = await withAuth((token) => authApi.patchMe(token, patch));
    if (state.kind === 'signedIn') set({ ...state, user: r.user });
    return r.user;
}

/** Every failure the server can send, said the way a learner can act on. */
export function errorText(code: string): string {
    const map: Record<string, [string, string]> = {
        invalid_email: ['الإيميل مش مظبوط', 'That email does not look right'],
        password_too_short: ['كلمة السر لازم ١٠ حروف على الأقل', 'The password needs at least 10 characters'],
        invalid_display_name: ['اكتب اسمك (من حرف لـ ٤٠)', 'Write your name (1 to 40 characters)'],
        email_taken: ['الإيميل ده متسجل قبل كده', 'That email already has an account'],
        invalid_credentials: ['الإيميل أو كلمة السر غلط', 'Wrong email or password'],
        email_unverified: ['فعّل إيميلك الأول', 'Verify your email first'],
        invalid_token: ['اللينك مش صالح', 'That link is not valid'],
        token_expired: ['اللينك انتهت صلاحيته', 'That link has expired'],
        too_many_attempts: ['محاولات كتير. استنى شوية', 'Too many attempts. Wait a bit'],
        network: ['مفيش اتصال بالسيرفر', 'Cannot reach the server'],
        not_configured: ['مفيش سيرفر متوصل في النسخة دي', 'No auth server is configured in this build'],
        server_error: ['حصلت مشكلة عندنا', 'Something went wrong on our side'],
    };
    const hit = map[code] || ['حصلت مشكلة', 'Something went wrong'];
    return hit[0] + ' · ' + hit[1];
}
