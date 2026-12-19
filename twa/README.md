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

Once, on a new computer: `npm i -g @bubblewrap/cli`, then `bubblewrap doctor`
(it offers to download JDK 17 and the Android SDK).

After editing `twa-manifest.json` (raise `appVersionCode` by 1 and set
`appVersionName` for every APK you hand out):

```powershell
cd twa
bubblewrap update --skipVersionUpgrade
bubblewrap build
```

`bubblewrap build` asks for the keystore password and writes
`app-release-signed.apk`. Git ignores the APK; share it by WhatsApp or Drive.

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
