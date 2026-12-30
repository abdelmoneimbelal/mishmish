import React from 'react';
import type { Level, Purpose } from './content';
import { OnboardingView } from './OnboardingView';
import type { OnboardingDraft } from './OnboardingView';

export function Onboarding(props: {
    initial?: { purpose: Purpose; level: Level; time: string } | null;
    initialStep?: number;
    draft?: OnboardingDraft | null;
    placement?: { level: string; score: number } | null;
    onDraft?: (draft: OnboardingDraft) => void;
    onPlacement: () => void;
    onFinish: (purpose: Purpose, level: Level, time: string) => void;
    onCancel?: () => void;
}) {
    // Rebuilt on design system v2: see OnboardingView.tsx.
    return <OnboardingView {...props} />;
}
