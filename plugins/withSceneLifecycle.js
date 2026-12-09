// Adopts the UIScene life cycle on iOS. Apps built with the iOS 27 SDK crash at launch
// (_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption) without it, and the
// Expo 57 template still creates its window in the app delegate.
//
// Expo ships the scene delegate (ExpoAppSceneDelegate). This plugin registers it in
// Info.plist and changes AppDelegate so the scene delegate creates the window and starts
// React Native with the factory the app delegate made.
const { withAppDelegate, withInfoPlist } = require("expo/config-plugins");

const SCENE_DELEGATE = "EXExpoAppSceneDelegate"; // @objc name of ExpoAppSceneDelegate
const PROVIDER = "ExpoReactNativeFactoryProvider";

// The window setup the template puts in didFinishLaunchingWithOptions.
const WINDOW_BLOCK =
  /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\([\s\S]*?\)\n#endif\n/;

function withSceneManifest(config) {
  return withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: "Default Configuration",
            UISceneDelegateClassName: SCENE_DELEGATE,
          },
        ],
      },
    };
    return cfg;
  });
}

function withSceneAppDelegate(config) {
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== "swift") {
      throw new Error("withSceneLifecycle: expected a Swift AppDelegate.");
    }
    let src = cfg.modResults.contents;
    if (src.includes(PROVIDER)) return cfg; // already applied

    const classDecl = "class AppDelegate: ExpoAppDelegate {";
    if (!src.includes(classDecl) || !WINDOW_BLOCK.test(src)) {
      throw new Error(
        "withSceneLifecycle: AppDelegate.swift does not match the Expo template. Update the plugin.",
      );
    }
    src = src.replace(classDecl, `class AppDelegate: ExpoAppDelegate, ${PROVIDER} {`);
    // The scene delegate creates the window and starts React Native instead.
    src = src.replace(WINDOW_BLOCK, "");
    cfg.modResults.contents = src;
    return cfg;
  });
}

module.exports = (config) => withSceneAppDelegate(withSceneManifest(config));
