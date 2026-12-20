# Distribution — Bible Memory for iPhone and iPad

Current status: **2026-12-20 UTC / 2026-12-19 PST**. **1.0.0 (5)** is processed
in TestFlight and the owner confirmed successful physical-device testing.
Formal App Review is **not submitted**. The owner paused work because the
current computer cannot upload and requested continuation on another computer.
Do not retry uploads from the blocked computer.

Start with the [current handoff](app-store/HANDOFF.md),
[release state](app-store/release-state.json), and [public listing](app-store/listing.json).
The last Add for Review attempt reported missing Chinese fields, a missing
privacy-policy URL, and screenshots that had not finished processing. Earlier
fill/save/upload acknowledgements do not establish that those issues are resolved.

The saved App Store title is **Bible Memory | Lucas Academy**; the interface
uses **Bible Memory**. Bundle ID stays `org.lucasacademy.biblesequence`; itch keeps
its branding. First release is US-only, free, no IAP, copyright **2026 Lucas Academy**,
and manual release. Offline WEB Classic + CUV remains the iOS content decision.
The privacy-page product rename is now published with the existing anchor preserved.

Run `npm run ios:preflight` and follow its machine check before uploading.
Current screenshots and their hashes are versioned under `docs/app-store/`.
Signed archives, IPA, private contacts and full logs remain outside Git.
Older dated checks below are historical; the current handoff takes precedence.

Checked on 2026-11-23, on the ported build:

- 283 tests green, `tsc -b` clean, all three builds succeed (web, itch, ios).
- The `dist-native` bundle (11 MB) requests nothing but its own files: no
  `/api/*`, no other origin, no recorded-narration audio.
- In the iPhone 17 Pro Max and iPad Pro 13" simulators: Pick a Verse in English
  and 中文, Challenge through to the certificate, Guess Letters, 默写 with the
  keyboard up, Copy link, the footer link in the in-app Safari view, the
  certificate PNG in the share sheet, and the chosen language surviving a
  relaunch.
- An unsigned Release build for a real device (`generic/platform=iOS`, what
  Archive compiles) succeeds: arm64, 13 MB, privacy manifest inside.
- **Not checked, needs a real device:** narration and sound effects (simulator
  audio is not observable here).

Two things differ between the app and the web site by design:

- **Recorded narration is off in the iOS build** (`offlineNarration()` is true
  for `ios`, and the build drops `audio/cuv-fangfang` and `audio/web-louise`),
  so the app reads verses with the device voice. Bundling the recordings would
  add about 22 MB; a v1.1 decision, not a blocker.
- **Copy link shares the public web address** (`bible.lucasacademy.org/?passage=…`),
  because the app's own address means nothing outside the app.

The project ships from **one codebase** as:

| Target | `VITE_DIST_TARGET` | Output | Channel | Status |
| --- | --- | --- | --- | --- |
| web | `web` (default) | `dist/` | Cloudflare Worker at bible.lucasacademy.org | live, unchanged |
| itch | `itch` | `dist-itch/` → `lucas-academy-bible-itch.zip` | itch.io HTML5 | live, unchanged |
| ios | `ios` | `dist-native/` → Capacitor 8 → Xcode → App Store | Apple App Store | this plan |

Windows / Steam / Electron are **parked** (decision 2026-09-28: App Store only,
free app; see §1). Nothing in the code refers to them.

---

## 1. Decisions (locked, do not reopen)

1. **Apple App Store only, free.** No Steam, no Windows build, no Electron. No
   paid tier, no in-app purchase, and **no money or donation UI anywhere in the
   app**. Donations, when they come, are collected outside the app (website),
   and only once the nonprofit's own accounts and registrations allow it. This
   keeps the app eligible for Apple's nonprofit fee waiver later.
2. **App v1 is fully offline.** The complete public-domain **WEB** and
   **CUV** Bibles ship inside the app as per-book files (`public/web/`,
   `public/cuv/`, ~7.6 MB), so **Challenge, Pick a Verse and Daily Verse work with no
   network**, in English and 中文. Daily Verse rotates short, complete verses
   from the existing bilingual collection by device calendar date (owner
   requested 2026-12-11). Daily Scrabble, Word Search and every licensed translation (NIV, NIrV, NASB 2020, CCB, CCBT, KLB) are off
   because they need `/api/*` on the Worker and YouVersion's terms for native
   apps are unverified. Revisit licensed text in v2 only after checking
   YouVersion Platform terms.
3. **A wrapper, not a rewrite.** Capacitor 8 puts the same web build inside a
   native iOS shell (WKWebView); Xcode signs and uploads it. Not Tauri.
