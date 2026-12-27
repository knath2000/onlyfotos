// OnlyFotos: adopt the UIKit scene-based life cycle.
//
// Building with Xcode 27 / the iOS 27 SDK makes the scene life cycle mandatory,
// so an app that still starts React Native from
// `application(_:didFinishLaunchingWithOptions:)` without a scene manifest is
// terminated at launch:
//
//   Application failed to launch: UIScene life cycle is required for apps built
//   with this SDK.
//
// Expo only ships scene-life-cycle support from SDK 57 onward
// (`expo-build-properties` `ios.enableSceneSupport`), and this project is on
// SDK 54, so this plugin applies the migration described in Apple TN3187 and in
// expo/expo#46664 to the generated iOS project. It keeps the SDK 54 native and
// JavaScript code otherwise unchanged.
//
// Design note: on SDK 54, `expo-dev-launcher` expects the AppDelegate to create
// `window` and call `factory.startReactNative(...)` *before* `super.application(...)`
// runs (see `ExpoDevLauncherAppDelegateSubscriber`). So the AppDelegate startup
// block is intentionally left alone and this plugin only:
//   1. declares a `UIApplicationSceneManifest`, and
//   2. adds a `SceneDelegate` that attaches the AppDelegate's window to the scene.
//
// The plugin is idempotent and fails loudly during prebuild if the generated
// template no longer matches, so it is obvious when it needs updating.

const fs = require('fs');
const path = require('path');

const {
  withAppDelegate,
  withInfoPlist,
  withPodfile,
  withFinalizedMod,
} = require('@expo/config-plugins');

const SCENE_DELEGATE_MARKER = 'class SceneDelegate: UIResponder, UIWindowSceneDelegate';

// Inserted immediately before `class ReactNativeDelegate`.
const SCENE_DELEGATE_CLASS = `// OnlyFotos: attaches the AppDelegate window to the scene under the UIScene
// life cycle (required by the iOS 27 SDK). The AppDelegate still creates the
// window and starts React Native in didFinishLaunchingWithOptions, as
// expo-dev-launcher on SDK 54 requires.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate else {
      return
    }

    let sceneWindow = appDelegate.window ?? UIWindow(frame: windowScene.coordinateSpace.bounds)
    sceneWindow.windowScene = windowScene
    sceneWindow.frame = windowScene.coordinateSpace.bounds
    appDelegate.window = sceneWindow
    self.window = sceneWindow

    // AppDelegate normally starts React Native; start it here only as a fallback.
    if sceneWindow.rootViewController == nil {
      appDelegate.reactNativeFactory?.startReactNative(
        withModuleName: "main",
        in: sceneWindow,
        launchOptions: nil)
    }

    sceneWindow.makeKeyAndVisible()

    if !connectionOptions.urlContexts.isEmpty {
      self.scene(scene, openURLContexts: connectionOptions.urlContexts)
    }
  }

  // Keep deep/universal links flowing through the AppDelegate's linking path.
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    guard let urlContext = URLContexts.first,
      let appDelegate = UIApplication.shared.delegate as? AppDelegate else {
      return
    }

    var options: [UIApplication.OpenURLOptionsKey: Any] = [
      .openInPlace: urlContext.options.openInPlace,
    ]

    if let sourceApplication = urlContext.options.sourceApplication {
      options[.sourceApplication] = sourceApplication
    }
    if let annotation = urlContext.options.annotation {
      options[.annotation] = annotation
    }

    _ = appDelegate.application(UIApplication.shared, open: urlContext.url, options: options)
  }
}

`;

const PODFILE_ANCHOR =
  '      :ccache_enabled => ccache_enabled?(podfile_properties),\n    )\n  end';

