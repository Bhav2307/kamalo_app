# KAMALO

The KAMALO rewards and payments app (React Native CLI). All user data and catalogue content comes from the KAMALO API; the app has no offline or demo mode.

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
| `API_BASE_URL` | Server address, required. `https://host` or `https://host/v1/api`. Release builds accept https only; debug builds also allow the development servers listed in `android/app/src/debug/res/xml/network_security_config.xml` |
| `API_TIMEOUT_MS` | Request timeout in milliseconds |
| `API_TEST_SERVER` | `true` only when `API_BASE_URL` is a test server. Shows the AutoPay test buttons, and UPI AutoPay before it is live. Leave it out of builds for real users |

Rebuild the app after changing `.env`. Values in `.env` are packed into the app, so never put secrets there.

## Run

```powershell
npx react-native start
```

```powershell
npx react-native run-android
```

It installs as `com.kamalo.loyaltics`.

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

## Folders

`src/app` store and root, `src/theme` colours, sizes and fonts, `src/components` atoms/molecules/organisms/templates, `src/screens`, `src/features` (one Redux folder each), `src/services` (fetch wrapper, endpoints, storage), `src/navigation`, `src/__tests__`. `jest/backend.ts` is a stand-in API used by the tests only.
