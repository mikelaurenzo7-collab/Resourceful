import SwiftUI

struct OutcomeView: View {
    @EnvironmentObject private var authStore: AuthStore
    @Environment(\.dismiss) private var dismiss
    let caseId: String
    let filedWithProof: Bool

    @State private var outcome: OutcomeOption = .pending
    @State private var newAssessedValue = ""
    @State private var notes = ""
    @State private var isSaving = false
    @State private var message: String?

    private var api: AppAPIClient { AppAPIClient(authStore: authStore) }

    private var requiresProof: Bool {
        outcome != .didntFile
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Brand.paper.ignoresSafeArea()
                Form {
                    Section {
                        Text("Record the board decision after filing proof is on record. A winning outcome needs the new assessed value.")
                            .font(.footnote)
                        Text("Unsigned work remains an AI-assisted valuation analysis, not a certified appraisal.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    if requiresProof && !filedWithProof {
                        Section {
                            Text("Record filing proof with a confirmation number or receipt before reporting an appeal outcome.")
                        }
                    }
                    Section("Outcome") {
                        Picker("Result", selection: $outcome) {
                            ForEach(OutcomeOption.allCases) { option in
                                Text(option.title).tag(option)
                            }
                        }
                        if outcome == .won {
                            TextField("New assessed value", text: $newAssessedValue)
                                .keyboardType(.decimalPad)
                        }
                        TextField("Notes", text: $notes, axis: .vertical)
                    }
                    if let message {
                        Section { Text(message) }
                    }
                    Section {
                        Button(isSaving ? "Saving…" : "Record outcome") {
                            Task { await save() }
                        }
                        .disabled(isSaving || (requiresProof && !filedWithProof) || (outcome == .won && Double(newAssessedValue) == nil))
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Outcome")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
        }
    }

    private func save() async {
        if DesignPreview.isEnabled {
            message = "Preview only. The outcome was not recorded."
            return
        }
        isSaving = true
        defer { isSaving = false }
        do {
            _ = try await api.recordOutcome(
                caseId: caseId,
                outcome: outcome.rawValue,
                newAssessedValue: outcome == .won ? Double(newAssessedValue) : nil,
                notes: notes.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            dismiss()
        } catch {
            message = error.localizedDescription
        }
    }
}
