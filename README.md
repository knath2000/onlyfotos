# OnlyFotos

An iPhone-only, read-only browser for the Hidden album in Apple Photos and iCloud Photos.

## Requirements

- The iPhone must grant OnlyFotos **Full Photos Access**.
- In **Settings → Apps → Photos**, turn off **Use Face ID** for Hidden. Apple otherwise returns an empty Hidden smart album to third-party apps.
- A free Apple Personal Team build expires after seven days and must then be rebuilt and reinstalled.

OnlyFotos never asks for an Apple ID or password. PhotoKit handles access to local and iCloud-backed assets.

## Build environment

- macOS 27 on Apple Silicon
- Xcode 27.2 at `/Applications/Xcode.app` (the active developer directory — run `sudo xcode-select -s /Applications/Xcode.app` once)
- CocoaPods 1.17 (`brew install cocoapods`)
- Node 26
- Expo SDK 54, React Native 0.81.5
- Bundle identifier `com.kalyannath.onlyfotos`
- Free Apple Personal Team `ZF7B8XHJ8P` (`Kalyan Nath (Personal Team)`). The Apple ID is signed into Xcode under **Settings → Accounts**; Xcode creates and renews the provisioning profile automatically.
- iPhone hardware UDID `00008101-001A0CA01ED0001E`

## Two build modes

The project produces two different apps from the same source.

### Standalone (Release) — everyday use

The **Release** configuration embeds the JavaScript bundle and excludes the Expo development client. The app opens straight to the Hidden album with **no Mac, Metro, or network required**.

Open `ios/OnlyFotos.xcworkspace` in Xcode and press **Run (⌘R)**. The scheme's Run action is set to the `Release` configuration (kept in place by `plugins/withIosSceneLifecycle.js`), so ⌘R builds, signs, installs, and launches the standalone app.

From the command line:

```bash
npm install
npx expo prebuild --platform ios

xcodebuild -workspace ios/OnlyFotos.xcworkspace -scheme OnlyFotos \
  -configuration Release \
  -destination 'platform=iOS,id=00008101-001A0CA01ED0001E' \
  -derivedDataPath ~/Library/Developer/Xcode/DerivedData/OnlyFotos-dtprsclmrkdyisfukumnsepwfuln \
  -allowProvisioningUpdates build

xcrun devicectl device install app --device 00008101-001A0CA01ED0001E \
  ~/Library/Developer/Xcode/DerivedData/OnlyFotos-dtprsclmrkdyisfukumnsepwfuln/Build/Products/Release-iphoneos/OnlyFotos.app
```

### Development client (Debug) — JavaScript iteration

The **Debug** configuration includes `expo-dev-client`. It shows the Expo launcher and loads JavaScript from Metro, so it needs the Mac running `npm run start:metro`. Use it while editing JavaScript.

```bash
npm run start:metro   # prints http://<mac-lan-ip>:8081
```

Enter the printed URL in OnlyFotos' manual development-server field. Build the Debug configuration (switch the scheme's Run action back to `Debug`, or run `xcodebuild … -configuration Debug`).

JS-only changes hot-reload through Metro in Debug. Native dependency, app-configuration, or Expo SDK changes require a new native build in either mode.

## Renewing the seven-day profile

The free Personal Team profile expires every seven days; after that the app refuses to launch until it is rebuilt. To renew:

1. Plug in the iPhone and unlock it.
2. Open `ios/OnlyFotos.xcworkspace` and press **⌘R**.

Xcode re-signs with a fresh profile, reinstalls, and launches. If Xcode reports missing credentials, re-add the Apple ID under **Settings → Accounts**. The simulator cannot contain a personal iCloud Photos library, so final Hidden-album verification happens on the physical iPhone.

## Xcode 27 / iOS 27 compatibility

Xcode 27's iOS 27 SDK requires the UIKit **scene-based life cycle**. An app built with the older, application-based life cycle is terminated at launch with:

```text
Application failed to launch: UIScene life cycle is required for apps built with this SDK.
```

Expo only supports the scene life cycle from SDK 57, and this project is on SDK 54, so `plugins/withIosSceneLifecycle.js` applies the migration during `npx expo prebuild`:

- adds `UIApplicationSceneManifest` to `ios/OnlyFotos/Info.plist`;
- adds a `SceneDelegate` to `AppDelegate.swift` that attaches the AppDelegate window to the scene (the AppDelegate still creates the window and starts React Native in `didFinishLaunchingWithOptions`, which `expo-dev-launcher` on SDK 54 requires);
- normalizes every CocoaPods target to `IPHONEOS_DEPLOYMENT_TARGET` 17.0 (Xcode 27 rejects the older minimums several podspecs still declare, e.g. `SDWebImage` at 9.0);
- sets the Xcode scheme's Run action to the Release configuration.

`metro.config.js` was also corrected: it contained an invalid regular expression and imported `exclusionList` from `metro-config`, which no longer exports it. That combination prevented Metro from starting at all.

## Behavior

- `HiddenPhotoLibraryModule.swift` fetches only `PHAssetCollectionSubtype.smartAlbumAllHidden`.
- Fetch requests explicitly enable `includeHiddenAssets`.
- The module exposes read operations only; it cannot delete, move, edit, or unhide assets.
- Images and videos use PhotoKit `ph://` URLs.
- Expo Image and Expo Video allow network access so iCloud-only originals download on demand.
- The existing grid, paging, zoom, autoplay, Play All, and Shuffle All interactions are preserved.
- The navigation is a narrow vertical floating bubble docked to the left edge of the screen (Library and Settings tabs, icons only). Native UI dependency changes require rebuilding the app.

The former LAN server remains in `server/` as historical fallback code but is not imported or used by the native application.

See [docs/PROJECT_STATE.md](docs/PROJECT_STATE.md) for implementation and validation details.
