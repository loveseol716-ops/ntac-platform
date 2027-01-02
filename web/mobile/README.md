# NTAC mobile preview

Node 22+. Use the existing web build's public Supabase environment variables. Run from web/mobile.

```sh
npm --prefix .. ci
npm ci
npm run build:web
# First setup only, for each desired platform
npx cap add android
npx cap add ios
npm run sync
```

The native build uses the local dist-native bundle and skips the web service worker. The default build keeps GitHub Pages and its PWA. Generated platform folders are temporary. Track native customizations before release.

The sync script renders launcher icons from the web favicon.

The preview ID and display name are provisional. Confirm store identifiers, native icons, signing, Garmin callback routing, authentication and data deletion before distribution. Test on physical devices with Android Studio and Xcode.