4. **Published by the organization**, not a personal account. Apple seller
   name: "Lucas Academy". Account Holder = the President.
5. **Manual first:** build locally, upload one TestFlight build by hand, then
   automate with GitHub Actions.
6. **Version number** has one source: `package.json` `version`. The web bundle
   reads it at build time; the Xcode project is synced from it (P2).

---

## 2. Code phases

### P1 — build targets + platform layer (done)

- `src/build-config.ts`: `VITE_DIST_TARGET=web|itch|ios` replaces the boolean
  `VITE_ITCH_BUILD` (still honoured as an alias so nothing external breaks).
  Feature flags per target:

  | flag | web | itch | ios |
  | --- | --- | --- | --- |
  | `dailyVerse` | on (Worker) | off | on (bundled rotation) |
  | `pickVerse` (Pick a Verse tab, `?passage=` links) | on | off | on |
  | `localTranslations` (English / 中文 between bundled WEB and CUV) | on | off | on |
  | `licensedTranslations` (NIV… via the Worker) | on | off | off |
  | `translationFooter` (public-domain attribution line) | on | off | on |
  | `offline` (never call `/api/*`) | no | yes | yes |

- Bundled editions: `scripts/build_bible_assets.py` writes `public/web/` and
  `public/cuv/` (one JSON per book + `index.json` catalogue) from eBible.org.
  `src/local-bible.ts` reads them; `books.ts` and `youversion.ts` route WEB
  and CUV there and licensed editions to the Worker. The web site uses the
  same path, so those two editions never hit the API anywhere.

- `npm run build:native` → `tsc -b && VITE_DIST_TARGET=ios vite build --base=./ --outDir dist-native`.
  Relative base because Capacitor serves the bundle from its own scheme.
  `build:itch` / `package:itch` behave exactly as before (they strip both
  bundled editions; itch stays the WEB Challenge only).
- `src/platform.ts`: the only file that knows which shell it runs in.
  Detection is by the `window.Capacitor` bridge object that the native shell
  injects, so the web bundle never imports Capacitor code. It exposes:
  - `saveFile(blob, filename)` — web: `<a download>`; iOS: write to the app
    cache via `@capacitor/filesystem`, then hand it to the system share sheet
    via `@capacitor/share` (Save Image / AirDrop / Files). `a.download` is a
    no-op inside WKWebView.
  - `openExternalLink(event)` — web: the anchor's own `target="_blank"`;
    iOS: `@capacitor/browser`, which slides an in-app Safari sheet over the
    game (Done returns to it). Without this a `_blank` link would replace the
    game inside the WebView with no way back.
  - `storage` — a `Storage`-shaped object. Web: `localStorage`. iOS: writes
    go to `localStorage` **and** `@capacitor/preferences`; `hydrateStorage()`
    (awaited once in `main.tsx` before render) restores `localStorage` from
    Preferences if WKWebView evicted it.
- Adapted call sites: `src/game/certificate.ts` (`saveFile`),
  `src/components/BibleAttribution.tsx` (`openExternalLink`),
  `src/game/progress.ts` (default store = `platform.storage`),
  `src/main.tsx` (`hydrateStorage()`).
- Dependencies added: `@capacitor/core`, `@capacitor/filesystem`,
  `@capacitor/share`, `@capacitor/preferences`, `@capacitor/browser`; dev
  `@capacitor/cli`. Plugins are loaded with dynamic `import()` inside the iOS
  branch only, so the web/itch bundles do not grow.
- Passage lookups go curated selection first (`src/data/bundled-web.ts`, the
  exact text the Challenge and the recordings use), then the bundled per-book
  files, then the Worker for licensed editions. Bundled editions carry
  `source: 'bundled'`, so the footer credits eBible.org, not YouVersion.
- `shareLinkBase()` in `build-config.ts`: a build with no site behind it
  (`offline`) bases Pick a Verse share links on `PUBLIC_SITE_URL`.
- Acceptance (met 2026-09-29, re-met on current main 2026-11-23): tests green
  (283), `tsc -b` clean, all three builds succeed; the `dist-native` bundle
  served locally plays CUV and WEB verses with zero `/api` requests.

### P2 — iOS project (done)

- `capacitor.config.ts`: `appId` `org.lucasacademy.biblesequence`, `appName`
  "Bible Memory", `webDir: 'dist-native'`. No `server.url`, no cleartext,
  no allowNavigation.
