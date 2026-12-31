# Phase 01 — Step 1: Project Inspection

> Working notes for Phase 01. Everything below was read from the repository as it stands at commit `b20c54c`, not recalled. Where something is a guess it is marked **(guess)**.

## What the project actually is today

| Layer | What is there | Evidence |
|---|---|---|
| UI | React 18 + TypeScript, one bundle | `web/src/*.tsx`, esbuild to `android/assets/www/app.js` (1.3 MB minified) |
| Styling | Hand-written CSS, one file | `web/src/style.css` → `app.css` (366 KB), literal hex colours, no token layer |
| State | `useState` + `localStorage` through `useSaved` | `web/src/ui.tsx`, keys `mishmish:de.*` |
| Routing | A view state machine, no router | `App.tsx` `View` union + `setView` |
| i18n | `t(ar, en)` helper on a stored language key | `web/src/chrome.ts` |
| RTL | `dir="rtl"` on `<html>` | `android/assets/www/index.html` |
| Android shell | One Java activity with a WebView | `android/java/com/instinct/mishmish/MainActivity.java` |
| Build | Hand-run aapt2 → javac → d8 → zipalign → apksigner | `build.sh`, no Gradle |
| SDK | minSdk 23, targetSdk 34, package `com.instinct.mishmish`, own signing key | `aapt2 dump badging` |
| Tests | Node suites over the pure TypeScript modules | `web/test/*.test.ts`, `run-all.sh` |
| Content | 18 MB of audio + all lessons, local | `android/assets/www/voice` (1,551 files) |

## What works (behaviour to keep)

- Lesson sessions, unit tests, the A1 level test and the placement test, with the certificate and the level move.
- Spaced review (`ReviewView`), progress counters (`Stats`), the week path and streak, settings, backup/restore, language switch, theme switch.
- All of it runs with no network at all. Nothing is sent anywhere.

## What does not exist yet

- No iOS project. No native layer beyond the WebView shell.
- No backend, no accounts, no sync, no AI of any kind.
- No error boundary, no analytics, no crash reporting.
- No design-token layer, no component library with a documented API.
- No accessibility pass and no layout test below 360 px or above 430 px.

## Real weaknesses, ranked

1. **Build is unmanaged.** aapt2/javac/d8 by hand, no Gradle, no CI, no reproducible artefact. This is the biggest risk to scaling the team.
2. **One CSS file with literal colours.** A palette change means editing hundreds of declarations; dark mode is already patched by hand in two places.
3. **WebView shell.** Fine for this phase, but speech, background audio, notifications and store-quality performance all get harder here.
4. **State in localStorage only.** No schema version, no migration path, no multi-device story.
5. **No router.** Deep links and tab restoration are manual; the back stack is one string.
6. **Verification is web-layer only.** Screens are checked in Chrome at 390×844; nothing runs on a device in CI.

## Consequences for Phase 01

- The visual layer can be replaced wholesale; the behaviour above must keep working untouched.
- New palette (deep navy, electric blue, fresh mint, soft white) goes into a token layer that every screen reads, so dark is designed, not patched.
- Strings move behind one localisation source before more screens are added.
- Navigation becomes five destinations with a real back stack.
