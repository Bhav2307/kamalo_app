# KAMALO (React Native copy)

A React Native CLI copy of the KAMALO 1.3.0 Android app for testing screens, flows and API calls. Demo data only; no real money, keys or accounts.

**Status:** type check, lint and tests pass, and the JavaScript bundle builds. It has **not** yet been built with Gradle or run on a device.

## Setup

You need Node 22 or newer, JDK 17 or newer and the Android SDK (Android Studio), with `ANDROID_HOME` set.
On Windows keep the project in a short path without spaces (for example `C:\kamalo`), because native Android builds can fail otherwise.

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

## Environment variables

| Name | Meaning |
|---|---|
| `API_BASE_URL` | Server address |
| `USE_MOCK` | `true` answers every call inside the app; `false` sends real requests |
| `API_TIMEOUT_MS` | Request timeout in milliseconds |

Rebuild the app after changing `.env`. Values in `.env` are packed into the app, so never put secrets there.

## Run

```powershell
npx react-native start
```

```powershell
npx react-native run-android
```

It installs as `in.budgetree.kamalo.rntest`, beside the original app.

## Test

```powershell
npm test
```

```powershell
npx tsc --noEmit
```

```powershell
npm run lint
```

## Build an APK

```powershell
cd android
```

```powershell
.\gradlew.bat assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/`. It is signed with the debug key from the template: fine for testing, not for publishing.

## Using it

Log in with any 10-digit number starting 6 to 9 and any 6-digit code except `000000`.
Profile has testing tools: user states, forced payment failure, 30 days ahead, reset, and API activity (speed and server errors).

## Folders

`src/app` store and root, `src/theme` colours, sizes and fonts, `src/components` atoms/molecules/organisms/templates, `src/screens`, `src/features` (one Redux folder each), `src/services` (fetch wrapper, endpoints, mock, storage), `src/navigation`, `src/__tests__`.