- `npx cap add ios --packagemanager SPM` — Swift Package Manager, so the Mac
  needs no CocoaPods/Ruby. `ios/` is committed (Xcode project, Info.plist,
  Package.swift, asset catalog); `ios/App/App/public` (the copied web bundle)
  and the generated config files are ignored. Never commit signing: no
  `.p12`, `.mobileprovision`, `.p8`, `ExportOptions.plist` with team ids, or
  `xcuserdata`.
- **The Capacitor CLI needs Node 22** (`nvm use 22`); the app itself still
  builds on Node 20.
- Icon + launch screen: the master is `assets/logo.svg` (1024×1024, full
  bleed, the in-app BookMark logo redrawn: navy book, gold spine, verse
  lines, ribbon on parchment). `npm run ios:icon` renders it to an opaque
  `assets/logo.png` (qlmanage + ffmpeg, no alpha) and regenerates the Xcode
  icon and splash set with `@capacitor/assets`. Background colours are
  parchment `#f6efe0` (light) / navy `#16233b` (dark).
- `capacitor.config.ts` uses `contentInset: 'never'`: the WebView runs edge
  to edge and the page pads itself with `env(safe-area-inset-*)`. The
  default inset left a strip of native background under the page.
- `Info.plist`: iPhone portrait only, iPad all orientations, no
  `NSAppTransportSecurity` exceptions (the app makes no network calls),
  `ITSAppUsesNonExemptEncryption = false` (no export-compliance prompt per
  upload).
- `ios/App/App/PrivacyInfo.xcprivacy`: Apple's privacy manifest. Nothing
  collected, no tracking, and the two required-reason APIs the plugins use:
  UserDefaults (`@capacitor/preferences`, CA92.1) and file timestamps
  (`@capacitor/filesystem`, C617.1). A missing entry is only reported at
  upload, so when adding a plugin read its README for a manifest section.
- Version: `scripts/sync_ios_version.mjs` copies `package.json` `version`
  into `MARKETING_VERSION`; `IOS_BUILD_NUMBER` (CI run number) sets
  `CURRENT_PROJECT_VERSION`. `npm run ios:sync` = build:native + version sync +
  `cap sync ios`; `npm run ios:open` opens Xcode.
- Verify in the iPhone 17 Pro and iPad Pro simulators: a full Journey run,
  Pick a Verse in English and 中文 with Wi-Fi off, certificate save through
  the share sheet, narration, correct-cue audio, Chinese toggle, progress
  surviving relaunch.

### P3 — CI (GitHub Actions; repo is public)

- `ci.yml` on every push/PR: `npm ci`, `tsc -b`, `vitest run`,
  `npm run build`, `npm run build:native`.
- `ios.yml` on tag `v*`: macOS runner, `npm run build:native`, `npx cap sync
  ios`, `xcodebuild archive` + export, upload to TestFlight with an
  **App Store Connect API key** (issuer id, key id, `.p8`) held only in
  GitHub Secrets. Signing certificate + provisioning profile also only in
  Secrets (base64). Nothing signing-related in the tree.
- Only after a manual TestFlight upload has succeeded (decision 5).

### Parked (not planned)

Windows/Electron/Steam, macOS, Android. If ever revived: Electron needs
`electron-serve` (`app://`) because Vite output over `file://` fails module
CORS; `speechSynthesis` on Windows uses SAPI voices and `speech.ts` voice
scoring would need checking. Steam partner enrollment needs the corporate bank
account and EIN tax interview.

---

## 3. Publishing as Lucas Academy (facts + boundaries)

Entity: **Lucas Academy**, California Nonprofit Public Benefit Corporation,
incorporated 2026-09-09, Active / good standing, EIN issued, SI-100 filed
2026-09-28. Corporate bank account open and funded (2026-10-13). Donations are live on the website (PayPal and Zelle on
lucasacademy.org/support, `payments@lucasacademy.org` forwarding, 2026-10-15).
**Not yet:** federal 501(c)(3) (not filed), California FTB exemption, AG
charity registration (CT-1 is la-org U7 now that gifts arrive). Board:
Yanxiang Qin, Xiaoping Wang. President: Yanxiang Qin. Secretary +
Treasurer/CFO: Qiongyan Yue. Source: la-org PRIORITIES.md and
docs/legal/README.md as of 2026-10-16; no D-U-N-S or Apple enrollment is
recorded there yet.

Apple Developer Program, **Organization** enrollment:

- Needs a **D-U-N-S number** (free). Check first with Apple's D-U-N-S lookup
  whether D&B already generated one for the corporation; request one if not.
