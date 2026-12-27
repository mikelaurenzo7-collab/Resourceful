import SwiftUI

struct CaseHomeView: View {
    @EnvironmentObject private var authStore: AuthStore
    @State private var cases: [CaseSummary] = []
    @State private var featured: CaseDetail?
    @State private var isLoading = true
    @State private var errorMessage: String?
    @State private var showSettings = false

    private var api: AppAPIClient { AppAPIClient(authStore: authStore) }

    var body: some View {
        NavigationStack {
            ZStack {
                Brand.navyDeep.ignoresSafeArea()
                content
            }
            .navigationTitle("Cases")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Sign out") { authStore.signOut() }
                        .foregroundStyle(Brand.gold)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Settings") { showSettings = true }
                        .foregroundStyle(Brand.gold)
                }
            }
            .sheet(isPresented: $showSettings) {
                SettingsView()
            }
            .task { await load() }
            .refreshable { await load() }
        }
    }

    @ViewBuilder
    private var content: some View {
        if isLoading && cases.isEmpty {
            ProgressView("Loading cases…")
                .tint(Brand.gold)
        } else if let errorMessage, cases.isEmpty {
            VStack(spacing: 12) {
                Text(errorMessage)
                    .foregroundStyle(Brand.cream)
                    .multilineTextAlignment(.center)
                Button("Try again") {
                    Task { await load() }
                }
                .foregroundStyle(Brand.gold)
            }
            .padding()
        } else if cases.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                Text("No cases yet")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(Brand.cream)
                Text("Start a case and finish checkout on the web. This app opens the case file after the account exists.")
                    .foregroundStyle(Brand.cream.opacity(0.75))
            }
            .padding(24)
        } else {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let featured {
                        featuredCard(featured)
                    }
                    ForEach(cases) { summary in
                        NavigationLink(value: summary.id) {
                            caseRow(summary)
                        }
                    }
                }
                .padding(20)
            }
            .navigationDestination(for: String.self) { caseId in
                CaseDetailView(caseId: caseId)
            }
        }
    }

    private func featuredCard(_ detail: CaseDetail) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 10) {
                Text("Current case")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.gold)
                Text(detail.propertyAddress)
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(Brand.cream)
                DeadlineRow(deadline: detail.deadline)
                NextActionRow(action: detail.nextAction)
            }
        }
    }

    private func caseRow(_ summary: CaseSummary) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text(summary.propertyAddress)
                    .font(.headline)
                    .foregroundStyle(Brand.cream)
                if !summary.locationLine.isEmpty {
                    Text(summary.locationLine)
                        .font(.subheadline)
                        .foregroundStyle(Brand.cream.opacity(0.7))
                }
                Text(summary.nextAction.title)
                    .foregroundStyle(Brand.gold)
                Text(summary.filedWithProof ? "Filing proof on record" : "Not filed with proof")
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.7))
            }
        }
    }

    private func load() async {
        isLoading = true
        errorMessage = nil
        do {
            _ = try await api.fetchSession()
            let listed = try await api.listCases()
            cases = listed
            if let first = listed.first {
                featured = try await api.fetchCase(id: first.id)
            } else {
                featured = nil
            }
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }
}

struct DeadlineRow: View {
    let deadline: CaseDeadline

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Deadline")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Brand.gold)
            Text(deadline.displayDate)
                .foregroundStyle(Brand.cream)
            if deadline.isUnverified {
                Text("The county deadline is unverified. Do not assume a due date.")
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.7))
            } else if let rule = deadline.rule, !rule.isEmpty {
                Text(rule)
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.7))
            }
        }
    }
}

struct NextActionRow: View {
    let action: CaseNextAction

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Next action")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Brand.gold)
            Text(action.title)
                .font(.headline)
                .foregroundStyle(Brand.cream)
            Text(action.description)
                .font(.subheadline)
                .foregroundStyle(Brand.cream.opacity(0.75))
        }
    }
}
