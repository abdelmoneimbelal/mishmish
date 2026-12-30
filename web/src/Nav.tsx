/** The floating nav: the four places he moves between, always one tap away.
 *  It floats over the screen rather than sitting in it, so a long page keeps its
 *  own scroll and the bar keeps its place. Hidden during a session or the first run. */
import React from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './ui';
import { t } from './chrome';

export type NavPlace = 'home' | 'course' | 'review' | 'progress' | 'account';

export function FloatingNav(props: { here: NavPlace; onGo: (place: NavPlace) => void }) {
    const items: { key: NavPlace; label: string; icon: string }[] = [
        { key: 'home', label: t('الرئيسية', 'Home'), icon: 'home' },
        { key: 'course', label: t('المنهج', 'Course'), icon: 'calendar' },
        { key: 'review', label: t('مراجعة', 'Review'), icon: 'review' },
        { key: 'progress', label: t('تقدّمك', 'Progress'), icon: 'chart' },
        { key: 'account', label: t('حسابك', 'Account'), icon: 'person' },
    ];
    return createPortal(
        <nav className="p2-nav" aria-label={t('التنقل', 'Navigation')}>
            {items.map((it) => (
                <button
                    key={it.key}
                    type="button"
                    className={`p2-nav-item${props.here === it.key ? ' p2-nav-on' : ''}`}
                    onClick={() => props.onGo(it.key)}
                    aria-current={props.here === it.key ? 'page' : undefined}
                >
                    <Icon name={it.icon} size={17} />
                    <span className="p2-nav-lbl">{it.label}</span>
                </button>
            ))}
        </nav>,
        document.body
    );
}
