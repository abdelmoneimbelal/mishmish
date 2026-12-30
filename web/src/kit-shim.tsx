import React, { useCallback, useState } from 'react';

/* Stand-in for @instinct/files inside the Android build. */

export const FileRouter = (props: { children?: React.ReactNode }) => <>{props.children}</>;

export function FileCard(props: any) {
    const { children, ...rest } = props;
    return (
        <div className="ls-card" {...rest}>
            {children}
        </div>
    );
}

export function useLocalState<T>(key: string, initial: T) {
    const [value, setValue] = useState<T>(() => {
        try {
            const raw = window.localStorage.getItem(`mishmish:${key}`);
            return raw ? (JSON.parse(raw) as T) : initial;
        } catch {
            return initial;
        }
    });
    const set = useCallback((next: T) => {
        setValue(next);
        try {
            window.localStorage.setItem(`mishmish:${key}`, JSON.stringify(next));
        } catch {
            /* storage full or blocked */
        }
    }, [key]);
    return [value, set, { ready: true }];
}

export const useFileContext = () => ({ isOwnerUser: true });
export const useWakeAgent = () => ({ status: 'unavailable', busy: false, wakeAgent: () => {} });