- Account Holder Apple Account: the existing **admin@lucasacademy.org**
  (owner decision 2026-10-16; no new account). Held by the President.
- A website with real content (lucasacademy.org qualifies).
- Legal-entity verification may ask for the incorporation document and a
  phone verification call.
- **$99/year is paid now**, preferably from the corporate account (now open)
  so no reimbursement is needed. If a director pays personally, treat it as
  an advance under la-org I2/I3 (the other director approves in writing,
  Treasurer/CFO records it). The nonprofit fee waiver needs the IRS
  determination letter and an account with no paid apps or IAP; apply before
  the first renewal after 501(c)(3) arrives.
- A free app needs **no** banking or tax forms in App Store Connect, so iOS
  can proceed before the corporate bank account exists.

Donations: live on the website since 2026-10-15; the app stays free of any
donation UI. Apple only allows in-app charitable donations through Apple Pay
by an approved nonprofit; a free app may otherwise only send people to
Safari. v1 does neither. If a "Support" link is ever added, it must open
lucasacademy.org/support in Safari, never a form inside the app.

**Privacy boundary.** EIN, D-U-N-S, certificates, private keys, API keys,
Apple credentials, and any legal-entity identifier never enter this
repository, its docs, issues, or commits. They live only in GitHub Secrets or
in la-org `private/`.

**Pending: IP ownership and licence.** The app is published by Lucas Academy
while the code stays in the personal GitHub account `yancyqin`. Decide and
document in the 501(c)(3) application (la-org I4) and the IP/open-publication
policy (la-org I9): assignment or licence to the corporation, and the
repository's public licence. Until then the App Store listing states Lucas
Academy as seller and the copyright line as decided there.

---

## 4. Owner checklist — P0 (things only you can do)

Current status (2026-12-11): the owner reports registration complete and
Xcode signed into the Lucas Academy team. Organization membership is verified active through December 11, 2027; the
owner accepted the first-use App Store Connect terms. The explicit Bundle ID
is registered. The first signed archive stopped because no development
devices are registered; the owner will connect an iPhone later.

Free, start now

- [x] **D-U-N-S** — found via Apple's lookup 2026-10-16 (D&B already had one for Lucas Academy; number kept out of Git, store it in la-org `private/`).
- [x] **Signed in to Apple as admin@lucasacademy.org** (2026-10-16, account name Yanxiang Qin) (existing address, no
      new account). Two-factor on your phone. Claude cannot type the
      password, so the D-U-N-S lookup and enrollment start from your sign-in.
      Apple requires the account's first and last name to be the Account
      Holder's **legal name** (Yanxiang Qin), not "Lucas Academy" or "Admin";
      check account.apple.com › Personal Information before enrolling, or
      approval is delayed. The address used in the D-U-N-S and enrollment
      forms must be the corporation's street address (no P.O. box) and must
      match D&B's record.
- [x] **Privacy policy.** Section "Bible Sequence app (iPhone and iPad)"
      added to lucasacademy.org/privacy, EN + ZH, anchor
      `#bible-sequence-app`, last-reviewed date updated
      (yancyqin/Lucas-Academy PR #49, merged 2026-10-17, live). It says the
      app has no account or sign-in, and separately that the website's
      email sign-in is a website feature, so "no accounts" is never claimed
      for lucasacademy.org itself.
- [x] **Support URL.** Use lucasacademy.org/contact (hello@lucasacademy.org).
      Not /support, which is the donation page.

Costs money

- [x] **Organization registration** — owner confirmed complete 2026-12-11.
      Original enrollment was submitted 2026-11-22; verification documents
      were requested 2026-11-23. Membership payment/fee-waiver status and the
      latest agreements have not been independently inspected in this task.
- [ ] In App Store Connect, create or verify **Bible Memory**, iOS,
      primary language English (U.S.), SKU `BIBLE-MEMORY-IOS`, bundle ID
      `org.lucasacademy.biblesequence`. Exact-name availability is verified
      only when the app record saves successfully. The CI API key can wait.

Assets

- [x] **1024×1024 app icon** (2026-10-16): `assets/logo.svg` → `npm run
      ios:icon`. Replace the SVG if you want different artwork.
- [x] **13" iPad screenshots** (2064×2752) and **6.9" iPhone screenshots**
      (1320×2868), five each, retaken 2026-11-23 from the ported build with
      the current home screen: `build/app-store/2026-11-23/ipad-13/` and
      `…/iphone-6.9/` in the owner's main checkout (gitignored, no alpha
      channel; regenerate from the simulator). The 2026-10-16 iPad set in
      `build/app-store/ipad-13/` shows the older home screen.
