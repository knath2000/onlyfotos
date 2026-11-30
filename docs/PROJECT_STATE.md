# OnlyFotos project state

Last updated: 2026-11-29

## Current handoff status

- A standalone **Release** build is signed, installed, and running on the connected iPhone. It embeds the JavaScript bundle, excludes the Expo development client, and opens straight to the Hidden album with no Metro server.
- A **Debug** development-client build is also supported for JavaScript iteration (see "Build modes").
- The app builds and launches under **Xcode 27.2 / the iOS 27 SDK**, which requires the UIKit scene-based life cycle.
- Signing uses the free Apple Personal Team `ZF7B8XHJ8P`; Xcode creates and renews the seven-day provisioning profile automatically.
- TypeScript, Expo lint, and Expo dependency checks pass.

## Current architecture

OnlyFotos is a custom native Expo app for one personal iPhone:

```text
Hidden smart album
  -> Apple PhotoKit on the iPhone
  -> HiddenPhotoLibrary Expo module
  -> React Native gallery and viewer
  -> iCloud originals downloaded by PhotoKit on demand
```

The previous Expo Go and Mac LAN-server architecture was replaced because Expo Go's SDK 54 media-library implementation forces `includeHiddenAssets = false`. A local native module is required to fetch the Hidden smart album automatically.

## Native module

Entry point: `modules/hidden-photo-library/ios/HiddenPhotoLibraryModule.swift`

- Requests PhotoKit `.readWrite` authorization.
- Requires full authorization; limited access is rejected.
- Fetches `.smartAlbumAllHidden` directly rather than relying on a localized album title.
- Uses `PHFetchOptions.includeHiddenAssets = true`.
- Restricts results to user-library images and videos.
- Returns newest-first identifiers, `ph://` URIs, filenames, timestamps, dimensions, and video durations.
- Defines no PhotoKit mutation operations.

`expo-image` requests iCloud images with network access enabled. `expo-video` resolves PhotoKit video assets asynchronously with network access enabled.

## Application behavior

- Full Photos permission onboarding and Settings recovery
- Automatic refresh when the app returns to the foreground
- Newest-first adaptive FlashList grid
- Video duration badges
- Horizontal viewer paging
- Double-tap, pinch-to-zoom, and zoomed panning
- Muted video autoplay with off-screen pause
- Play All and Shuffle All video playlists
- Read-only iCloud Photos status and item count

The app does not need the Mac server, external media drive, LAN address, SQLite catalog, or Expo Go.

## Build modes

Both modes are produced from the same source via `npx expo prebuild --platform ios`.

- **Release (standalone, everyday use).** Embeds `main.jsbundle`, excludes `expo-dev-launcher` (its module config is `"debugOnly": true`). No launcher, no Metro, no network needed; opens straight to the Hidden album. This is the app installed on the phone.
- **Debug (development client).** Includes `expo-dev-client`; shows the Expo launcher and loads JavaScript from Metro (`npm run start:metro`). Use for JS iteration and hot reload.

The Xcode scheme's **Run** action is set to **Release** so that pressing ⌘R produces the standalone app. `plugins/withIosSceneLifecycle.js` re-applies this after every `npx expo prebuild`, because prebuild regenerates the scheme as Debug.

## Build environment

- macOS 27 on Apple Silicon
- Xcode 27.2 at `/Applications/Xcode.app` (active developer directory)
- CocoaPods 1.17 (`brew install cocoapods`)
- Node 26.13 (`/opt/homebrew/bin/node`); `ios/.xcode.env.local` pins an absolute `NODE_BINARY` so Xcode GUI builds can run the bundling phase
- Expo SDK 54, React Native 0.81.5, React 19.1
- Bundle identifier `com.kalyannath.onlyfotos`
- Apple Personal Team `ZF7B8XHJ8P`, iOS deployment target 17.0
- iPhone hardware UDID `00008101-001A0CA01ED0001E`
- Xcode derived data `~/Library/Developer/Xcode/DerivedData/OnlyFotos-dtprsclmrkdyisfukumnsepwfuln`

The free provisioning profile expires after seven days. Rebuild and reinstall from the Mac after expiration.

## Xcode 27 / iOS 27 scene lifecycle

Xcode 27's iOS 27 SDK enforces the UIKit scene-based life cycle. Apps built against an older life cycle are terminated at launch:

```text
failure in void _UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption(void)_block_invoke (UIApplication_RuntimeIssues.m:106)
Application failed to launch: UIScene life cycle is required for apps built with this SDK.
```

Expo ships scene-life-cycle support from SDK 57 (`expo-build-properties` `ios.enableSceneSupport`); this project is on SDK 54, so that opt-in is unavailable. `plugins/withIosSceneLifecycle.js` performs the migration instead, applied during `expo prebuild`:

1. `withInfoPlist` — adds `UIApplicationSceneManifest` with `UISceneDelegateClassName = $(PRODUCT_MODULE_NAME).SceneDelegate`.
2. `withAppDelegate` — appends a `SceneDelegate` that attaches the AppDelegate's window to the connecting scene and forwards URL opens through the AppDelegate linking path. The AppDelegate's `window = UIWindow(...)` + `factory.startReactNative(...)` block is intentionally **left in `didFinishLaunchingWithOptions`**, because `expo-dev-launcher` on SDK 54 (`ExpoDevLauncherAppDelegateSubscriber`) reads `UIApplication.shared.delegate?.window` there and fatally errors if it is missing.
3. `withPodfile` — normalizes every CocoaPods target's `IPHONEOS_DEPLOYMENT_TARGET` to the app's deployment target (17.0). Xcode 27 rejects pods below its supported minimum (15.0); `SDWebImage` still declares 9.0.
4. `withFinalizedMod` — sets the scheme's `LaunchAction` build configuration to `Release`.

