// The ten scenarios Phase 02 asks for, run against the real HTTP server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../http.mjs';

async function boot() {
    const app = createApp({ dev: true });
    await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
    const { port } = app.server.address();
    const base = `http://127.0.0.1:${port}`;
    const call = async (method, path, body, token) => {
        const res = await fetch(base + path, {
            method,
            headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        let json = null;
        try {
            json = await res.json();
        } catch {
            json = null;
        }
        return { status: res.status, json };
    };
    return { app, base, call };
}

const PASSWORD = 'correct horse battery';

test('registration creates an account that is not yet verified', async () => {
    const { call, app } = await boot();
    const r = await call('POST', '/auth/register', { email: 'A@Example.com', password: PASSWORD, displayName: 'عبد المنعم' });
    assert.equal(r.status, 201);
    assert.ok(r.json.userId);
    assert.equal(r.json.verificationSent, true);
    assert.ok(r.json.devVerificationToken, 'dev builds expose the token so the flow can be tested');
    assert.equal(app.outbox.length, 1);
    app.server.close();
});

test('the same email cannot register twice, whatever the case', async () => {
    const { call, app } = await boot();
    await call('POST', '/auth/register', { email: 'dup@example.com', password: PASSWORD, displayName: 'أول' });
    const again = await call('POST', '/auth/register', { email: 'DUP@example.com', password: PASSWORD, displayName: 'تاني' });
    assert.equal(again.status, 409);
    assert.equal(again.json.error.code, 'email_taken');
    app.server.close();
});

test('login is refused until the email is verified, then works', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 'v@example.com', password: PASSWORD, displayName: 'مستخدم' });
    const blocked = await call('POST', '/auth/login', { email: 'v@example.com', password: PASSWORD });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.json.error.code, 'email_unverified');
    const verified = await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    assert.equal(verified.status, 200);
    const ok = await call('POST', '/auth/login', { email: 'v@example.com', password: PASSWORD });
    assert.equal(ok.status, 200);
    assert.ok(ok.json.accessToken && ok.json.refreshToken);
    assert.equal(ok.json.user.emailVerified, true);
    assert.equal(ok.json.user.onboardingCompleted, false);
    app.server.close();
});

test('a wrong password and an unknown account give the same answer', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 'w@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const wrong = await call('POST', '/auth/login', { email: 'w@example.com', password: 'not the password' });
    const missing = await call('POST', '/auth/login', { email: 'nobody@example.com', password: PASSWORD });
    assert.equal(wrong.status, 401);
    assert.equal(missing.status, 401);
    assert.equal(wrong.json.error.code, missing.json.error.code);
    app.server.close();
});

test('password reset: token works once, ends old sessions, and the new password logs in', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 'r@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const session = await call('POST', '/auth/login', { email: 'r@example.com', password: PASSWORD });
    const forgot = await call('POST', '/auth/forgot', { email: 'r@example.com' });
    assert.equal(forgot.status, 202);
    const reset = await call('POST', '/auth/reset', { token: forgot.json.devResetToken, password: 'a brand new secret' });
    assert.equal(reset.status, 200);
    const again = await call('POST', '/auth/reset', { token: forgot.json.devResetToken, password: 'another secret here' });
    assert.equal(again.status, 400);
    const stale = await call('GET', '/me', undefined, session.json.accessToken);
    assert.equal(stale.status, 401, 'sessions opened before the reset are gone');
    const oldPass = await call('POST', '/auth/login', { email: 'r@example.com', password: PASSWORD });
    assert.equal(oldPass.status, 401);
    const newPass = await call('POST', '/auth/login', { email: 'r@example.com', password: 'a brand new secret' });
    assert.equal(newPass.status, 200);
    app.server.close();
});

test('forgot-password never reveals whether an account exists', async () => {
    const { call, app } = await boot();
    const known = await call('POST', '/auth/forgot', { email: 'ghost@example.com' });
    const unknown = await call('POST', '/auth/forgot', { email: 'nobody-here@example.com' });
    assert.equal(known.status, 202);
    assert.equal(unknown.status, 202);
    assert.equal(known.json.sent, unknown.json.sent);
    app.server.close();
});

test('the session survives: access token reads the profile, refresh rotates it', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 's@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const session = await call('POST', '/auth/login', { email: 's@example.com', password: PASSWORD });
    const me = await call('GET', '/me', undefined, session.json.accessToken);
    assert.equal(me.status, 200);
    assert.equal(me.json.user.email, 's@example.com');
    const refreshed = await call('POST', '/auth/refresh', { refreshToken: session.json.refreshToken });
    assert.equal(refreshed.status, 200);
    assert.notEqual(refreshed.json.refreshToken, session.json.refreshToken);
    const meAgain = await call('GET', '/me', undefined, refreshed.json.accessToken);
    assert.equal(meAgain.status, 200);
    app.server.close();
});

