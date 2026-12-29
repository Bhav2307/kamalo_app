import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import UIKit

class SceneDelegate: RCTDefaultReactNativeFactoryDelegate, UIWindowSceneDelegate {
  var window: UIWindow?
  var reactNativeFactory: RCTReactNativeFactory?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    dependencyProvider = RCTAppDependencyProvider()
    reactNativeFactory = RCTReactNativeFactory(delegate: self)
    window = UIWindow(windowScene: windowScene)
    
    #if DEBUG
    let devMenuConfiguration = RCTDevMenuConfiguration(
      devMenuEnabled: true,
      shakeGestureEnabled: true,
      keyboardShortcutsEnabled: true
    )
    reactNativeFactory?.devMenuConfiguration = devMenuConfiguration
    #endif
    
    reactNativeFactory?.startReactNative(
      withModuleName: "KamaloRN",
      in: window,
      connectionOptions: connectionOptions
    )

    #if !DEBUG
    window?.makeSecure()
    #endif
  }

  // MARK: - Privacy cover (app switcher / screen recording / mirroring)

  private var privacyCover: UIView?

  private func showCover() {
    guard let window = window, privacyCover == nil else { return }
    let cover = UIVisualEffectView(effect: UIBlurEffect(style: .systemThickMaterial))
    cover.frame = window.bounds
    cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    window.addSubview(cover)
    privacyCover = cover
  }

  private func hideCover() {
    privacyCover?.removeFromSuperview()
    privacyCover = nil
  }

  func sceneWillResignActive(_ scene: UIScene) {
    #if !DEBUG
    showCover()
    #endif
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    hideCover()
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    RCTLinkingManager.scene(scene, openURLContexts: URLContexts)
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    RCTLinkingManager.scene(scene, continue: userActivity)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }
}

private extension UIWindow {
  /// Makes the window's content render blank in screenshots and screen recordings.
  /// Uses a secure text field's layer, which iOS excludes from captures.
  func makeSecure() {
    // The field stays empty-framed at the origin: the window's layer is placed relative to it,
    // so any offset here would shift the whole UI.
    let field = UITextField(frame: .zero)
    field.isSecureTextEntry = true
    field.isUserInteractionEnabled = false
    addSubview(field)
    field.layoutIfNeeded()
    // Leave the window untouched if UIKit's layer layout isn't what we expect.
    // Only the canvas view is hidden from captures. Pick it by name: its position among the
    // field's subviews differs between iOS versions.
    let secureView = field.subviews.first { String(describing: type(of: $0)).contains("CanvasView") }
    guard let parent = layer.superlayer, let canvas = secureView?.layer else { return }
    parent.addSublayer(field.layer)
    canvas.addSublayer(layer)
  }
}
