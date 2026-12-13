# iOS production build checklist

Use this before every `eas build --platform ios --profile production`. The build uploads the latest git commit. Uncommitted app edits are not included. Store screenshots are not part of the binary.

Run the commands from `C:\Workspaces\CalSnapAI` in PowerShell. Separate commands with `;`, not `&&`.

Do not run `eas update` to put a 1.5.0 bundle on a 1.4.0, 1.3.0, 1.2.0, or 1.1.0 install. `runtimeVersion` policy is `appVersion`. An EAS Update reaches installs of that same marketing version only. A new marketing version needs a new App Store build.

## 1. Version

These must show the same marketing version, for example `1.5.0`:

- `app.json` → `expo.version`
- `package.json` → `version`
- `package-lock.json` → the root `version` and `packages[""].version`
- `app/(tabs)/settings.tsx` → the footer fallback string, currently `'1.5.0'`

`eas.json` has no marketing version. Leave it that way.

The iOS build number is remote. Do not set `ios.buildNumber` in `app.config.js`. `app.json` → `ios.buildNumber` is not the number that ships. EAS production uses the remote build number and increments it. A failed request can still consume a number. The next build must only be higher than the last build uploaded to App Store Connect. Apple does not require the numbers to be consecutive.

Read the current remote number before building:

```powershell
npx eas-cli build:version:get --platform ios --non-interactive
```

Settings shows that shipped number, not the project file. The footer uses `Application.nativeApplicationVersion` for the version and `Application.nativeBuildVersion` for `Build #`. Those read the installed app's Info.plist. Do not fall back to `app.json` or `expoConfig.ios.buildNumber`.

## 2. Saved data on an update

An App Store update keeps local data for an active trial and a paid plan. Before building, confirm all of these are still true:

- The AsyncStorage key is still `calsnap-storage-v2` in `services/storage.ts`
- The bundle id is still `com.senthilkannan.calsnapai`
- The persist merge keeps the saved state. It may remove only the sample weigh-ins `w-1` through `w-6`. It may also fill fiber on the five built-in staples when that field is missing. It must not clear meals, goals, trial state, or Pro.
- A RevenueCat update with no `entitlements.active` returns without clearing `is_pro_subscriber`
- The keychain quota key is still `calsnap_meal_quota`

Do not rename the storage key, wipe meals, or reset Pro on launch.

## 3. Config that stays as-is

- `eas.json` → `cli.appVersionSource` is `remote`
- `eas.json` → `build.production.autoIncrement` is `true`
- `eas.json` → `build.production.channel` is `production`
- `eas.json` → `submit.production.ios.appleId` is `senthilkannan930@gmail.com`
- `app.json` → `ios.bundleIdentifier` is `com.senthilkannan.calsnapai`
- `app.json` → `runtimeVersion.policy` is `appVersion`
- `app.json` plugins are `expo-router`, `expo-camera`, `expo-image-picker`, `expo-notifications`, `expo-apple-authentication`, and `expo-secure-store`
- `app.config.js` lists those same plugins and does not set `ios.buildNumber`

Do not start an Android build from this checklist. Do not add `expo-video`.

## 4. Tooling

```powershell
eas --version
```

If it says a newer `eas-cli` is available, upgrade before building:

```powershell
npm install -g eas-cli
```

## 5. Local checks

```powershell
npx tsc --noEmit
node --test test/*.js
npx expo config --type public --json
npx expo export --platform ios --output-dir .expo-export-check
Remove-Item -Recurse -Force .expo-export-check
git status --short
```

Pass looks like this:

- `tsc` exits with no errors
- `node --test` reports `fail 0`
- Expo config `version` matches the marketing version, `sdkVersion` is `57.0.0`, and `ios.bundleIdentifier` is `com.senthilkannan.calsnapai`
- The resolved config has no `ios.buildNumber`
- The iOS export finishes and prints the bundle. Metro `NO_COLOR` / `FORCE_COLOR` warnings can be ignored
- `git status` shows no uncommitted app changes that you still want in this build

Delete `.expo-export-check` even when the export fails, then fix the error and export again.

## 6. Build and submit

```powershell
eas build --platform ios --profile production --auto-submit
```

During the run, confirm:

- Environment `production` loads
- The remote build number increments from the previous EAS value
- Bundle identifier is `com.senthilkannan.calsnapai`
- Credentials are ready
- The project compresses, uploads, and receives a build URL

After the build finishes, confirm that build is attached to version `1.5.0` in App Store Connect. `--auto-submit` uploads the build. It does not send the version to review by itself.

On a phone that installed this build, Settings at the bottom reads `CalSnap AI v1.5.0 (Build #<the remote number>)`.

## 7. When the command fails

**503 Service Unavailable, after "Uploaded to EAS".** Expo accepted the archive and then failed to create the build. The app config is not the cause. Check https://status.expo.dev, upgrade `eas-cli` if it is behind, and run the same command again. Expect the remote build number to have moved ahead by one.

**Failure before upload.** Read the error. Usual causes are a version mismatch, a TypeScript or test error, an Apple login problem, or a credentials problem. Fix that and repeat from step 5. Do not bump the marketing version just to retry.

**Build number already used.** Leave the project build number unchanged. EAS will pick the next remote number.
