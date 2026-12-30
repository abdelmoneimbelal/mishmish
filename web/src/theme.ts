/** The chrome's theme. «جهازك» follows the phone, otherwise light or dark is pinned.
 *  Applied on <html> so the page background and every screen read the same value,
 *  and handed to the shell so the status and navigation bars sit on the same surface. */
export type Theme = 'system' | 'light' | 'dark';

const KEY = 'mishmish:theme.v1';

export function loadTheme(): Theme {
    try {
        const raw = window.localStorage.getItem(KEY);
        return raw === 'light' || raw === 'dark' ? raw : 'system';
    } catch {
        return 'system';
    }
}

/** Is this theme dark once «جهازك» is resolved against the phone's setting? */
export function isDark(theme: Theme): boolean {
    if (theme === 'dark') return true;
    if (theme === 'light') return false;
    try {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
        return false;
    }
}

function tellShell(dark: boolean) {
    try {
        const shell = (window as unknown as { AndroidChrome?: { setSurface?: (d: boolean) => void } }).AndroidChrome;
        if (shell && shell.setSurface) shell.setSurface(dark);
    } catch {
        /* not in the Android shell */
    }
}

export function applyTheme(theme: Theme) {
    const el = document.documentElement;
    if (theme === 'system') delete el.dataset.theme;
    else el.dataset.theme = theme;
    tellShell(isDark(theme));
}

export function saveTheme(theme: Theme) {
    try {
        window.localStorage.setItem(KEY, theme);
    } catch {
        /* storage full or blocked */
    }
    applyTheme(theme);
}

/** While the theme follows the phone, a change in the phone's setting is a change here. */
export function watchSystemTheme() {
    try {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const onChange = () => applyTheme(loadTheme());
        if (mq.addEventListener) mq.addEventListener('change', onChange);
        else if ((mq as unknown as { addListener?: (f: () => void) => void }).addListener) {
            (mq as unknown as { addListener: (f: () => void) => void }).addListener(onChange);
        }
    } catch {
        /* no media queries */
    }
}
