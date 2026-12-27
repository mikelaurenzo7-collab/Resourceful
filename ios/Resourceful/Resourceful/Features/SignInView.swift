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
                            Text("RESOURCEFUL")
                                .font(.caption.weight(.semibold))
                                .tracking(1.6)
                                .foregroundStyle(Brand.gold)
                            Text("Open the case file")
                                .font(.largeTitle.weight(.semibold))
                                .foregroundStyle(Brand.cream)
                            Text("Sign in to see the next action, deadline, missing evidence, and what happens after filing.")
                                .foregroundStyle(Brand.cream.opacity(0.75))
                        }

                        VStack(alignment: .leading, spacing: 10) {
                            previewRow("Where is my case", "One file from notice to decision")
                            previewRow("Next action", "The exact step the case still needs")
                            previewRow("Deadline", "Verified, or flagged until the county confirms it")
                        }
                        .padding(16)
                        .background(Brand.navyLight)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

                        if !AppConfig.isAuthConfigured {
                            Text("This build needs the Resourceful Supabase URL and anon key before sign-in can talk to the case API.")
                                .foregroundStyle(Brand.cream)
                                .padding(16)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Brand.navyLight)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }

                        VStack(alignment: .leading, spacing: 12) {
                            Text("Email")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Brand.cream)
                            ZStack(alignment: .leading) {
                                if email.isEmpty {
                                    Text("you@example.com")
                                        .foregroundStyle(Brand.cream.opacity(0.45))
                                        .padding(.horizontal, 16)
                                }
                                TextField("", text: $email)
                                    .textContentType(.username)
                                    .keyboardType(.emailAddress)
                                    .textInputAutocapitalization(.never)
                                    .autocorrectionDisabled()
                                    .padding()
                                    .foregroundStyle(Brand.cream)
                                    .tint(Brand.gold)
                            }
                            .background(Brand.navyLight)
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                            Text("Password")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Brand.cream)
                            ZStack(alignment: .leading) {
                                if password.isEmpty {
                                    Text("Enter your password")
                                        .foregroundStyle(Brand.cream.opacity(0.45))
                                        .padding(.horizontal, 16)
                                }
                                SecureField("", text: $password)
                                    .textContentType(.password)
                                    .padding()
                                    .foregroundStyle(Brand.cream)
                                    .tint(Brand.gold)
                            }
                            .background(Brand.navyLight)
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        }

                        if let error = authStore.lastError {
                            Text(error)
                                .foregroundStyle(.red.opacity(0.9))
                        }

                        BrandPrimaryButton(
                            title: "Sign in to the case file",
                            isBusy: isBusy,
                            isDisabled: email.isEmpty || password.isEmpty
                        ) {
                            Task {
                                isBusy = true
                                await authStore.signIn(email: email.trimmingCharacters(in: .whitespacesAndNewlines), password: password)
                                isBusy = false
                            }
                        }

                        Text("Checkout stays on the web. Representation is not sold at instant checkout.")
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

    private func previewRow(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label.uppercased())
                .font(.caption2.weight(.semibold))
                .foregroundStyle(Brand.gold)
            Text(value)
                .foregroundStyle(Brand.cream)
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