The plugin is idempotent and throws during prebuild if the generated template no longer matches.

`metro.config.js` was also fixed: it contained an invalid regular expression (`/\\.server-cache\\/.*/`) and imported `exclusionList` from `metro-config`, which no longer exports it. Metro could not start at all before both were corrected.

## Renewal workflow (every seven days)

1. Plug in the iPhone and unlock it.
2. Open `ios/OnlyFotos.xcworkspace` and press **⌘R** (scheme Run = Release).

Xcode re-signs with a fresh profile, reinstalls, and launches the standalone app. Keep the Apple ID signed into Xcode under **Settings → Accounts**; if signing reports missing credentials, re-add it there and reconnect/unlock the iPhone.

## Commands

```bash
npm install
npm run typecheck
npm run lint
npx expo install --check

# Regenerate the native project (re-applies the scene-lifecycle plugin)
npx expo prebuild --platform ios

# Standalone Release build + install
xcodebuild -workspace ios/OnlyFotos.xcworkspace -scheme OnlyFotos \
  -configuration Release \
  -destination 'platform=iOS,id=00008101-001A0CA01ED0001E' \
  -derivedDataPath ~/Library/Developer/Xcode/DerivedData/OnlyFotos-dtprsclmrkdyisfukumnsepwfuln \
  -allowProvisioningUpdates build
xcrun devicectl device install app --device 00008101-001A0CA01ED0001E \
  ~/Library/Developer/Xcode/DerivedData/OnlyFotos-dtprsclmrkdyisfukumnsepwfuln/Build/Products/Release-iphoneos/OnlyFotos.app

# Development client (Debug) + Metro
npm run start:metro
```

## Troubleshooting

- **`xcodebuild: requires Xcode, but active developer directory is … CommandLineTools`** — run `sudo xcode-select -s /Applications/Xcode.app`.
- **`You have not agreed to the Xcode license agreements`** — run `sudo xcodebuild -license accept`.
- **`Can't determine id of Simulator app`** from `npx expo run:ios` — `Simulator.app` is not installed in this Xcode. Build with `xcodebuild` directly (as above); `expo run:ios` is not required. To restore it, install a simulator runtime with `xcodebuild -downloadPlatform iOS`.
- **`No Account for Team "…"` / `No profiles for 'com.kalyannath.onlyfotos'`** — the Apple ID is not signed into Xcode, or the team ID in `app.json` is wrong. Current team is `ZF7B8XHJ8P`; add the account under **Settings → Accounts**.
- **App crashes at launch with `Cannot find the keyWindow`** — `expo-dev-launcher` could not find the window in `didFinishLaunchingWithOptions`; ensure the AppDelegate startup block has not been removed (see the scene-lifecycle section).
- **Detailed device build output** — `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun xctrace list devices`.

## Known boundaries

- Apple returns an empty Hidden album while **Use Face ID for Hidden** is enabled.
- Full Photos access is required; limited selection is intentionally rejected.
- iCloud-only originals need internet access and may take time to download.
- A free Personal Team build must be reinstalled every seven days.
- Native dependency, app configuration, or Expo SDK changes require a new native build.
- The Release build does not hot-reload; rebuild and reinstall after JavaScript changes. Use the Debug development client for iteration.
- The simulator cannot contain the personal iCloud Photos library, so final Hidden-album verification must occur on the physical iPhone.

## Navigation UI

The tab bar is a narrow vertical floating bubble docked to the left edge of the screen, modeled on the stock iOS Photos sidebar-style navigation: 54 pt wide, large corner radius, warm tinted glass (`rgba(125,105,96,0.32)`), `expo-blur` BlurView (intensity 42, dark tint), subtle white border and drop shadow, icons-only Library/Settings tabs stacked vertically with the active tab tinted `#2878ff`. The implementation lives in `app/(tabs)/_layout.tsx` as a custom tab bar passed via `<Tabs tabBar={(props) => <VerticalTabBubble {...props} />} />` using `BottomTabBarProps` from `@react-navigation/bottom-tabs`, with manual `tabPress` event emission. Tab icons use `expo-symbols` SymbolView; symbol names must be typed as `SFSymbol` (e.g. a `Record<string, SFSymbol>` map) or TypeScript rejects plain strings.

A horizontal centered variant matching stock Photos' bottom bar was also built and reverted by user preference — the vertical left-edge bubble is the accepted design.

Because `expo-blur` is native, rebuild the app after changing or installing native dependencies; JavaScript-only changes can continue using Metro in the Debug development client.

## Device build workflow

- `npx expo run:ios --device` requires an explicit device ID in non-interactive mode, and on this machine it fails early because `Simulator.app` is missing. Prefer `xcodebuild` + `devicectl` as documented above.
- The reliable device UDID is the hardware UDID from `xcrun xctrace list devices`: `00008101-001A0CA01ED0001E`.
- Install without launching: `xcrun devicectl device install app --device <UDID> <path-to-.app>`.
- Launch with console logs: `xcrun devicectl device process launch --device <UDID> --console --terminate-existing com.kalyannath.onlyfotos`. Deep-link a development-client URL with `--payload-url "onlyfotos://expo-development-client/?url=<encoded url>"`.
- If a native component renders as "unimplemented component viewmanager…" at runtime (e.g. `viewmanageradapterexpoblurview`), the pod was never installed into the binary: run `cd ios && pod install`, then rebuild and reinstall.
