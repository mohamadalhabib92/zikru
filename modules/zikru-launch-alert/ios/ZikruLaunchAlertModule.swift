import ExpoModulesCore
import UIKit

/// Alerte native de démarrage. Le JavaScript peut ne jamais peindre le premier écran.
@objc(ZikruLaunchAlert)
final class ZikruLaunchAlert: NSObject {
  private static let key = "zikru.lastNativeException"
  private static var started = false
  private static var rootReady = false
  private static var shown: String?
  private static var observer: NSObjectProtocol?

  @objc static func start() {
    if started { return }
    started = true
    ZikruInstallFatalHandler { text in
      record("JS fatal: \(text)")
      DispatchQueue.main.async { present(title: "Zikru", message: text, force: true) }
    }
    observer = NotificationCenter.default.addObserver(
      forName: Notification.Name("ZikruNativeException"),
      object: nil,
      queue: .main
    ) { note in
      let text = (note.object as? String) ?? stored() ?? "exception native"
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
        present(title: "Zikru", message: text, force: true)
      }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
      if let text = stored(), !text.isEmpty {
        present(title: "Zikru", message: text, force: false)
      }
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + 15) {
      if rootReady { return }
      let text = stored()?.trimmingCharacters(in: .whitespacesAndNewlines)
      let message = (text?.isEmpty == false) ? text! : "aucune erreur enregistrée"
      present(title: "Zikru ne démarre pas", message: message, force: true)
    }
  }

  @objc static func markRootReady() {
    rootReady = true
  }

  @objc static func noteJsError(_ message: String) {
    record("JS: \(message)")
    DispatchQueue.main.async {
      present(title: "Zikru", message: message, force: true)
    }
  }

  private static func stored() -> String? {
    UserDefaults.standard.string(forKey: key)
  }

  private static func record(_ message: String) {
    let previous = stored()?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    // Le JS envoie déjà le journal ordonné, première erreur en tête. On le garde tel quel.
    if message.contains("Première erreur") {
      UserDefaults.standard.set(message, forKey: key)
      return
    }
    if previous.isEmpty {
      UserDefaults.standard.set(message, forKey: key)
      return
    }
    if previous.contains(message) { return }
    let parts = previous.components(separatedBy: "\n\n---\n")
    if parts.count >= 10 { return }
    UserDefaults.standard.set(previous + "\n\n---\n" + message, forKey: key)
  }

  private static func present(title: String, message: String, force: Bool) {
    if !force, shown == message { return }
    guard let host = topController() else {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
        present(title: title, message: message, force: force)
      }
      return
    }
    if host.presentedViewController is UIAlertController { return }
    shown = message
    let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
    alert.addAction(UIAlertAction(title: "Copier", style: .default) { _ in
      UIPasteboard.general.string = message
    })
    alert.addAction(UIAlertAction(title: "Fermer", style: .cancel))
    host.present(alert, animated: true)
  }

  private static func topController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow) ?? scenes.first?.windows.first
    var controller = window?.rootViewController
    while let next = controller?.presentedViewController {
      if next is UIAlertController { return controller }
      controller = next
    }
    return controller
  }
}

public class ZikruLaunchAlertSubscriber: ExpoAppDelegateSubscriber {
  @MainActor
  public func subscriberDidRegister() {
    ZikruLaunchAlert.start()
  }
}

public class ZikruLaunchAlertModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ZikruLaunchAlert")

    Function("markRootReady") {
      ZikruLaunchAlert.markRootReady()
    }

    Function("noteJsError") { (message: String) in
      ZikruLaunchAlert.noteJsError(message)
    }
  }
}
