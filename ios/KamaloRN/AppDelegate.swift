import UIKit
import FirebaseCore

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  /// The window belongs to SceneDelegate. Razorpay checkout asks the app delegate for it, and crashes without this.
  var window: UIWindow? {
    get { UIApplication.shared.connectedScenes.compactMap { ($0.delegate as? SceneDelegate)?.window }.first }
    set {}
  }

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    if FirebaseApp.app() == nil { FirebaseApp.configure() }
    return true
  }
}
