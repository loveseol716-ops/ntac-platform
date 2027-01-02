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

## Release checks

The preview uses a separate application ID. Do not sign with production credentials or publish the preview.
The smoke builds use a placeholder project with no member data. Verify sign-in and device callbacks separately in an authorized test environment.
The signup email opens the production web confirmation page. After confirmation, return to the app to sign in.

Before store submission:
- Verify the legal entity, existing store accounts and D-U-N-S number. Reserve final identifiers and signing keys only after confirming ownership.
- Verify Garmin round trips and password recovery on both platforms. Check audio and timer behavior under lock and interruption.
- The profile deletion form respects the server's privacy release switch. Keep it closed until the operator queue, erasure of related data, retention disclosures and account removal are tested end to end with a disposable test account.
- Publish and verify the public deletion page and privacy policy. Complete store privacy, health, content rating and reviewer access forms.
