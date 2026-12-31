/**
 * Token storage. On Android the tokens go through the Keystore bridge, where they
 * are encrypted with a key that never leaves the device's secure hardware-backed
 * keystore. In a plain browser (design harness only) they go to sessionStorage,
 * which dies with the tab. Nothing sensitive is ever written to localStorage.
 */
type Bridge = {
    get?: (key: string) => string | null;
    set?: (key: string, value: string) => boolean;
    remove?: (key: string) => boolean;
};

const KEY = 'mishmish.auth.tokens';

function bridge(): Bridge | null {
    try {
        const b = (window as unknown as { MishmishSecure?: Bridge }).MishmishSecure;
        return b && typeof b.get === 'function' && typeof b.set === 'function' ? b : null;
    } catch {
        return null;
    }
}

export type Tokens = { accessToken: string; refreshToken: string; expiresAt: number };

export function loadTokens(): Tokens | null {
    try {
        const raw = bridge() ? bridge()!.get!(KEY) : window.sessionStorage.getItem(KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as Tokens;
        if (!parsed || typeof parsed.accessToken !== 'string' || typeof parsed.refreshToken !== 'string') return null;
        return parsed;
    } catch {
        return null;
    }
}

export function saveTokens(tokens: Tokens | null): void {
    try {
        const b = bridge();
        if (tokens === null) {
            if (b) b.remove!(KEY);
            else window.sessionStorage.removeItem(KEY);
            return;
        }
        const raw = JSON.stringify(tokens);
        if (b) b.set!(KEY, raw);
        else window.sessionStorage.setItem(KEY, raw);
    } catch {
        /* storage unavailable: the session simply does not persist */
    }
}

/** True when tokens survive a restart, which is what "session persistence" means. */
export function persistentStorage(): boolean {
    return bridge() !== null;
}
