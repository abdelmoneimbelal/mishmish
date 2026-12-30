# Lisan — Android app

Arabic-first English learning app. One short session a day, a course ladder from
A1 upward, and progress that stays on the phone.

## Layout

- `web/src` — the whole UI and content in TypeScript/React.
  - `content.ts` — every sentence and word (id, scenario, level, English, Arabic).
  - `engine.ts` — the daily session, spaced repetition, streak, weekly goal.
  - `course.ts` — the CEFR ladder: units, lessons, unit tests, level tests, placement.
  - `App.tsx`, `Home.tsx`, `Onboarding.tsx`, `Plan.tsx`, `CourseView.tsx`,
    `Progress.tsx`, `SessionView.tsx`, `ui.tsx`.
  - `main-android.tsx` — the Android entry point.
  - `kit-shim.tsx` — stand-in for the hosted-File runtime, used only by the Android build.
- `android/` — the native shell: `AndroidManifest.xml`, `java/com/instinct/lisan/MainActivity.java`
  (WebView, text-to-speech bridge, microphone bridge), `res/` (launcher icon, adaptive icon,
  monochrome layer), `assets/www` (index.html, app.css; app.js is generated).

## Build

Needs Node (for esbuild), JDK 17, and Android SDK build-tools 34 with platform android-34.

```sh
export JAVA_HOME=/path/to/jdk-17
export ANDROID_SDK_ROOT=/path/to/android-sdk

cd web && npm install
npx esbuild src/main-android.tsx --bundle \
  --outfile=../android/assets/www/app.js --minify --format=iife --jsx=automatic \
  --target=es2018 --define:process.env.NODE_ENV='"production"' \
  --loader:.woff2=dataurl --alias:@instinct/files=./src/kit-shim.tsx

cd .. && ./build.sh
```

`build.sh` runs aapt2, javac, d8, packages, and signs. Set `VERSION_CODE` and
`VERSION_NAME` in the script (or pass them as env) for each release.

## Signing

The release keystore is **not** in this repository, by design. Put it somewhere
private and point the build at it:

```sh
export LISAN_KEYSTORE=/secure/lisan-release.jks
export LISAN_KEYPASS_FILE=/secure/pass.txt   # one line, the keystore password
```

The keystore and its password are kept in the owner's vault (entry:
"Lisan release keystore"). Every release must use that same key, or installed
copies cannot be updated in place.