- [ ] Optional 15–30 s app preview video.

Signing (first TestFlight, after enrollment)

- [ ] Sign Xcode into the org account; automatic signing picks the team and
      registers the bundle id on the first archive.

Not P0, keep on the list

- [ ] IP ownership and licence (§3) in the 501(c)(3) application (I4) and
      the IP/open-publication policy (I9).

Code side, not yours

- [x] P1/P2 ported onto current main (2026-11-23).
- [ ] P3 CI, after the first manual TestFlight upload.

---

## 5. App Store Connect listing

| Field | Value |
| --- | --- |
| Name | Bible Memory \| Lucas Academy (28 characters; verified saved) |
| Subtitle | Daily Verse & Offline Practice (30 characters; limit 30) |
| Seller | Lucas Academy |
| Price | Free, no IAP |
| Primary category | Education (secondary: Reference) |
| Age rating | 13+, calculated from the completed questionnaire against the entire bundled Bible; see current handoff for responses. |
| Privacy nutrition label | **Data Not Collected** |
| Privacy policy URL | https://lucasacademy.org/privacy#bible-sequence-app |
| Support URL | https://lucasacademy.org/contact |
| Copyright | 2026 Lucas Academy, confirmed by owner for this release; broader §3 policy work is separate. |
| Review notes | Copy the current notes from `app-store/listing.json`; optional external links open online, gameplay is offline. |
| Export compliance | uses no encryption beyond OS HTTPS (none at all) → "No" |
| Content rights | public-domain text only |

Use **manual release** for the first version. A TestFlight upload and an
App Review submission are separate steps. Do not assume a review turnaround.
Keep the app in preparation until the exact physical-device build passes review.

---

## 6. Runbook

```bash
nvm use 22                    # Capacitor CLI
npm run ios:sync              # build:native → version sync → cap sync ios
npm run ios:open              # Xcode → Product › Archive → Distribute → TestFlight
```

Simulator without Xcode UI (no signing needed):

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
  -derivedDataPath build/ios CODE_SIGNING_ALLOWED=NO build
```

Bump `version` in `package.json` before each release build; the sync script
pushes it into the Xcode project.


## 7. First-release handoff (2026-12-11)

1. In Xcode, open `ios/App/App.xcodeproj`, select **App → Signing &
   Capabilities**, enable automatic signing, and select **Lucas Academy**.
   Keep team identifiers, certificates, profiles and keys out of Git.
   The Xcode scheme is **App**; the installed display name is **Bible Memory**.
2. Register the explicit bundle ID if needed, then save the App Store Connect
   record using the fields in `app-store/metadata.json`. Check the exact name
   rather than silently choosing a different one if Apple reports a conflict.
   The Account Holder must personally accept any pending legal agreements.
3. Run `npm run ios:sync`, select **Any iOS Device (arm64)** and **Product →
   Archive**, then **Distribute App → App Store Connect → Upload**. Wait for
   processing and verify version/build in TestFlight. No CI setup is needed
   for this first manual upload.
4. Install that exact build on physical iPhone/iPad. Check offline WEB and
   CUV gameplay, Chinese keyboard/dictation, English/Chinese device speech,
   sound effects, certificate share/save, optional links and saved settings
   after force quit. Simulator images and a successful compile do not prove
   physical-device speech or audio quality.
5. Apply and publish the prepared privacy-page rename. Its old
   `#bible-sequence-app` anchor intentionally remains valid. Check the actual
   public page after publication. Upload the current screenshots and localized
   listing; **no app preview video is required for this release**.
6. Complete App Privacy, age rating, content rights, release regions and any
   applicable regional declarations. Enter App Review contact details privately
   in App Store Connect, and confirm the copyright/IP decision from §3.
7. Select the processed build, save **Manually release this version**, review
   every required field, then **Add for Review → Submit for Review** when the
   owner requests submission. After approval, public release remains a
   separate owner decision.

Current Apple references, checked 2026-12-11:

