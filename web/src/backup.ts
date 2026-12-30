// Moving progress out of the app and back in.
//
// Everything the learner has lives in the WebView's local storage, which an
// uninstall deletes. The Android bridge opens the system save dialog and the
// system file picker; the payload is the four keys, tagged so a file from
// another app, or a future version, is refused instead of half-applied.
const KEYS = ['de.profile.v1', 'de.srs.v1', 'de.stats.v1', 'de.course.v1'];

export type BackupResult = { ok: boolean; reason?: string };

function bridge(): any {
    return typeof window !== 'undefined' ? (window as any).AndroidBackup : null;
}

export function backupAvailable(): boolean {
    const b = bridge();
    return Boolean(b && typeof b.save === 'function');
}

export function saveBackup(): Promise<BackupResult> {
    const b = bridge();
    if (!b) return Promise.resolve({ ok: false, reason: 'unsupported' });
    const keys: Record<string, string> = {};
    for (const k of KEYS) {
        const v = window.localStorage.getItem(`mishmish:${k}`);
        if (v !== null) keys[k] = v;
    }
    const payload = JSON.stringify({ app: 'mishmish', version: 1, at: new Date().toISOString(), keys });
    return new Promise((resolve) => {
        (window as any).__backupResult = (r: any) => {
            (window as any).__backupResult = null;
            resolve({ ok: Boolean(r && r.ok), reason: r && r.reason });
        };
        b.save(payload);
    });
}

export function loadBackup(): Promise<BackupResult> {
    const b = bridge();
    if (!b) return Promise.resolve({ ok: false, reason: 'unsupported' });
    return new Promise((resolve) => {
        (window as any).__backupResult = (r: any) => {
            (window as any).__backupResult = null;
            if (!r || !r.ok || !r.data) {
                resolve({ ok: false, reason: (r && r.reason) || 'cancelled' });
                return;
            }
            let parsed: any;
            try {
                parsed = JSON.parse(r.data);
            } catch {
                resolve({ ok: false, reason: 'broken' });
                return;
            }
            if (!parsed || parsed.app !== 'mishmish' || !parsed.keys || typeof parsed.keys !== 'object') {
                resolve({ ok: false, reason: 'foreign' });
                return;
            }
            let wrote = 0;
            for (const k of KEYS) {
                const v = parsed.keys[k];
                if (typeof v === 'string') {
                    window.localStorage.setItem(`mishmish:${k}`, v);
                    wrote += 1;
                }
            }
            resolve(wrote > 0 ? { ok: true } : { ok: false, reason: 'empty' });
        };
        b.load();
    });
}

export function backupLine(r: BackupResult): string {
    if (r.ok) return 'تم.';
    switch (r.reason) {
        case 'unsupported':
            return 'النقل مش متاح على النسخة دي.';
        case 'foreign':
            return 'الملف ده مش ملف مشمش.';
        case 'broken':
            return 'الملف مش مقروء.';
        case 'empty':
            return 'الملف مفيهوش تقدم.';
        case 'cancelled':
            return 'اتلغى.';
        case 'dialog':
            return 'الجهاز مش بيفتح شاشة الملفات.';
        case 'write':
            return 'مقدرتش أكتب الملف.';
        case 'read':
            return 'مقدرتش أقرا الملف.';
        default:
            return 'مقدرتش أكمّل.';
    }
}
