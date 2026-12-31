// The HTTP surface: thin, validating, and honest about what failed.
import { createServer } from 'node:http';
import { AuthError, createAuth } from './auth.mjs';
import { openStore } from './store.mjs';

const MAX_BODY = 16 * 1024;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

function send(res, status, payload) {
    const body = payload === undefined ? '' : JSON.stringify(payload);
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'content-length': Buffer.byteLength(body),
    });
    res.end(body);
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (c) => {
            size += c.length;
            if (size > MAX_BODY) {
                reject(new AuthError('payload_too_large', 413));
                req.destroy();
                return;
            }
            chunks.push(c);
        });
        req.on('end', () => {
            if (!chunks.length) return resolve({});
            try {
                const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
                resolve(parsed);
            } catch {
                reject(new AuthError('invalid_json', 400));
            }
        });
        req.on('error', reject);
    });
}

export function createApp(options = {}) {
    const db = options.db || openStore(options.file || ':memory:');
    const outbox = [];
    const auth = createAuth(db, { outbox, now: options.now });
    const attempts = new Map();
    const isDev = options.dev !== false;

    function throttle(key) {
        const now = Date.now();
        const row = attempts.get(key);
        if (!row || now - row.first_at > WINDOW_MS) {
            attempts.set(key, { count: 1, first_at: now });
            return;
        }
        row.count += 1;
        if (row.count > MAX_ATTEMPTS) throw new AuthError('too_many_attempts', 429);
    }

    function bearer(req) {
        const header = String(req.headers.authorization || '');
        const m = /^Bearer (.+)$/.exec(header);
        if (!m) throw new AuthError('unauthorized', 401);
        return m[1];
    }

    const routes = {
        'POST /auth/register': async (req) => {
            const body = await readBody(req);
            throttle('register:' + (body.email || '') + ':' + (req.socket.remoteAddress || ''));
            const result = auth.register(body);
            return [201, { userId: result.userId, verificationSent: true, devVerificationToken: isDev ? result.verificationToken : undefined }];
        },
        'POST /auth/verify': async (req) => {
            const body = await readBody(req);
            return [200, auth.verifyEmail(body.token)];
        },
        'POST /auth/login': async (req) => {
            const body = await readBody(req);
            throttle('login:' + (body.email || ''));
            return [200, auth.login(body)];
        },
        'POST /auth/refresh': async (req) => {
            const body = await readBody(req);
            return [200, auth.refresh(body)];
        },
        'POST /auth/logout': async (req) => {
            const body = await readBody(req);
            return [200, auth.logout(body)];
        },
        'POST /auth/forgot': async (req) => {
            const body = await readBody(req);
            throttle('forgot:' + (body.email || ''));
            const result = auth.forgot(body);
            return [202, { sent: true, devResetToken: isDev ? result.resetToken : undefined }];
        },
        'POST /auth/reset': async (req) => {
            const body = await readBody(req);
            return [200, auth.reset(body)];
        },
        'GET /me': async (req) => [200, { user: auth.profile(bearer(req)) }],
        'PATCH /me': async (req) => [200, { user: auth.updateProfile(bearer(req), await readBody(req)) }],
        'GET /health': async () => [200, { ok: true }],
    };

    const server = createServer(async (req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const key = `${req.method} ${url.pathname}`;
        res.setHeader('access-control-allow-origin', req.headers.origin || '*');
        res.setHeader('access-control-allow-headers', 'authorization, content-type');
        res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, OPTIONS');
        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }
        const handler = routes[key];
        if (!handler) return send(res, 404, { error: { code: 'not_found', message: 'not found' } });
        try {
            const [status, payload] = await handler(req);
            send(res, status, payload);
        } catch (err) {
            if (err instanceof AuthError) return send(res, err.status, { error: { code: err.code, message: err.code } });
            send(res, 500, { error: { code: 'server_error', message: 'server_error' } });
        }
    });

    return { server, db, auth, outbox };
}
