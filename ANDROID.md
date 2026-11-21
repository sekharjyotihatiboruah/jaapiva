# Jaapiva Android test build

This Capacitor project bundles the Vite production build and uses the same Supabase project as the web app. The Android application ID is `com.jaapiva.app`.

## Build on Windows

Use Android Studio with Android SDK Platform 35 and its bundled JDK 21. Run these commands from the project folder in CMD.

```cmd
npm.cmd ci
npm.cmd run build
npx.cmd cap sync android
npx.cmd cap open android
```

After Gradle sync completes, build a debug APK from Android Studio. The default output path is `android\app\build\outputs\apk\debug\app-debug.apk`. Re-run the web build and Capacitor sync after changing frontend code.

## Trip sharing

Set `VITE_PUBLIC_WEB_URL` in `.env.local` to the public HTTPS Jaapiva V2 site that supports `/t/<token>` and uses the same Supabase project. Rebuild and resync. Until this is configured, the Android app explains that trip links are unavailable. Web trip sharing still uses the current website address.

## Phone checks

Verify password sign-in, OTP signup and recovery, posting a ride as a Host, and requesting, accepting, starting and ending a ride with a Dost account. Check foreground sounds, document uploads, and Android Back on a physical phone. The debug APK is for testing. Store distribution requires a release build and release signing.