const PODFILE_REPLACEMENT = `      :ccache_enabled => ccache_enabled?(podfile_properties),
    )

    # OnlyFotos: Xcode 27 rejects pods whose IPHONEOS_DEPLOYMENT_TARGET is below
    # its supported minimum (15.0). Several upstream podspecs still declare
    # older values (e.g. SDWebImage at 9.0), so normalize every pod to the app's
    # deployment target.
    deployment_target = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |config|
        config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = deployment_target
      end
    end
  end`;

function patchAppDelegate(contents) {
  if (contents.includes(SCENE_DELEGATE_MARKER)) {
    return contents;
  }

  const reactNativeDelegateMarker = '\nclass ReactNativeDelegate: ExpoReactNativeFactoryDelegate';
  if (!contents.includes(reactNativeDelegateMarker)) {
    throw new Error(
      '[withIosSceneLifecycle] Could not find ReactNativeDelegate to insert the SceneDelegate.'
    );
  }

  return contents.replace(
    reactNativeDelegateMarker,
    `\n${SCENE_DELEGATE_CLASS}${reactNativeDelegateMarker}`
  );
}

function patchPodfile(contents) {
  if (contents.includes('OnlyFotos: Xcode 27 rejects pods')) {
    return contents;
  }
  if (!contents.includes(PODFILE_ANCHOR)) {
    throw new Error(
      '[withIosSceneLifecycle] Could not find the Podfile post_install block to patch.'
    );
  }
  return contents.replace(PODFILE_ANCHOR, PODFILE_REPLACEMENT);
}

// OnlyFotos: make Xcode's Run action (⌘R) build the Release configuration so it
// produces the standalone app instead of the Debug dev client (which needs
// Metro). `expo prebuild` regenerates the scheme as Debug, so a `finalized` mod
// (which runs after every other mod) flips it back afterwards.
function setLaunchConfigurationToRelease(xml) {
  // Match inside the LaunchAction tag only: Test and Analyze must stay Debug.
  const pattern = /(<LaunchAction\b[^>]*?\bbuildConfiguration = ")[^"]*(")/;
  if (!pattern.test(xml)) {
    throw new Error('[withIosSceneLifecycle] Could not find the LaunchAction build configuration.');
  }
  return xml.replace(pattern, '$1Release$2');
}

async function setSchemeLaunchConfigurationToRelease(config) {
  const projectRoot = config.modRequest.platformProjectRoot;
  const entries = await fs.promises.readdir(projectRoot, { withFileTypes: true });
  const xcodeproj = entries.find((entry) => entry.isDirectory() && entry.name.endsWith('.xcodeproj'));
  if (!xcodeproj) {
    throw new Error('[withIosSceneLifecycle] Could not find the generated Xcode project.');
  }

  const schemesDir = path.join(projectRoot, xcodeproj.name, 'xcshareddata', 'xcschemes');
  const schemes = (await fs.promises.readdir(schemesDir)).filter((file) => file.endsWith('.xcscheme'));
  if (!schemes.length) {
    throw new Error('[withIosSceneLifecycle] Could not find a shared Xcode scheme.');
  }

  await Promise.all(
    schemes.map(async (file) => {
      const filePath = path.join(schemesDir, file);
      const xml = await fs.promises.readFile(filePath, 'utf8');
      const next = setLaunchConfigurationToRelease(xml);
      if (next !== xml) {
        await fs.promises.writeFile(filePath, next);
      }
    })
  );

  return config;
}

module.exports = function withIosSceneLifecycle(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return cfg;
  });

  config = withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('[withIosSceneLifecycle] Only a Swift AppDelegate is supported.');
    }
    cfg.modResults.contents = patchAppDelegate(cfg.modResults.contents);
    return cfg;
  });

  config = withPodfile(config, (cfg) => {
    cfg.modResults.contents = patchPodfile(cfg.modResults.contents);
    return cfg;
  });

  config = withFinalizedMod(config, ['ios', setSchemeLaunchConfigurationToRelease]);

  return config;
};

module.exports.setLaunchConfigurationToRelease = setLaunchConfigurationToRelease;
