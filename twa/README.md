# Interview Prep for Android (TWA)

**MSA-VTC (Muniseva Ashram Vocational Training Centre)**

The Android app is a Trusted Web Activity (TWA). It contains no copy of the app:
it opens the live web app, `https://msavtc-web2025.github.io/Interview-Prep-App/`,
full screen in the phone's Chrome. Every change to the web app reaches it
the same way it reaches the web app, through the service worker. Nothing in the
app's own files is different for the Android version.

| | |
|---|---|
| Package ID | `org.msavtc.interviewprep` (can never change) |
| Name under the icon | Interview Prep |
| Needs | Android 7.0 or newer (API 24, Bubblewrap's minimum) |
| Built with | [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) from `twa-manifest.json` |
| Signing key | `VTC-Docs\msavtc-keys\interviewprep.keystore`, alias `interviewprep`, **not in git** |
| Domain proof | `https://msavtc-web2025.github.io/.well-known/assetlinks.json`, in the repo `MsaVtc-web2025.github.io` |

## Keep the signing key safe

The keystore file and its password are the only way to publish an update that
installs over the existing app. If either is lost, every student has to uninstall
and install a new app. Keep a copy of both on the institute's drive. Never
commit the keystore; `.gitignore` refuses `*.keystore`.

## When a new APK is needed

Only when the name, the icon, the colours or the web address change. Question
banks, books, screens and fixes do not need one.

## Building

Once, on a new computer (what worked in December 2026; Bubblewrap's own
installer did not):

1. `npm i -g @bubblewrap/cli`, in your own PowerShell window.
2. Java 17 (Temurin) unpacked into `%USERPROFILE%\.bubblewrap\jdk\`.
3. Android **command-line tools 19.0** (`commandlinetools-win-13114758_latest.zip`),
   not a newer one: later releases replace `sdkmanager` with the new `android` tool,
   which Bubblewrap cannot use. Put its `bin` and `lib` in
   `%USERPROFILE%\.bubblewrap\android_sdk\cmdline-tools\latest\`, with a copy of
   `bin` and `lib` (and nothing else) in `android_sdk\` itself for Bubblewrap.
   A `source.properties` at the top of `android_sdk\` makes the build blind to
   every installed platform ("Failed to find target with hash string").
4. `%USERPROFILE%\.bubblewrap\config.json`:
   `{ "jdkPath": "...\\jdk\\jdk-17...", "androidSdkPath": "...\\android_sdk" }`,
   then `bubblewrap doctor`.
5. Accept the SDK licences:
   `sdkmanager.bat --sdk_root=<android_sdk> --licenses`.
6. If Gradle's download is reset (GitHub's file server is sometimes blocked
   here), get `gradle-8.11.1-bin.zip` from a mirror, check its SHA-256 against
   `https://services.gradle.org/distributions/gradle-8.11.1-bin.zip.sha256`, and
   put it in `%USERPROFILE%\.gradle\wrapper\dists\gradle-8.11.1-bin\<folder>\`.

Set `$env:JAVA_HOME` to the JDK folder in the window you build from.

After editing `twa-manifest.json` (raise `appVersionCode` by 1 and set
`appVersion`, the version name, for every APK you hand out):

```powershell
cd twa
bubblewrap update --skipVersionUpgrade
bubblewrap build
```

`bubblewrap build` asks for the keystore password and writes
`app-release-signed.apk` (and `app-release-bundle.aab`, for the Play Store if it
is ever used). Git ignores both; share the APK by WhatsApp or Drive.

The release key's SHA-256 fingerprint is in `twa-manifest.json` under
`fingerprints`:
`B8:8B:2A:58:2A:A3:75:98:1E:97:7A:3A:0D:ED:28:D3:E8:7D:E5:1F:65:7A:A6:0F:8C:A4:65:8D:4E:18:A9:C1`.

## The domain proof

Android shows the app without an address bar only if
`/.well-known/assetlinks.json` on the site lists this package and the signing
key's SHA-256 fingerprint. To print it again:

```powershell
cd twa
bubblewrap fingerprint generateAssetLinks
```

It must stay published in the `MsaVtc-web2025.github.io` repo, next to an empty
`.nojekyll` file (without it GitHub Pages hides folders whose names start with a
dot). If it is missing or wrong the app still works, but with a thin address bar
at the top.

Check it with Google's checker:
`https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://msavtc-web2025.github.io&relation=delegate_permission/common.handle_all_urls`

## What is different from "Add to Home screen"

- Installed from an APK: Android asks once to allow installing apps from
  WhatsApp or Files, and Play Protect may warn about an unknown developer.
- A short splash screen (the icon on the app's background colour) while Chrome starts.
- App info shows the package `org.msavtc.interviewprep`.
- A phone that also has the Chrome-installed version shows two icons. Both open
  the same app with the same saved progress, so the old one can be removed.
- A phone whose default browser cannot run a TWA opens the app in that
  browser's custom tab, which keeps its own storage.
- Long-pressing the icon offers **Site settings** (Chrome's settings for the
  app's address: microphone, storage), and App info → Storage → **Manage space**
  opens the same. Keep `enableSiteSettingsShortcut` **true**: with it false the
  app crashes on start on Android 17 (the helper library always switches that
  shortcut on or off, and Android 17 refuses a component the app lacks). Version
  1.0.0 had it false and does not open on Android 17; use 1.0.1 or later.
