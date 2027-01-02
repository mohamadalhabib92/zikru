import ExpoModulesCore
import UIKit

/// Alerte native de démarrage. Le JavaScript peut ne jamais peindre le premier écran.
@objc(ZikruLaunchAlert)
final class ZikruLaunchAlert: NSObject {
  private static let key = "zikru.lastNativeException"
  private static let healthyClearSeconds: TimeInterval = 5
  private static var started = false
  private static var rootReady = false
  private static var shown: String?
  private static var observer: NSObjectProtocol?

  private static func currentBuild() -> String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""
  }

  private static func currentVersion() -> String {
    Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
  }

  private static func clearStored() {
    UserDefaults.standard.removeObject(forKey: key)
  }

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
    // Un enregistrement d’un autre build, ou sans build, est jeté avant tout affichage.
    _ = stored()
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
    DispatchQueue.main.asyncAfter(deadline: .now() + healthyClearSeconds) {
      if rootReady { clearStored() }
    }
  }

  @objc static func noteJsError(_ message: String) {
    record("JS: \(message)")
    DispatchQueue.main.async {
      present(title: "Zikru", message: message, force: true)
    }
  }

  private static func stored() -> String? {
    guard let raw = UserDefaults.standard.string(forKey: key), !raw.isEmpty else { return nil }
    guard let data = raw.data(using: .utf8),
          let parsed = try? JSONSerialization.jsonObject(with: data) as? [String: String],
          let build = parsed["build"],
          let version = parsed["version"],
          let text = parsed["text"],
          build == currentBuild(),
          version == currentVersion(),
          !text.isEmpty else {
      clearStored()
      return nil
    }
    return text
  }

  private static func write(_ text: String) {
    let payload: [String: String] = [
      "build": currentBuild(),
      "version": currentVersion(),
      "text": text,
    ]
    guard let data = try? JSONSerialization.data(withJSONObject: payload),
          let raw = String(data: data, encoding: .utf8) else { return }
    UserDefaults.standard.set(raw, forKey: key)
  }

  private static func record(_ message: String) {
    let previous = stored()?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
    // Le JS envoie déjà le journal ordonné, première erreur en tête. On le garde tel quel.
    if message.contains("Première erreur") {
      write(message)
      return
    }
    if previous.isEmpty {
      write(message)
      return
    }
    if previous.contains(message) { return }
    let parts = previous.components(separatedBy: "\n\n---\n")
    if parts.count >= 10 { return }
    write(previous + "\n\n---\n" + message)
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
      clearStored()
    })
    alert.addAction(UIAlertAction(title: "Fermer", style: .cancel) { _ in
      clearStored()
    })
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
