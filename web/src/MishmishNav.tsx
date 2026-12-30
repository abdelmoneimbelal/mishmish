/** مشمش's navigation: three doors and one big button.
 *
 *  The lesson is the thing he opens the app for, so it gets its own round button
 *  floating over the screen. Everything else is a quiet dock underneath:
 *  النهاردة، المسار، أنا. Three places, not five. */
import React from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './ui';
import { t } from './chrome';

export type NavPlace = 'home' | 'course' | 'review' | 'progress' | 'account';

export function MishmishNav(props: { here: NavPlace; onGo: (place: NavPlace) => void; onStart?: () => void; label?: string }) {
    const items: { key: NavPlace; label: string; icon: string }[] = [
        { key: 'home', label: t('النهاردة', 'Today'), icon: 'home' },
        { key: 'course', label: t('المسار', 'Path'), icon: 'calendar' },
        { key: 'progress', label: t('أنا', 'Me'), icon: 'chart' },
    ];
    return createPortal(
        <>
            {props.onStart ? (
                <button type="button" className="mmfab" onClick={props.onStart} aria-label={props.label || t('ابدأ الدرس', 'Start the lesson')}>
                    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
                    </svg>
                    <span>{props.label || t('ابدأ الدرس', 'Start the lesson')}</span>
                </button>
            ) : null}
            <nav className="mmdock" aria-label={t('التنقل', 'Navigation')}>
                {items.map((it) => (
                    <button
                        key={it.key}
                        type="button"
                        className={`mmdock-item${props.here === it.key ? ' mmdock-on' : ''}`}
                        onClick={() => props.onGo(it.key)}
                        aria-current={props.here === it.key ? 'page' : undefined}
                    >
                        <Icon name={it.icon} size={20} />
                        <span>{it.label}</span>
                    </button>
                ))}
            </nav>
        </>,
        document.body
    );
}
