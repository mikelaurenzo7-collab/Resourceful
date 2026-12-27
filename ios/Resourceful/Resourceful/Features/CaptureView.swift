import SwiftUI
import UIKit

struct CaptureView: View {
    @EnvironmentObject private var authStore: AuthStore
    @Environment(\.dismiss) private var dismiss
    let caseId: String

    @State private var kind: PhotoKind = .taxBill
    @State private var preview: UIImage?
    @State private var pickerSource: CameraPicker.Source?
    @State private var isUploading = false
    @State private var message: String?

    private var api: AppAPIClient { AppAPIClient(authStore: authStore) }

    var body: some View {
        NavigationStack {
            ZStack {
                Brand.navyDeep.ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Capture evidence for this case. Tax bills are stored as case photos labeled tax_bill. Checkout and tax-bill OCR stay on the web.")
                            .font(.footnote)
                            .foregroundStyle(Brand.cream.opacity(0.75))

                        Picker("Photo type", selection: $kind) {
                            ForEach(PhotoKind.allCases) { option in
                                Text(option.title).tag(option)
                            }
                        }
                        .pickerStyle(.menu)
                        .tint(Brand.gold)

                        if let preview {
                            Image(uiImage: preview)
                                .resizable()
                                .scaledToFit()
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        }

                        HStack {
                            Button("Camera") { pickerSource = .camera }
                            Button("Photo library") { pickerSource = .photoLibrary }
                        }
                        .foregroundStyle(Brand.gold)

                        if let message {
                            Text(message)
                                .foregroundStyle(Brand.cream)
                        }

                        BrandPrimaryButton(
                            title: "Upload to case",
                            isBusy: isUploading,
                            isDisabled: preview == nil
                        ) {
                            Task { await upload() }
                        }
                    }
                    .padding(20)
                }
            }
            .navigationTitle("Capture")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { dismiss() }
                }
            }
            .sheet(item: Binding(
                get: { pickerSource.map(PickerSource.init) },
                set: { pickerSource = $0?.source }
            )) { item in
                CameraPicker(source: item.source) { image in
                    preview = image
                    message = nil
                }
            }
        }
    }

    private func upload() async {
        guard let preview, let data = ImageExport.jpegData(from: preview) else {
            message = "Could not prepare that photo for upload."
            return
        }
        isUploading = true
        defer { isUploading = false }
        do {
            _ = try await api.uploadPhoto(caseId: caseId, imageData: data, kind: kind)
            message = "Photo added to the case file."
            self.preview = nil
        } catch {
            message = error.localizedDescription
        }
    }
}

private struct PickerSource: Identifiable {
    let source: CameraPicker.Source
    var id: String {
        switch source {
        case .camera: return "camera"
        case .photoLibrary: return "library"
        }
    }
}
