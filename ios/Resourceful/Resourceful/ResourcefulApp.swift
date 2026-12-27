import SwiftUI

@main
struct ResourcefulApp: App {
    @StateObject private var authStore = AuthStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(authStore)
                .preferredColorScheme(DesignPreview.isEnabled ? .light : nil)
        }
    }
}
