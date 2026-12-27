import SwiftUI

struct RootView: View {
    @EnvironmentObject private var authStore: AuthStore

    var body: some View {
        Group {
            if authStore.isRestoring {
                ZStack {
                    Brand.paper.ignoresSafeArea()
                    ProgressView("Loading case file…")
                        .tint(Brand.gold)
                        .foregroundStyle(Brand.ink)
                }
            } else if authStore.isSignedIn {
                CaseHomeView()
            } else {
                SignInView()
            }
        }
    }
}