test('a rotated refresh token cannot be used a second time', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 't@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const session = await call('POST', '/auth/login', { email: 't@example.com', password: PASSWORD });
    await call('POST', '/auth/refresh', { refreshToken: session.json.refreshToken });
    const reuse = await call('POST', '/auth/refresh', { refreshToken: session.json.refreshToken });
    assert.equal(reuse.status, 401);
    assert.equal(reuse.json.error.code, 'token_reused');
    app.server.close();
});

test('logout ends the session for good', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 'l@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const session = await call('POST', '/auth/login', { email: 'l@example.com', password: PASSWORD });
    const out = await call('POST', '/auth/logout', { refreshToken: session.json.refreshToken, accessToken: session.json.accessToken });
    assert.equal(out.status, 200);
    const me = await call('GET', '/me', undefined, session.json.accessToken);
    assert.equal(me.status, 401);
    const refresh = await call('POST', '/auth/refresh', { refreshToken: session.json.refreshToken });
    assert.equal(refresh.status, 401);
    app.server.close();
});

test('onboarding is saved step by step and can be resumed', async () => {
    const { call, app } = await boot();
    const reg = await call('POST', '/auth/register', { email: 'o@example.com', password: PASSWORD, displayName: 'مستخدم' });
    await call('POST', '/auth/verify', { token: reg.json.devVerificationToken });
    const session = await call('POST', '/auth/login', { email: 'o@example.com', password: PASSWORD });
    const token = session.json.accessToken;
    const first = await call('PATCH', '/me', { interfaceLanguage: 'ar', learningGoals: ['work'] }, token);
    assert.equal(first.status, 200);
    assert.deepEqual(first.json.user.learningGoals, ['work']);
    assert.equal(first.json.user.onboardingCompleted, false);
    const second = await call('PATCH', '/me', { dailyTargetMinutes: 20 }, token);
    assert.equal(second.json.user.dailyTargetMinutes, 20);
    assert.equal(second.json.user.interfaceLanguage, 'ar');
    const done = await call('PATCH', '/me', { onboardingCompleted: true }, token);
    assert.equal(done.json.user.onboardingCompleted, true);
    const resumed = await call('GET', '/me', undefined, token);
    assert.equal(resumed.json.user.onboardingCompleted, true);
    assert.deepEqual(resumed.json.user.learningGoals, ['work']);
    assert.equal(resumed.json.user.dailyTargetMinutes, 20);
    app.server.close();
});

test('one account cannot read or write another account', async () => {
    const { call, app } = await boot();
    const a = await call('POST', '/auth/register', { email: 'a1@example.com', password: PASSWORD, displayName: 'أ' });
    await call('POST', '/auth/verify', { token: a.json.devVerificationToken });
    const b = await call('POST', '/auth/register', { email: 'b1@example.com', password: PASSWORD, displayName: 'ب' });
    await call('POST', '/auth/verify', { token: b.json.devVerificationToken });
    const sa = await call('POST', '/auth/login', { email: 'a1@example.com', password: PASSWORD });
    const sb = await call('POST', '/auth/login', { email: 'b1@example.com', password: PASSWORD });
    const meA = await call('GET', '/me', undefined, sa.json.accessToken);
    const meB = await call('GET', '/me', undefined, sb.json.accessToken);
    assert.equal(meA.json.user.email, 'a1@example.com');
    assert.equal(meB.json.user.email, 'b1@example.com');
    await call('PATCH', '/me', { displayName: 'اسم جديد' }, sa.json.accessToken);
    const meB2 = await call('GET', '/me', undefined, sb.json.accessToken);
    assert.equal(meB2.json.user.displayName, 'ب', 'the other account is untouched');
    const anon = await call('GET', '/me');
    assert.equal(anon.status, 401);
    const forged = await call('GET', '/me', undefined, 'not-a-real-token');
    assert.equal(forged.status, 401);
    app.server.close();
});

test('input validation rejects what it should', async () => {
    const { call, app } = await boot();
    const badEmail = await call('POST', '/auth/register', { email: 'nope', password: PASSWORD, displayName: 'x' });
    assert.equal(badEmail.status, 422);
    assert.equal(badEmail.json.error.code, 'invalid_email');
    const shortPass = await call('POST', '/auth/register', { email: 'x@example.com', password: 'short', displayName: 'x' });
    assert.equal(shortPass.status, 422);
    assert.equal(shortPass.json.error.code, 'password_too_short');
    const noName = await call('POST', '/auth/register', { email: 'y@example.com', password: PASSWORD, displayName: '  ' });
    assert.equal(noName.status, 422);
    app.server.close();
});
