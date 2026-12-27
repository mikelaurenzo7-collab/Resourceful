import SwiftUI
import UIKit

struct FilingProofView: View {
    @EnvironmentObject private var authStore: AuthStore
    @Environment(\.dismiss) private var dismiss
    let caseId: String
    let existing: CaseDetail?

    @State private var filedAt = Date()
    @State private var method: FilingMethodOption = .online
    @State private var confirmationNumber = ""
    @State private var receipt: UIImage?
    @State private var pickerSource: CameraPicker.Source?
    @State private var isSaving = false
    @State private var message: String?

    private var api: AppAPIClient { AppAPIClient(authStore: authStore) }

    private var canSubmit: Bool {
        let hasConfirmation = !confirmationNumber.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        return hasConfirmation || receipt != nil
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Brand.paper.ignoresSafeArea()
                Form {
                    Section {
                        Text("A packet marked ready is not filed. Date and method alone do not mark this appeal filed. Record a confirmation number or a receipt photo.")
                            .font(.footnote)
                        Text("Filing is confirmed only after durable proof is on the case.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    Section("Filing") {
                        DatePicker("Filed on", selection: $filedAt, in: ...Date(), displayedComponents: .date)
                        Picker("Method", selection: $method) {
                            ForEach(FilingMethodOption.allCases) { option in
                                Text(option.title).tag(option)
                            }
                        }
                        TextField("Confirmation number", text: $confirmationNumber)
                            .textInputAutocapitalization(.never)
                    }
                    Section("Receipt") {
                        if let receipt {
                            Image(uiImage: receipt)
                                .resizable()
                                .scaledToFit()
                        }
                        Button("Photograph receipt") { pickerSource = .camera }
                        Button("Choose receipt photo") { pickerSource = .photoLibrary }
                    }
                    if let message {
                        Section {
                            Text(message)
                        }
                    }
                    Section {
                        Button(isSaving ? "Saving…" : "Record filing proof") {
                            Task { await save() }
                        }
                        .disabled(!canSubmit || isSaving)
                    }
                }
                .scrollContentBackground(.hidden)
            }
            .navigationTitle("Filing proof")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
            .sheet(item: Binding(
                get: { pickerSource.map(FilingPickerSource.init) },
                set: { pickerSource = $0?.source }
            )) { item in
                CameraPicker(source: item.source) { image in
                    receipt = image
                }
            }
            .onAppear {
                if let existingDate = existing?.filedAt, let parsed = ISO8601DateFormatter.resourceful.date(from: existingDate) ?? DateFormatter.isoDate.date(from: existingDate) {
                    filedAt = parsed
                }
                if let existingMethod = existing?.filingMethod, let option = FilingMethodOption(rawValue: existingMethod) {
                    method = option
                }
            }
        }
    }

    private func save() async {
        if DesignPreview.isEnabled {
            message = "Preview only. Filing proof was not recorded."
            return
        }
        isSaving = true
        defer { isSaving = false }
        let formatter = DateFormatter.isoDate
        let receiptData = receipt.flatMap { ImageExport.jpegData(from: $0) }
        do {
            let response = try await api.recordFilingProof(
                caseId: caseId,
                filedAt: formatter.string(from: filedAt),
                filingMethod: method.rawValue,
                confirmationNumber: confirmationNumber.trimmingCharacters(in: .whitespacesAndNewlines),
                receiptJPEG: receiptData
            )
            if response.filedWithProof == true || response.success == true {
                dismiss()
            } else {
                message = "Filing proof was submitted. Refresh the case to confirm it is on record."
            }
        } catch {
            message = error.localizedDescription
        }
    }
}

private struct FilingPickerSource: Identifiable {
    let source: CameraPicker.Source
    var id: String {
        switch source {
        case .camera: return "camera"
        case .photoLibrary: return "library"
        }
    }
}

extension DateFormatter {
    static let isoDate: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()
}

extension ISO8601DateFormatter {
    static let resourceful: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()
}
