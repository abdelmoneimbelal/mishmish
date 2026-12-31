// The auth core. Every rule that matters lives here, so the HTTP layer stays thin
// and the tests can hit the same code the server runs.
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

export const PASSWORD_MIN = 10;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 32 };
export const ACCESS_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export class AuthError extends Error {
    constructor(code, status = 400, message = code) {
        super(message);
        this.code = code;
        this.status = status;
    }
}

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
    const key = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
    return { salt, hash: key.toString('hex') };
}

export function verifyPassword(password, salt, expectedHex) {
    const key = scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
    const a = Buffer.from(key.toString('hex'), 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
}

const sha256 = (v) => createHash('sha256').update(v).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

export function normaliseEmail(email) {
    const value = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(value)) throw new AuthError('invalid_email', 422);
    return value;
}

export function checkPassword(password) {
    const value = String(password || '');
    if (value.length < PASSWORD_MIN) throw new AuthError('password_too_short', 422);
    if (value.length > 200) throw new AuthError('password_too_long', 422);
    return value;
}

export function checkDisplayName(name) {
    const value = String(name || '').trim();
    if (value.length < 1 || value.length > 40) throw new AuthError('invalid_display_name', 422);
    return value;
}

export function createAuth(db, options = {}) {
    const now = options.now || (() => Date.now());
    const outbox = options.outbox || [];

    const userById = db.prepare('SELECT * FROM users WHERE id = ?');
    const userByEmail = db.prepare('SELECT * FROM users WHERE email = ?');
    const insertUser = db.prepare(`INSERT INTO users (id, email, password_hash, password_salt, display_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?)`);
    const insertToken = db.prepare(`INSERT INTO tokens (id, user_id, kind, hash, family, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
    const tokenByHash = db.prepare('SELECT * FROM tokens WHERE hash = ?');
    const burnToken = db.prepare('UPDATE tokens SET used_at = ? WHERE id = ?');
    const deleteKind = db.prepare('DELETE FROM tokens WHERE user_id = ? AND kind = ?');
    const deleteFamily = db.prepare('DELETE FROM tokens WHERE user_id = ? AND family = ?');

    function publicUser(row) {
        return {
            userId: row.id,
            email: row.email,
            emailVerified: Boolean(row.email_verified),
            displayName: row.display_name,
            avatar: row.avatar || null,
            interfaceLanguage: row.interface_language,
            learningGoals: JSON.parse(row.learning_goals || '[]'),
            dailyTargetMinutes: row.daily_target_minutes,
            onboardingCompleted: Boolean(row.onboarding_completed),
            createdAt: row.created_at,
        };
    }

    function issue(userId, kind, ttl, family = null) {
        const raw = newToken();
        const id = randomUUID();
        insertToken.run(id, userId, kind, sha256(raw), family, now() + ttl, now());
        return { raw, id, family };
    }

    function issueSession(userId, family = null) {
        const fam = family || randomUUID();
        const access = issue(userId, 'access', ACCESS_TTL_MS, fam);
        const refresh = issue(userId, 'refresh', REFRESH_TTL_MS, fam);
        return {
            accessToken: access.raw,
            refreshToken: refresh.raw,
            expiresIn: Math.floor(ACCESS_TTL_MS / 1000),
            family: fam,
        };
    }

    function requireUser(accessToken) {
        const row = tokenByHash.get(sha256(String(accessToken || '')));
        if (!row || row.kind !== 'access' || row.used_at) throw new AuthError('unauthorized', 401);
        if (row.expires_at <= now()) throw new AuthError('token_expired', 401);
        const user = userById.get(row.user_id);
        if (!user) throw new AuthError('unauthorized', 401);
        return user;
    }

    function register({ email, password, displayName }) {
        const mail = normaliseEmail(email);
        const pass = checkPassword(password);
        const name = checkDisplayName(displayName);
        if (userByEmail.get(mail)) throw new AuthError('email_taken', 409);
        const { salt, hash } = hashPassword(pass);
        const id = randomUUID();
        insertUser.run(id, mail, hash, salt, name, new Date(now()).toISOString());
        const token = issue(id, 'verify', VERIFY_TTL_MS);
        outbox.push({ kind: 'verify', email: mail, token: token.raw });
        return { userId: id, verificationToken: token.raw };
    }

    function verifyEmail(token) {
        const row = tokenByHash.get(sha256(String(token || '')));
        if (!row || row.kind !== 'verify' || row.used_at) throw new AuthError('invalid_token', 400);
        if (row.expires_at <= now()) throw new AuthError('token_expired', 400);
        burnToken.run(now(), row.id);
        db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(row.user_id);
        return { verified: true };
    }

    function login({ email, password }) {
        const mail = normaliseEmail(email);
        const user = userByEmail.get(mail);
        if (!user) throw new AuthError('invalid_credentials', 401);
        if (!verifyPassword(String(password || ''), user.password_salt, user.password_hash)) {
            throw new AuthError('invalid_credentials', 401);
        }
        if (!user.email_verified) throw new AuthError('email_unverified', 403);
        return { ...issueSession(user.id), user: publicUser(user) };
    }

    function refresh({ refreshToken }) {
        const row = tokenByHash.get(sha256(String(refreshToken || '')));
        if (!row || row.kind !== 'refresh') throw new AuthError('invalid_token', 401);
        if (row.used_at) {
            // A rotated token came back: assume theft and end the whole family.
            deleteFamily.run(row.user_id, row.family);
            throw new AuthError('token_reused', 401);
        }
        if (row.expires_at <= now()) throw new AuthError('token_expired', 401);
        burnToken.run(now(), row.id);
        const user = userById.get(row.user_id);
        if (!user) throw new AuthError('invalid_token', 401);
        return { ...issueSession(user.id, row.family), user: publicUser(user) };
    }

    function logout({ refreshToken, accessToken }) {
        if (refreshToken) {
            const row = tokenByHash.get(sha256(String(refreshToken)));
            if (row && row.kind === 'refresh') deleteFamily.run(row.user_id, row.family);
        }
        if (accessToken) {
            const row = tokenByHash.get(sha256(String(accessToken)));
            if (row && row.kind === 'access') burnToken.run(now(), row.id);
        }
        return { loggedOut: true };
    }

    function forgot({ email }) {
        // Always the same answer, so the endpoint cannot be used to discover accounts.
        let mail = null;
        try {
            mail = normaliseEmail(email);
        } catch {
            return { sent: true };
        }
        const user = userByEmail.get(mail);
        if (!user) return { sent: true };
        deleteKind.run(user.id, 'reset');
        const token = issue(user.id, 'reset', RESET_TTL_MS);
        outbox.push({ kind: 'reset', email: mail, token: token.raw });
        return { sent: true, resetToken: token.raw };
    }

    function reset({ token, password }) {
        const row = tokenByHash.get(sha256(String(token || '')));
        if (!row || row.kind !== 'reset' || row.used_at) throw new AuthError('invalid_token', 400);
        if (row.expires_at <= now()) throw new AuthError('token_expired', 400);
        const pass = checkPassword(password);
        const { salt, hash } = hashPassword(pass);
        burnToken.run(now(), row.id);
        db.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').run(hash, salt, row.user_id);
        // A password change ends every session that was open before it.
        db.prepare('DELETE FROM tokens WHERE user_id = ? AND kind IN (?, ?)').run(row.user_id, 'access', 'refresh');
        return { reset: true };
    }

    function profile(accessToken) {
        return publicUser(requireUser(accessToken));
    }

    function updateProfile(accessToken, patch) {
        const user = requireUser(accessToken);
        const next = { ...publicUser(user) };
        if (patch.displayName !== undefined) next.displayName = checkDisplayName(patch.displayName);
        if (patch.avatar !== undefined) next.avatar = patch.avatar === null ? null : String(patch.avatar).slice(0, 500);
        if (patch.interfaceLanguage !== undefined) {
            const lang = String(patch.interfaceLanguage);
            if (lang !== 'ar' && lang !== 'en') throw new AuthError('invalid_language', 422);
            next.interfaceLanguage = lang;
        }
        if (patch.learningGoals !== undefined) {
            if (!Array.isArray(patch.learningGoals) || patch.learningGoals.length > 8) throw new AuthError('invalid_goals', 422);
            next.learningGoals = patch.learningGoals.map((g) => String(g).slice(0, 40));
        }
        if (patch.dailyTargetMinutes !== undefined) {
            const n = Number(patch.dailyTargetMinutes);
            if (!Number.isInteger(n) || n < 5 || n > 120) throw new AuthError('invalid_target', 422);
            next.dailyTargetMinutes = n;
        }
        if (patch.onboardingCompleted !== undefined) next.onboardingCompleted = Boolean(patch.onboardingCompleted);
        db.prepare(`UPDATE users SET display_name = ?, avatar = ?, interface_language = ?, learning_goals = ?,
            daily_target_minutes = ?, onboarding_completed = ? WHERE id = ?`).run(
            next.displayName,
            next.avatar,
            next.interfaceLanguage,
            JSON.stringify(next.learningGoals),
            next.dailyTargetMinutes,
            next.onboardingCompleted ? 1 : 0,
            user.id
        );
        return next;
    }

    return { register, verifyEmail, login, refresh, logout, forgot, reset, profile, updateProfile, publicUser, outbox };
}
