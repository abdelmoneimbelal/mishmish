/** Five destinations, one bar. Every one of them opens a real screen. */
import React from 'react';
import { t } from '../chrome';

export type TabKey = 'home' | 'learn' | 'tutor' | 'progress' | 'profile';

const ICONS: Record<TabKey, string> = {
    home: 'M4 12l8-7 8 7v7a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z',
    learn: 'M5 5h9a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H5zM21 5h-2a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h2z',
    tutor: 'M12 3a7 7 0 0 1 7 7v4a3 3 0 0 1-3 3h-1l-3 4v-4a7 7 0 0 1-7-7 7 7 0 0 1 7-7z',
    progress: 'M5 19V9m5 10V5m5 14v-7m5 7V8',
    profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
};

export function TabBar(props: { here: TabKey; onGo: (tab: TabKey) => void }) {
    const items: { key: TabKey; label: string }[] = [
        { key: 'home', label: t('النهاردة', 'Today') },
        { key: 'learn', label: t('التعلّم', 'Learn') },
        { key: 'tutor', label: t('المدرّس', 'Tutor') },
        { key: 'progress', label: t('تقدّمي', 'Progress') },
        { key: 'profile', label: t('حسابي', 'Profile') },
    ];
    return (
        <nav className="ds-tabs" aria-label={t('التنقل', 'Navigation')}>
            {items.map((it) => (
                <button
                    key={it.key}
                    type="button"
                    className="ds-tab"
                    aria-current={props.here === it.key ? 'page' : undefined}
                    onClick={() => props.onGo(it.key)}
                >
                    <span className="ds-tab-ico">
                        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                            <path d={ICONS[it.key]} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </span>
                    <span>{it.label}</span>
                </button>
            ))}
        </nav>
    );
}
