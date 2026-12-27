import SwiftUI

enum Brand {
    static let navy = Color(red: 26 / 255, green: 39 / 255, blue: 68 / 255)
    static let navyDeep = Color(red: 15 / 255, green: 20 / 255, blue: 25 / 255)
    static let navyLight = Color(red: 36 / 255, green: 54 / 255, blue: 86 / 255)
    static let gold = Color(red: 201 / 255, green: 162 / 255, blue: 39 / 255)
    static let goldLight = Color(red: 224 / 255, green: 195 / 255, blue: 106 / 255)
    static let goldDark = Color(red: 154 / 255, green: 123 / 255, blue: 28 / 255)
    static let cream = Color(red: 244 / 255, green: 239 / 255, blue: 228 / 255)
    static let creamLight = Color(red: 250 / 255, green: 247 / 255, blue: 241 / 255)
    static let paper = Color(red: 244 / 255, green: 239 / 255, blue: 228 / 255)
    static let paperRaised = Color(red: 250 / 255, green: 247 / 255, blue: 241 / 255)
    static let paperRule = Color(red: 217 / 255, green: 205 / 255, blue: 184 / 255)
    static let ink = Color(red: 26 / 255, green: 39 / 255, blue: 68 / 255)
    static let inkMuted = Color(red: 74 / 255, green: 85 / 255, blue: 104 / 255)
}

struct BrandCard<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Brand.paperRaised)
            .overlay(
                RoundedRectangle(cornerRadius: 12, style: .continuous)
                    .stroke(Brand.paperRule, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}

struct BrandPrimaryButton: View {
    let title: String
    var isBusy: Bool = false
    var isDisabled: Bool = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack {
                if isBusy {
                    ProgressView()
                        .tint(Brand.navyDeep)
                }
                Text(title)
                    .fontWeight(.semibold)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(isDisabled ? Brand.gold.opacity(0.4) : Brand.gold)
            .foregroundStyle(Brand.navyDeep)
            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        }
        .disabled(isDisabled || isBusy)
    }
}

struct CaseKicker: View {
    let text: String

    var body: some View {
        Text(text.uppercased())
            .font(.caption.weight(.semibold))
            .tracking(1.2)
            .foregroundStyle(Brand.goldDark)
    }
}

enum DesignPreview {
    static var isEnabled: Bool {
        ProcessInfo.processInfo.arguments.contains("-previewCaseFile")
    }

    static let summary = CaseSummary(
        id: "preview-travis-main",
        propertyAddress: "1842 Willow Creek Drive",
        city: "Austin",
        state: "TX",
        county: "Travis",
        serviceType: "tax_appeal",
        propertyType: "residential",
        status: "delivered",
        filingStatus: "ready_to_file",
        filedAt: nil,
        filingMethod: nil,
        appealOutcome: nil,
        deliveredAt: "2026-12-05T16:30:00Z",
        createdAt: "2026-12-02T15:00:00Z",
        filedWithProof: false,
        nextAction: CaseNextAction(
            code: .fileAppeal,
            title: "File the protest in your own name",
            description: "The packet is ready. A packet marked ready is not filed."
        )
    )

    static let detail = CaseDetail(
        id: "preview-travis-main",
        propertyAddress: "1842 Willow Creek Drive",
        city: "Austin",
        state: "TX",
        county: "Travis",
        serviceType: "tax_appeal",
        propertyType: "residential",
        status: "delivered",
        filingStatus: "ready_to_file",
        filedAt: nil,
        filingMethod: nil,
        appealOutcome: nil,
        deliveredAt: "2026-12-05T16:30:00Z",
        createdAt: "2026-12-02T15:00:00Z",
        filedWithProof: false,
        nextAction: summary.nextAction,
        pin: "03-12-045",
        reviewTier: "expert_reviewed",
        photosSkipped: false,
        photoCount: 6,
        hasTaxBill: true,
        outcomeReportedAt: nil,
        actualSavingsCents: nil,
        filingProof: FilingProof(confirmationNumber: nil, receiptStoragePath: nil),
        deadline: CaseDeadline(date: "2027-05-15", rule: "May 15 or 30 days after the notice", confidence: "county_rule"),
        workfile: WorkfileSummary(delivered: true, pdfAvailable: true, caseStrengthScore: 78)
    )
}
