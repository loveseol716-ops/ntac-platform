# NTAC for iOS — Apple Health running pilot

Separate from the web app and the existing BLE heart-rate pilot. Native SwiftUI iPhone app, iOS 16+. Device-local read-only HealthKit MVP.

- Explicit Apple Health permission request for workouts, running/walking distance and heart rate; no writes.
- Running workouts in the last 7 or 30 days, distance, workout time, mean pace, associated mean heart rate when available, and source app name. No GPS routes, sleep, medical or all-day metrics.
- Distance and pace totals omit unavailable inputs; a workout from another app in Apple Health is not automatically identified as an Apple Watch workout.
- No network calls, account credentials, storage of imported records, upload, analytics or background collection. Records are cleared on background or manual clear. HealthKit read authorization is not inferred from a successful permission request.
- Existing web hosting and production Supabase are intentionally unchanged.

## Build and test
Open `NTACHealthKit.xcodeproj` from this directory in Xcode on macOS. Choose your Apple Developer team for device signing and ensure the HealthKit capability and bundle identifier are registered. Build for an iPhone; permission denial, partial authorization, refresh, workout with missing quantities, background clear, and physical Apple Watch to iPhone sync must be verified with the user's device before distribution. The simulator build proves compilation, not a real Apple Watch connection.

Pure calculation test: `swiftc RunSummary.swift Tests/main.swift -o /tmp/ntac-run-tests && /tmp/ntac-run-tests`.

## Next phase: authenticated NTAC import (intentionally disabled)
Use a native signed-in NTAC session with Keychain token storage. Ask for a separate explicit import/health-data choice and present the finalized privacy notice. Show the specific records before transmission. Server derives member identifier from the verified session, checks current consent/withdrawal, validates fields, and rejects staff/member impersonation. A provider + account + workout ID unique key makes imports idempotent; minimum required fields only. Never put a service key in the client or upload GPS or raw health samples. Handle revoked access, deletion requests, shared-service identities and deduplication across Garmin/Zepp/Apple. Confirm Apple's health-data requirements and processor arrangements before enabling this feature. Design imported workouts separately from live heart-rate broadcasting and optional coach/leaderboard sharing.

No live TV, production backend changes, Apple Developer enrollment or App Store submission are included in this pilot. No claim of real device validation until tested. App Store icon, screenshots, release signing and privacy declarations remain to be completed.
