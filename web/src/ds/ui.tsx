/** The Phase 01 component library: every screen is built out of these. */
import React from 'react';

export function Screen(props: { children: React.ReactNode; className?: string }) {
    return <div className={`ds-screen${props.className ? ' ' + props.className : ''}`}>{props.children}</div>;
}

export function Card(props: { children: React.ReactNode; hero?: boolean; flat?: boolean; className?: string; style?: React.CSSProperties }) {
    const cls = ['ds-card', props.hero ? 'ds-card-hero' : '', props.flat ? 'ds-card-flat' : '', props.className || ''].filter(Boolean).join(' ');
    return (
        <div className={cls} style={props.style}>
            {props.children}
        </div>
    );
}

export function Btn(props: {
    children: React.ReactNode;
    onClick?: () => void;
    variant?: 'solid' | 'ghost' | 'mint';
    block?: boolean;
    disabled?: boolean;
    className?: string;
}) {
    const cls = ['ds-btn', props.variant === 'ghost' ? 'ds-btn-ghost' : '', props.variant === 'mint' ? 'ds-btn-mint' : '', props.block ? 'ds-btn-block' : '', props.className || '']
        .filter(Boolean)
        .join(' ');
    return (
        <button type="button" className={cls} onClick={props.onClick} disabled={props.disabled}>
            {props.children}
        </button>
    );
}

export function Chip(props: { children: React.ReactNode; tone?: 'plain' | 'mint' | 'accent' }) {
    const cls = props.tone === 'mint' ? 'ds-chip ds-chip-mint' : props.tone === 'accent' ? 'ds-chip ds-chip-accent' : 'ds-chip';
    return <span className={cls}>{props.children}</span>;
}

export function Bar(props: { value: number; max: number; mint?: boolean }) {
    const pct = props.max > 0 ? Math.max(0, Math.min(1, props.value / props.max)) : 0;
    return (
        <div className={`ds-bar${props.mint ? ' ds-bar-mint' : ''}`}>
            <i style={{ width: `${pct * 100}%` }} />
        </div>
    );
}

export function Soon(props: { label: string }) {
    return <span className="ds-soon">{props.label}</span>;
}

export function Empty(props: { title: string; line?: string }) {
    return (
        <div className="ds-empty">
            <div className="ds-h2">{props.title}</div>
            {props.line ? <p className="ds-small">{props.line}</p> : null}
        </div>
    );
}

/** A loading pattern for anything that will one day come off the network. */
export function Skeleton(props: { lines?: number }) {
    const n = props.lines || 3;
    return (
        <div className="ds-col">
            {Array.from({ length: n }).map((_, i) => (
                <div key={i} className="ds-skel" style={{ width: `${100 - i * 12}%` }} />
            ))}
        </div>
    );
}

export function Splash(props: { out?: boolean; name: string; sub: string }) {
    return (
        <div className={`ds-splash${props.out ? ' ds-splash-out' : ''}`} aria-hidden={props.out ? 'true' : undefined}>
            <div className="ds-logo">
                <div className="ds-logo-mark">
                    <svg viewBox="0 0 48 48" width="56" height="56" aria-hidden="true">
                        <path d="M10 30c0-7 6-13 14-13s14 6 14 13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
                        <circle cx="18" cy="30" r="2.6" fill="#fff" />
                        <circle cx="30" cy="30" r="2.6" fill="#fff" />
                        <path d="M18 37c3 2.4 9 2.4 12 0" fill="none" stroke="#35e0b0" strokeWidth="3.4" strokeLinecap="round" />
                    </svg>
                </div>
                <div className="ds-logo-name">{props.name}</div>
                <div className="ds-logo-sub">{props.sub}</div>
            </div>
        </div>
    );
}
