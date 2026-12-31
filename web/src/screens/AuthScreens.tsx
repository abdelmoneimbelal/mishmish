/** Register, sign in, verify, forgot, reset. One file, one look, one set of rules. */
import React, { useState } from 'react';
import { t } from '../chrome';
import { Btn, Card, Screen } from '../ds/ui';
import { Mascot } from '../mishmish';
import { authApi } from '../auth/api';
import { errorText, signIn, signUp } from '../auth/client';
import { authConfigured } from '../auth/config';

type Mode = 'signIn' | 'signUp' | 'forgot' | 'reset' | 'verify';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Field(props: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    type?: 'text' | 'email' | 'password';
    error?: string | null;
    autoComplete?: string;
    placeholder?: string;
}) {
    const [show, setShow] = useState(false);
    const isPassword = props.type === 'password';
    return (
        <label style={{ display: 'grid', gap: 6 }}>
            <span className="ds-kicker">{props.label}</span>
            <span style={{ position: 'relative', display: 'block' }}>
                <input
                    className="ds-input"
                    type={isPassword && !show ? 'password' : props.type === 'password' ? 'text' : props.type || 'text'}
                    value={props.value}
                    placeholder={props.placeholder}
                    autoComplete={props.autoComplete}
                    inputMode={props.type === 'email' ? 'email' : undefined}
                    dir={props.type === 'email' || isPassword ? 'ltr' : undefined}
                    onChange={(e) => props.onChange(e.target.value)}
                    style={{
                        width: '100%',
                        minHeight: 48,
                        padding: '0 14px',
                        paddingInlineEnd: isPassword ? 64 : 14,
                        borderRadius: 'var(--ds-r-md)',
                        border: `1px solid ${props.error ? 'var(--ds-danger)' : 'var(--ds-border-strong)'}`,
                        background: 'var(--ds-surface)',
                        color: 'var(--ds-ink)',
                        font: 'inherit',
                        fontSize: 15,
                    }}
                />
                {isPassword ? (
                    <button
                        type="button"
                        onClick={() => setShow((s) => !s)}
                        style={{
                            position: 'absolute',
                            insetInlineEnd: 6,
                            top: 6,
                            height: 36,
                            padding: '0 10px',
                            border: 0,
                            borderRadius: 10,
                            background: 'var(--ds-surface-2)',
                            color: 'var(--ds-ink-2)',
                            font: 'inherit',
                            fontSize: 12,
                            fontWeight: 700,
                        }}
                    >
                        {show ? t('اخفي', 'Hide') : t('ورّي', 'Show')}
                    </button>
                ) : null}
            </span>
            {props.error ? <span style={{ color: 'var(--ds-danger)', fontSize: 12 }}>{props.error}</span> : null}
        </label>
    );
}