- [New app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)
- [App information and field limits](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/)
- [Screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- [Age rating questionnaire](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/)
- [SDK requirements](https://developer.apple.com/support/upcoming-requirements/)

The installed Xcode 26.6 / iOS SDK 26.5 meets Apple's published Xcode 26 / iOS
26 SDK upload minimum. SDK version and the app's minimum supported OS are
separate: the app currently targets iOS 15 and later.


### Native home revision requested 2026-12-11

The native home opens on **Daily Verse** and has only three tabs: Daily Verse,
Pick a Verse, Challenge. It uses a small title, a language button, Settings,
one primary action, and a compact practice-options button. Book/chapter/verse
controls remain on Pick a Verse; difficulty/game controls, copy link, sound and
information links live in accessible sheets. The web home now shares the app layout; the itch home keeps its existing layout. Native guess results omit the explanatory lesson paragraph.

Daily Verse uses the existing bilingual curated references and bundled WEB/CUV
book files. It picks a complete short verse, never truncates Scripture, keeps the
same reference across languages, advances by the device date and refreshes when
the app returns to the foreground. It makes no Worker/API calls. The native daily
practice respects the chosen difficulty, including untimed Practice.

Verification: 292 tests pass (39 files); native sync, simulator build, unsigned
arm64 Release build, and the web build pass. At 320×568, Daily Verse in English
and Chinese, Pick a Verse and Challenge have equal viewport/content heights,
with the primary action visible. Current simulator screenshots and the exact-file
receipt belong in `build/app-store/2026-12-11/`; earlier screenshots are stale.


Apple portal progress (2026-12-11): the explicit App ID
`org.lucasacademy.biblesequence`, description **Bible Memory**, is registered.
The owner accepted the App Store Connect first-use terms. An attempted app
record creation was rejected because **Bible Memory** is already in use; the
form is preserved while the owner chooses a distinguishable store title. This
is not an App Review rejection. No app record, signed upload, review submission
or public release has succeeded yet. The owner will connect the iPhone later.


### Shared web/app design and result sharing (2026-12-11)

The owner selected **Bible Memory | Lucas Academy** as the App Store title and
saved the app record (Apple app ID 6846208396). The saved title and Bundle ID
were verified in App Store Connect. The short interface and installed display
name remain **Bible Memory**. No signed build has been uploaded or submitted.

Web and iOS now share `src/components/Home.tsx` and `src/home.css`, with larger
home controls and Scripture text matching the game's reading scale. All game
screens and exported certificates use the same warm white, pine and sage palette.
The web home keeps its licensed editions and Korean selection in the Bible-edition
sheet; Daily Scrabble and Word Search remain available in daily practice options.
Only the existing public-domain editions and local daily rotation appear on iOS.

Completion screens now include **Share**: completed levels, challenge certificates,
Guess Letters/Next Word, Daily Scrabble and Word Search. Results include the
reference, score where available, and a public Bible website link. iOS uses the
Capacitor system share sheet. Browsers use Web Share when available, then clipboard
copy, with selectable text if clipboard access is unavailable. Cancellation leaves
the result screen in place and does not copy or send anything automatically.


Latest validation: **303 tests pass (41 files)**, including native/system sharing,
clipboard fallback, cancellation, manual-copy fallback, public result links, the
web translation picker and daily word-game access. The shared palette and large
type pass native/web builds. Completion statistics use two columns and result
actions use two columns so Share does not push Continue below the small screen.
Latest screenshots and validation are in `build/app-store/2026-12-11/type-and-theme/`.


Web publication verified 2026-12-11 at https://bible.lucasacademy.org/.
Cloudflare Worker version: `043eb58d-6b18-40a4-b143-998ff3948da0`.
The live page has the saved title, three-tab large-type home, warm-white/pine
palette and completed-level Share action. At 320×568 both Share and Continue
are visible. Direct command-line asset reads receive HTTP 403, so byte-for-byte
public asset verification is not claimed; browser behavior was verified directly.
All 350 existing narration MP3s match the source files in the web bundle; the
publication uploaded 11 changed frontend assets and reused existing audio.
No narration files, approval records, Worker API code, or R2 objects changed.

### Physical-device preparation (2026-12-18)

A wired physical iPhone 15 running iOS 18.7.8 is paired and recognized by
Xcode. The owner enabled Developer Mode and restarted the phone. Automatic
signing registered the device and created a development profile authorizing it.
The signed Release build (1.0.0, build 1) installed successfully. Signature,
profile/device authorization and all 182 bundled web files were verified.

The initial launch was denied because the phone was locked. The owner later
confirmed that the app runs normally and that speech and Share work on this
build. The owner also reported a Daily Verse language-switch issue, addressed
in build 2 below. Keyboard and the exact TestFlight build remain to be checked.

A signed archive is ready at
`build/app-store/2026-12-18-171952/BibleMemory-signed.xcarchive`.
Its signature and bundled web files pass verification. The installation receipt
is `device-install-validation.json` in that folder. The archive currently uses
development signing and must be re-signed for distribution during App Store
Connect export. Build 1 was not uploaded to TestFlight or submitted for review.

### Daily Verse language-switch fix and TestFlight upload (2026-12-18)

The Daily Verse fetch effect stored a loading flag whose reset could be skipped
when a language switch or a completed response cancelled the old effect.
The verse could be visible while Practice verse stayed disabled. Loading now
derives from the selected edition/date and its loaded verse, so an obsolete
request cannot leave the button stuck. Two integration regressions failed on
the previous code and pass after the fix: six English/Chinese round trips and
returning to a ready English verse during an interrupted Chinese load, including
a late cancelled response. Both tests actually enter practice.

All **305 tests pass in 42 files**. Native sync, web build, signed archive and
App Store distribution export pass for **1.0.0 (2)**. Distribution signature,
non-debugging entitlements, iPhone/iPad support, privacy manifest, version/build
and all 182 bundled web files were verified before upload. The connected iPhone
was updated to development-signed build 2 without uninstalling the app.

Apple accepted the TestFlight upload at **2026-12-18 19:17:37 PST** and returned
**Upload succeeded; uploaded package is processing**. App Store Connect was
then verified to show **1.0.0 (2), Binary State Validated**, the matching Bundle
ID, iPhone/iPad support, included symbols and no non-exempt encryption. The build
has zero testing groups and zero individual testers; no invitations were sent.
No App Review submission or public release was performed.
The owner confirmed speech/Share on build 1; that is not
recorded as approval of the later build 2 fix or the exact TestFlight build.

The fix is also live at https://bible.lucasacademy.org/ under Worker version
`241009ac-ad46-4c54-b654-d7b07eb44135`. The browser loaded Chinese and English
Daily Verse, kept Practice verse enabled after switching, and entered practice.

Archive, exported IPA, upload log, test report and exact-file receipt are in
`build/app-store/2026-12-18-build2/`; see `release-status.json`. Apple also sent
an informational warning that SDK 27 becomes required in April 2027; the current
SDK 26.5 upload was accepted.

### Owner TestFlight tester setup (2026-12-18)

The owner explicitly requested adding their personal email for testing. The
only eligible internal tester is the existing organization Account Holder.
The requested email was added successfully to the external **Owner Testing**
group; App Store Connect initially showed one tester and **No Builds Available**. The
prerequisite **Lucas Academy Internal** group exists with no testers/builds and
automatic distribution disabled. No App Store Connect user role was added.

The first external Beta review required a contact phone number, which was not
in the prepared metadata or known project contact details. The owner entered
it directly in App Store Connect and explicitly requested submission. The
wizard accepted the contact information; the number was not copied locally.
The English What to Test notes cover offline play, repeated language changes,
speech, sound effects, sharing, certificate saving and retained settings.

**TestFlight Beta review has been submitted for 1.0.0 (2)**. App Store Connect
now shows **Waiting for Review**, and **Owner Testing** has **1 tester and
1 build**. Automatically notify testers was enabled on submission. No public
invitation link was created. Invite delivery and availability through
TestFlight are not yet confirmed; no production App Review submission or public
release was performed. Private tester details and recoverable form text are recorded in
`build/app-store/2026-12-18-build2/external-testing.json`.

### Compact guessing and result screens (2026-12-19)

The owner confirmed that TestFlight build 2 is available and has been tested.
App Store Connect also shows build 2 as **Testing** in **Owner Testing**.

Build **1.0.0 (3)** simplifies Guess Letters and Next Word: a flat reading area,
compact progress, a quiet 44×44 sound control, large Scripture and choices, and
no repeated prompts or explanatory paragraphs. A long passage scrolls within
the reading area, keeping choices visible. The completed game summarizes
accuracy and guesses; Read verse reveals the intact passage on demand.
Level results remove duplicate stat cards. Certificate results show a compact
summary with Share, Save, Play again and Home. Save still exports the full
certificate, now with the current Bible Memory name and filename.

All **305 tests pass in 42 files**. TypeScript, native sync, web build, signed
archive and App Store distribution export pass. All 180 native web files match
the exported IPA. Before/after screenshots at matching viewport/state, long
English/Chinese passage checks, small-screen geometry and native simulator
safe-area captures are in `build/app-store/2026-12-19-ui/`; see `ui-review.md`.
These checks do not replace owner testing of the exact TestFlight build or a
complete accessibility audit.

The shared web changes are live at https://bible.lucasacademy.org/ under Worker
version `b32ecdc6-875e-48e5-88a2-35cb8c76fcce`. Actual online play verified all
guessing result actions at 320×568 without page scrolling and a 44×44 sound
target. All 369 existing audio MP3s, including 350 narration clips, match the web
bundle; no audio was regenerated. Direct public asset reads still receive 403,
so byte-for-byte verification of the public CDN is not claimed.

Apple accepted build 3 at **2026-12-19 19:58:46 PST**. Processing completed and
the new build was assigned to **Owner Testing** (one tester). The Beta submission
action completed with automatic tester notification enabled; App Store Connect
now shows **Testing**. Owner installation/review of build 3 is not yet confirmed.
The distribution receipt, upload log, screenshots and source snapshot are
retained in that release folder. Formal App Review and public iOS release
have not been performed. The store listing still needs its metadata,
current screenshots, privacy/age answers, territories, copyright and review
contact finalized; the release option is not yet switched to manual in the UI.

### One shared completion screen; offline first release retained (2026-12-19)

The owner removed the separate guessing completion page. Guess Letters and
Next Word now transition directly from the final answer to the same
`LevelComplete` screen used by verse practice and Challenge. Mistakes and stars
use the existing scoring rules; Share retains the guessing-mode verse link,
Listen reads the full original passage, and Pick another verse returns to the
picker. Guessing never unlocks or advances Challenge levels. The former
accuracy/guesses panel, Read verse disclosure and duplicate replay actions are
removed.

The owner considered online Daily Verse/NIV, then explicitly chose the offline
first release. iOS keeps bundled WEB/CUV and the device-date Daily Verse rotation;
no online edition or automatic YouVersion fetch was added. The existing web
edition continues to offer its online translations and daily source.
YouVersion's current caching guidance says not to bulk download or permanently
store licensed Bible text; an API integration alone does not establish offline
redistribution rights. NIV offline rights remain unverified and NIV is not
bundled. No new terms were accepted and no NIV download was made.

Build **1.0.0 (4)** passes **307 tests in 43 files**, TypeScript, native sync,
simulator compilation, signed archive and distribution export. Two App-level
regressions cover English letters and Chinese Next Word, score, full-passage
speech, sharing, return to the picker and unchanged Challenge progress. Real
browser play at 320×568 shows one shared success page with all actions visible
and no page overflow. The web change is live under Worker version
`db430759-8c55-4316-847b-85ed6c80b737`. Evidence and the upload status belong in
`build/app-store/2026-12-19-build4/`. Formal App Review remains unsubmitted.

Reference: https://developers.youversion.com/guides/caching

Apple accepted build 4 at **2026-12-19 20:32:20 PST**. Processing completed,
the Beta submission action succeeded, and App Store Connect shows **Testing**
for **Owner Testing** (one tester), with automatic tester notification enabled.
The owner has not yet confirmed installing/reviewing this exact build. No
production App Review submission or public iOS release was performed.

### Remove the completed-board flash (2026-12-19, build 5)

The previous result-page merge left a second path: Rebuild still rendered its
finished board for 650 ms before success. Guessing also advanced its local
state to a finished board before notifying the parent. The final correct
selection now hands the result directly to the parent in both components,
without committing a completed board. Scoring, victory audio in the tap gesture,
intermediate verse sections and failure feedback retain their existing behavior.
A resolved guard prevents duplicate completion callbacks.

Two new App regressions inspect React's committed DOM for Practice and Challenge
and require success synchronously after the final click, without a wait or timer
advance. Both fail with the old 650 ms implementation and pass after the fix.
Guessing tests also verify that a completed board is never rendered even when
the parent's callback is deferred. All **309 tests pass in 44 files**. Native
sync, simulator compilation, signed archive and App Store distribution export
pass for **1.0.0 (5)**; all 180 bundled frontend files match the exported IPA.

The web fix is live under Worker version
`8529755b-fa23-48f6-81fd-c86b9559e350`. Online Rebuild and offline-preview Chinese
Next Word were checked through actual UI actions. The browser capture API waits
for stabilization, so its settled screenshots do not prove the old transient
frame; `capture-limit.txt` records that limit. Regression logs and release state
are in `build/app-store/2026-12-19-build5/`. Apple accepted the upload at
**2026-12-19 20:56:26 PST**. Formal App Review remains unsubmitted.

Build 5 is now processed and **Testing** in **Owner Testing** (one tester),
with automatic tester notification enabled. The same build was also run through
Level 0 on an iPhone 17 Pro Max simulator; success and its actions are visible.
The owner subsequently confirmed this exact build passed testing and authorized
formal App Review. Submission was then paused for a different computer; see the
[current handoff](app-store/HANDOFF.md) for completed settings and remaining
Apple validation errors. No further binary upload is needed for those listing edits.
