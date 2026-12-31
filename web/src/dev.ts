// True only in a build made for the screenshot rig. The release build passes
// --define:__DEV_HARNESS__=false, so every demo branch below is folded away and
// no sample progress can be reached from a shipped apk.
declare const __DEV_HARNESS__: boolean | undefined;
export const DEV_HARNESS: boolean = typeof __DEV_HARNESS__ === 'boolean' ? __DEV_HARNESS__ : false;
