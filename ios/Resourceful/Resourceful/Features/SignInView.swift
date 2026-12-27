import SwiftUI

struct SignInView: View {
    @EnvironmentObject private var authStore: AuthStore
    @State private var email = ""
    @State private var password = ""
    @State private var isBusy = false
    @State private var showSettings = false

    var body: some View {
        NavigationStack {
            ZStack {
                Brand.navyDeep.ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("Resourceful")
                                .font(.largeTitle.weight(.semibold))
                                .foregroundStyle(Brand.cream)
                            Text("Sign in to open the case file, capture evidence, and record filing proof.")
                                .foregroundStyle(Brand.cream.opacity(0.75))
                        }

                        if !AppConfig.isAuthConfigured {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("This build needs the Resourceful Supabase URL and anon key before sign-in can talk to the case API.")
                                    .foregroundStyle(Brand.cream)
                            }
                            .padding(16)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(Brand.navyLight)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }

                        VStack(spacing: 12) {
                            TextField("Email", text: $email)
                                .textContentType(.username)
                                .keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never)
                                .autocorrectionDisabled()
                                .padding()
                                .background(Brand.navyLight)
                                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                            SecureField("Password", text: $password)
                                .textContentType(.password)
                                .padding()
                                .background(Brand.navyLight)
                                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        }
                        .foregroundStyle(Brand.cream)

                        if let error = authStore.lastError {
                            Text(error)
                                .foregroundStyle(.red.opacity(0.9))
                        }

                        BrandPrimaryButton(
                            title: "Sign in",
                            isBusy: isBusy,
                            isDisabled: email.isEmpty || password.isEmpty
                        ) {
                            Task {
                                isBusy = true
                                await authStore.signIn(email: email.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
                                isBusy = false
                            }
                        }

                        Text("Checkout stays on the web. This companion is for daily case work after the account exists.")
                            .font(.footnote)
                            .foregroundStyle(Brand.cream.opacity(0.65))
                    }
                    .padding(24)
                }
            }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Settings") { showSettings = true }
                        .foregroundStyle(Brand.gold)
                }
            }
            .sheet(isPresented: $showSettings) {
                SettingsView()
            }
        }
    }
}

struct SettingsView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var apiBaseURL = AppConfig.currentAPIBaseURLString
    @State private var supabaseURL = AppConfig.currentSupabaseURLString
    @State private var supabaseAnonKey = AppConfig.currentSupabaseAnonKeyString

    var body: some View {
        NavigationStack {
            Form {
                Section("Case API") {
                    TextField("API base URL", text: $apiBaseURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                Section("Supabase Auth") {
                    TextField("Supabase URL", text: $supabaseURL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    SecureField("Anon key", text: $supabaseAnonKey)
                }
                Section {
                    Text("Use the same public Supabase URL and anon key as the web app. Never paste a service-role key into this app.")
                        .font(.footnote)
                }
            }
            .navigationTitle("Settings")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        AppConfig.saveOverrides(
                            apiBaseURL: apiBaseURL,
                            supabaseURL: supabaseURL,
                            supabaseAnonKey: supabaseAnonKey
                        )
                        dismiss()
                    }
                }
            }
        }
    }
}
