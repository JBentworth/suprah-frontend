# Suprah AI Android (Google Play)

The Android app is a Capacitor 8 shell around the live site, matching iOS:

- Application ID: `com.suprah.app`
- Display name: `Suprah AI`
- WebView URL: `https://www.suprah-app.com`
- Android user-agent marker: `SuprahAndroidApp`
- iOS user-agent marker remains `SuprahiOSApp`

The native project lives in `android/`. Capacitor copies `dist/` into the app as a fallback page; runtime content still comes from `server.url`.

## Prerequisites

- Node.js 22+
- JDK 21
- Android Studio Otter (2025.2.1) or newer, or the Android SDK command-line tools
- Android SDK Platform 36 and Build-Tools 36

Set `ANDROID_HOME` (or create `android/local.properties` with `sdk.dir=...`). Do not commit `local.properties`, keystores, or `google-services.json`.

## Sync and open

```bash
npm install
npm run cap:sync:android
npm run cap:open:android
```

`npx cap sync android` is equivalent. Re-run it after changing `capacitor.config.ts` or Capacitor plugins.

## Debug build

```bash
cd android
./gradlew assembleDebug
```

The debug APK is written under `android/app/build/outputs/apk/debug/`.

## Google Play AAB (release)

1. Create an upload keystore and keep it outside git.
2. Put signing values in environment variables or a local untracked `android/keystore.properties` file. Never commit passwords.
3. Point the release build at that keystore from Android Studio (**Build > Generate Signed Bundle / APK**) or from Gradle signing config that reads the untracked properties.
4. Build the Play bundle:

```bash
cd android
./gradlew bundleRelease
```

5. Upload `android/app/build/outputs/bundle/release/app-release.aab` to Google Play Console for `com.suprah.app`.
6. Increase `versionCode` / `versionName` in `android/app/build.gradle` for every Play upload.

Example untracked `android/keystore.properties` (placeholders only):

```
storeFile=/absolute/path/to/suprah-upload.jks
storePassword=
keyAlias=
keyPassword=
```

## Push notifications

Android 13+ needs `POST_NOTIFICATIONS`, which is declared in `AndroidManifest.xml`. Firebase Cloud Messaging also needs a local `android/app/google-services.json` from the Firebase project for `com.suprah.app`. That file is gitignored. Until it is present, the Gradle script skips the Google Services plugin and push delivery stays off.

The current web client still registers native push only on Capacitor iOS (APNs). Shipping Android FCM also needs the backend register path to accept Android tokens.

## Brand assets

Launcher icons and splash screens were generated from `assets/icon.png` and `assets/splash.png`. After replacing those files, regenerate the Android densities and run `npm run cap:sync:android`.
