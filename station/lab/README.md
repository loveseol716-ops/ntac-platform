# NTAC Sweat W01 review

Review branch only. Do not publish or merge before owner sign-off. No scoring, production API writes, or changes to deployment workflows.

Run python build.py in this directory. Open preview.html locally for synthetic profiles, TV1/TV2, reports and coach what-if tests. Only test summaries with explicit opt-in use local storage. No writeback to TT or running schedules. Pace rules are illustrative and require coach validation.

For Windows development, use the existing station dependencies and station_config, run station/receiver.py from source after generating lab/station.html. To package later, include --add-data "lab/station.html:lab" and bridge.py in the PyInstaller build. The existing production binary does not include this view. The local TV window is opt-in, loopback only, with a random per-process credential. Select the W01 class, enter known max HR per person if available, then start at class start. Use HDMI or mirror the screen. TV2 uses the most recent BPM, individual maximum, and zone with no inferred work or rest states. A change of session clears the view. The example reports aggregate all available seconds in a 50-minute class. Same-type comparison requires 90% coverage for both sessions. The receiver uses the existing station eligibility checks. No member pulse history is persisted. The review UI does not replace the production TV2 URL.

Tests from this directory: node test_engine.cjs, python test_bridge.py, python preview.py. Python UI checks use Playwright and optional CHROMIUM executable path. Validate physical BLE, device identity, six simultaneous streams, actual display size and privacy controls before any release. Server-side member history, real workout imports, scheduling and remote TV delivery are not enabled.
