import SwiftUI

struct CaseDetailView: View {
    @EnvironmentObject private var authStore: AuthStore
    let caseId: String

    @State private var detail: CaseDetail?
    @State private var isLoading = true
    @State private var errorMessage: String?
    @State private var showCapture = false
    @State private var showFilingProof = false
    @State private var showOutcome = false

    private var api: AppAPIClient { AppAPIClient(authStore: authStore) }

    var body: some View {
        ZStack {
            Brand.navyDeep.ignoresSafeArea()
            if isLoading && detail == nil {
                ProgressView("Loading case…")
                    .tint(Brand.gold)
            } else if let errorMessage, detail == nil {
                Text(errorMessage)
                    .foregroundStyle(Brand.cream)
                    .padding()
            } else if let detail {
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        header(detail)
                        BrandCard {
                            DeadlineRow(deadline: detail.deadline)
                        }
                        BrandCard {
                            NextActionRow(action: detail.nextAction)
                        }
                        statusCard(detail)
                        workfileCard(detail)
                        evidenceCard(detail)
                        filingCard(detail)
                        actionButtons(detail)
                    }
                    .padding(20)
                }
            }
        }
        .navigationTitle("Case")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
        .sheet(isPresented: $showCapture, onDismiss: { Task { await load() } }) {
            CaptureView(caseId: caseId)
        }
        .sheet(isPresented: $showFilingProof, onDismiss: { Task { await load() } }) {
            FilingProofView(caseId: caseId, existing: detail)
        }
        .sheet(isPresented: $showOutcome, onDismiss: { Task { await load() } }) {
            OutcomeView(caseId: caseId, filedWithProof: detail?.filedWithProof ?? false)
        }
    }

    private func header(_ detail: CaseDetail) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(detail.propertyAddress)
                .font(.title2.weight(.semibold))
                .foregroundStyle(Brand.cream)
            if !detail.locationLine.isEmpty {
                Text(detail.locationLine)
                    .foregroundStyle(Brand.cream.opacity(0.7))
            }
        }
    }

    private func statusCard(_ detail: CaseDetail) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text("Case status")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.gold)
                labeled("Report", detail.status.replacingOccurrences(of: "_", with: " "))
                labeled("Filing", filingLabel(detail))
                labeled("Outcome", detail.appealOutcome?.replacingOccurrences(of: "_", with: " ") ?? "Not recorded")
            }
        }
    }

    private func workfileCard(_ detail: CaseDetail) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text("Workfile summary")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.gold)
                Text("AI-assisted valuation analysis")
                    .font(.headline)
                    .foregroundStyle(Brand.cream)
                Text("Unsigned AI work is an AI-assisted valuation analysis, not a certified, licensed, lender, or USPAP appraisal.")
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.75))
                labeled("Delivered", detail.workfile.delivered ? "Yes" : "Not yet")
                labeled("PDF", detail.workfile.pdfAvailable ? "Available on the web dashboard" : "Not available yet")
                if let score = detail.workfile.caseStrengthScore {
                    labeled("Case strength", String(format: "%.0f", score))
                }
            }
        }
    }

    private func evidenceCard(_ detail: CaseDetail) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text("Evidence")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.gold)
                labeled("Photos", "\(detail.photoCount)")
                labeled("Tax bill on file", detail.hasTaxBill ? "Yes" : "Not recorded at intake")
                if detail.photosSkipped {
                    Text("Photos were skipped during intake. Add property photos if you can.")
                        .font(.footnote)
                        .foregroundStyle(Brand.cream.opacity(0.75))
                }
            }
        }
    }

    private func filingCard(_ detail: CaseDetail) -> some View {
        BrandCard {
            VStack(alignment: .leading, spacing: 8) {
                Text("Filing")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Brand.gold)
                Text(detail.filedWithProof ? "Filed with durable proof" : "A packet marked ready is not filed.")
                    .foregroundStyle(Brand.cream)
                Text("Filing is confirmed only after a confirmation number or a receipt photo is recorded.")
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.75))
                if let confirmation = detail.filingProof.confirmationNumber, !confirmation.isEmpty {
                    labeled("Confirmation", confirmation)
                }
                if detail.filingProof.receiptStoragePath != nil {
                    labeled("Receipt", "On file")
                }
            }
        }
    }

    private func actionButtons(_ detail: CaseDetail) -> some View {
        VStack(spacing: 12) {
            if detail.nextAction.code == .completeIntake {
                Text("Finish intake and checkout on the web. This app does not take payment.")
                    .font(.footnote)
                    .foregroundStyle(Brand.cream.opacity(0.75))
            }
            BrandPrimaryButton(title: "Capture tax bill or photos") {
                showCapture = true
            }
            BrandPrimaryButton(
                title: "Record filing proof",
                isDisabled: detail.filedWithProof
            ) {
                showFilingProof = true
            }
            BrandPrimaryButton(title: "Record outcome") {
                showOutcome = true
            }
        }
    }

    private func labeled(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title)
                .foregroundStyle(Brand.cream.opacity(0.7))
            Spacer()
            Text(value)
                .foregroundStyle(Brand.cream)
                .multilineTextAlignment(.trailing)
        }
        .font(.subheadline)
    }

    private func filingLabel(_ detail: CaseDetail) -> String {
        if detail.filedWithProof {
            return "Filed with proof"
        }
        if detail.filingStatus == "ready_to_file" || detail.filingStatus == "guided_ready" {
            return "Packet ready, not filed"
        }
        return detail.filingStatus.replacingOccurrences(of: "_", with: " ")
    }

    private func load() async {
        isLoading = true
        errorMessage = nil
        do {
            detail = try await api.fetchCase(id: caseId)
        } catch {
            errorMessage = error.localizedDescription
        }
        isLoading = false
    }
}
