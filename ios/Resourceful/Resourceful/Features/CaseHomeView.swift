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
                Brand.paper.ignoresSafeArea()
                content
            }
            .navigationTitle("Case file")
            .toolbarBackground(Brand.paperRaised, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Sign out") { authStore.signOut() }
                        .foregroundStyle(Brand.goldDark)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Settings") { showSettings = true }
                        .foregroundStyle(Brand.goldDark)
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
                    .foregroundStyle(Brand.ink)
                    .multilineTextAlignment(.center)
                Button("Try again") {
                    Task { await load() }
                }
                .foregroundStyle(Brand.goldDark)
            }
            .padding()
        } else if cases.isEmpty {
            VStack(alignment: .leading, spacing: 12) {
                CaseKicker(text: "No case yet")
                Text("Open a case on the web")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(Brand.ink)
                Text("Finish checkout on the web. This app opens the case file after the account exists.")
                    .foregroundStyle(Brand.inkMuted)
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
            VStack(alignment: .leading, spacing: 12) {
                CaseKicker(text: "Current case")
                Text(detail.propertyAddress)
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(Brand.ink)
                statusLine("Where", detail.propertyAddress)
                statusLine("Next action", detail.nextAction.title)
                DeadlineRow(deadline: detail.deadline)
                statusLine("Evidence", detail.hasTaxBill ? "Tax bill on file" : "Tax bill not recorded")
                NextActionRow(action: detail.nextAction)
            }
        }
    }

    private func caseRow(_ summary: CaseSummary) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text(summary.propertyAddress)
                    .font(.headline)
                    .foregroundStyle(Brand.ink)
                if !summary.locationLine.isEmpty {
                    Text(summary.locationLine)
                        .font(.subheadline)
                        .foregroundStyle(Brand.inkMuted)
                }
                Text(summary.nextAction.title)
                    .foregroundStyle(Brand.goldDark)
                Text(summary.filedWithProof ? "Filing proof on record" : "Not filed with proof")
                    .font(.footnote)
                    .foregroundStyle(Brand.inkMuted)
            }
        }
    }

    private func statusLine(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            CaseKicker(text: label)
            Text(value)
                .foregroundStyle(Brand.ink)
        }
    }

    private func load() async {
        isLoading = true
        errorMessage = nil
        if DesignPreview.isEnabled {
            cases = [DesignPreview.summary]
            featured = DesignPreview.detail
            isLoading = false
            return
        }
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
            CaseKicker(text: "Deadline")
            Text(deadline.displayDate)
                .foregroundStyle(Brand.ink)
            if deadline.isUnverified {
                Text("The county deadline is unverified. Do not assume a due date.")
                    .font(.footnote)
                    .foregroundStyle(Brand.inkMuted)
            } else if let rule = deadline.rule, !rule.isEmpty {
                Text(rule)
                    .font(.footnote)
                    .foregroundStyle(Brand.inkMuted)
            }
        }
    }
}

struct NextActionRow: View {
    let action: CaseNextAction

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            CaseKicker(text: "Next action")
            Text(action.title)
                .font(.headline)
                .foregroundStyle(Brand.ink)
            Text(action.description)
                .font(.subheadline)
                .foregroundStyle(Brand.inkMuted)
        }
    }
}