export function AuthScreens(props: { onSignedIn: () => void; initial?: Mode; resetToken?: string }) {
    const [mode, setMode] = useState<Mode>(props.initial || 'signIn');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [done, setDone] = useState<string | null>(null);
    const [devLink, setDevLink] = useState<string | null>(null);

    if (!authConfigured()) {
        return (
            <Screen>
                <Card>
                    <div className="ds-h2">{t('الحساب مش متاح في النسخة دي', 'Accounts are not available in this build')}</div>
                    <p className="ds-small" style={{ marginTop: 8 }}>
                        {t('مفيش سيرفر تسجيل متوصل. التطبيق شغال عادي من غير حساب.', 'No auth server is configured, so the app runs without an account.')}
                    </p>
                </Card>
            </Screen>
        );
    }

    const emailError = email.length > 0 && !EMAIL_RE.test(email) ? t('الإيميل مش مظبوط', 'That email does not look right') : null;
    const passError = password.length > 0 && password.length < 10 ? t('١٠ حروف على الأقل', 'At least 10 characters') : null;

    async function run(fn: () => Promise<void>) {
        setBusy(true);
        setError(null);
        setDone(null);
        try {
            await fn();
        } catch (err: any) {
            setError(errorText(err && err.code ? err.code : 'server_error'));
        } finally {
            setBusy(false);
        }
    }

    const title =
        mode === 'signUp' ? t('اعمل حساب', 'Create an account')
        : mode === 'forgot' ? t('نسيت كلمة السر', 'Forgot password')
        : mode === 'reset' ? t('كلمة سر جديدة', 'New password')
        : mode === 'verify' ? t('تفعيل الإيميل', 'Verify your email')
        : t('تسجيل الدخول', 'Sign in');

    return (
        <Screen>
            <div style={{ display: 'grid', placeItems: 'center', gap: 8, padding: '8px 0 4px' }}>
                <Mascot mood="idle" size={84} />
                <h1 className="ds-h1" style={{ fontSize: 24 }}>{title}</h1>
            </div>

            <Card>
                <div className="ds-col" style={{ gap: 14 }}>
                    {mode === 'signUp' ? (
                        <Field label={t('اسمك', 'Your name')} value={name} onChange={setName} autoComplete="name" />
                    ) : null}
                    {mode !== 'reset' && mode !== 'verify' ? (
                        <Field label={t('الإيميل', 'Email')} type="email" value={email} onChange={setEmail} error={emailError} autoComplete="email" />
                    ) : null}
                    {mode !== 'forgot' ? (
                        <Field
                            label={mode === 'reset' ? t('كلمة السر الجديدة', 'New password') : t('كلمة السر', 'Password')}
                            type="password"
                            value={password}
                            onChange={setPassword}
                            error={passError}
                            autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                        />
                    ) : null}

                    {error ? <div style={{ color: 'var(--ds-danger)', fontSize: 13, fontWeight: 700 }}>{error}</div> : null}
                    {done ? <div style={{ color: 'var(--ds-mint)', fontSize: 13, fontWeight: 700 }}>{done}</div> : null}
                    {devLink ? (
                        <div className="ds-small" style={{ wordBreak: 'break-all' }}>
                            {t('لينك التجربة (بيظهر في وضع التطوير بس):', 'Dev link (development builds only):')} {devLink}
                        </div>
                    ) : null}

                    <Btn
                        block
                        disabled={busy || (mode !== 'verify' && mode !== 'reset' && (!email || !password))}
                        onClick={() =>
                            run(async () => {
                                if (mode === 'signUp') {
                                    const r = await signUp(email.trim(), password, name.trim());
                                    setDevLink(r.devVerificationToken || null);
                                    setDone(t('بعتنالك لينك تفعيل على الإيميل.', 'We sent a verification link to your email.'));
                                    setMode('verify');
                                    return;
                                }
                                if (mode === 'signIn') {
                                    await signIn(email.trim(), password);
                                    props.onSignedIn();
                                    return;
                                }
                                if (mode === 'forgot') {
                                    const r = await authApi.forgot(email.trim());
                                    setDevLink(r.devResetToken || null);
                                    setDone(t('لو الإيميل ده متسجل، اللينك في السكة.', 'If that email has an account, the link is on its way.'));
                                    return;
                                }
                                if (mode === 'reset') {
                                    await authApi.reset(props.resetToken || '', password);
                                    setDone(t('كلمة السر اتغيرت. سجّل دخول.', 'Password changed. Sign in.'));
                                    setMode('signIn');
                                    return;
                                }
                                if (mode === 'verify') {
                                    await authApi.verify(props.resetToken || '');
                                    setDone(t('الإيميل اتفعّل. سجّل دخول.', 'Email verified. Sign in.'));
                                    setMode('signIn');
                                }
                            })
                        }
                    >
                        {busy ? t('لحظة…', 'One moment…') : title}
                    </Btn>

                    <div className="ds-row" style={{ justifyContent: 'space-between' }}>
                        {mode !== 'signIn' ? (
                            <button type="button" className="ds-link" onClick={() => { setMode('signIn'); setError(null); setDone(null); }}>
                                {t('عندي حساب', 'I have an account')}
                            </button>
                        ) : (
                            <button type="button" className="ds-link" onClick={() => { setMode('signUp'); setError(null); setDone(null); }}>
                                {t('حساب جديد', 'New account')}
                            </button>
                        )}
                        {mode === 'signIn' ? (
                            <button type="button" className="ds-link" onClick={() => { setMode('forgot'); setError(null); setDone(null); }}>
                                {t('نسيت كلمة السر', 'Forgot password')}
                            </button>
                        ) : null}
                    </div>
                </div>
            </Card>
        </Screen>
    );
}
