import Foundation

struct SessionResponse: Decodable {
    let user: SessionUser
    let auth: SessionAuth
}

struct SessionUser: Decodable {
    let id: String
    let email: String?
}

struct SessionAuth: Decodable {
    let method: String
}

struct CaseListResponse: Decodable {
    let cases: [CaseSummary]
}

struct CaseDetailResponse: Decodable {
    let caseDetail: CaseDetail

    enum CodingKeys: String, CodingKey {
        case caseDetail = "case"
    }
}

struct NextActionResponse: Decodable {
    let caseId: String
    let nextAction: CaseNextAction
    let deadline: CaseDeadline
    let filedWithProof: Bool

    enum CodingKeys: String, CodingKey {
        case caseId = "case_id"
        case nextAction = "next_action"
        case deadline
        case filedWithProof = "filed_with_proof"
    }
}

struct CaseSummary: Decodable, Identifiable, Hashable {
    let id: String
    let propertyAddress: String
    let city: String?
    let state: String?
    let county: String?
    let serviceType: String
    let propertyType: String
    let status: String
    let filingStatus: String
    let filedAt: String?
    let filingMethod: String?
    let appealOutcome: String?
    let deliveredAt: String?
    let createdAt: String
    let filedWithProof: Bool
    let nextAction: CaseNextAction

    enum CodingKeys: String, CodingKey {
        case id
        case propertyAddress = "property_address"
        case city, state, county
        case serviceType = "service_type"
        case propertyType = "property_type"
        case status
        case filingStatus = "filing_status"
        case filedAt = "filed_at"
        case filingMethod = "filing_method"
        case appealOutcome = "appeal_outcome"
        case deliveredAt = "delivered_at"
        case createdAt = "created_at"
        case filedWithProof = "filed_with_proof"
        case nextAction = "next_action"
    }

    var locationLine: String {
        [city, state].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
    }
}

struct CaseDetail: Decodable, Identifiable {
    let id: String
    let propertyAddress: String
    let city: String?
    let state: String?
    let county: String?
    let serviceType: String
    let propertyType: String
    let status: String
    let filingStatus: String
    let filedAt: String?
    let filingMethod: String?
    let appealOutcome: String?
    let deliveredAt: String?
    let createdAt: String
    let filedWithProof: Bool
    let nextAction: CaseNextAction
    let pin: String?
    let reviewTier: String?
    let photosSkipped: Bool
    let photoCount: Int
    let hasTaxBill: Bool
    let outcomeReportedAt: String?
    let actualSavingsCents: Int?
    let filingProof: FilingProof
    let deadline: CaseDeadline
    let workfile: WorkfileSummary

    enum CodingKeys: String, CodingKey {
        case id
        case propertyAddress = "property_address"
        case city, state, county, pin
        case serviceType = "service_type"
        case propertyType = "property_type"
        case status
        case filingStatus = "filing_status"
        case filedAt = "filed_at"
        case filingMethod = "filing_method"
        case appealOutcome = "appeal_outcome"
        case deliveredAt = "delivered_at"
        case createdAt = "created_at"
        case filedWithProof = "filed_with_proof"
        case nextAction = "next_action"
        case reviewTier = "review_tier"
        case photosSkipped = "photos_skipped"
        case photoCount = "photo_count"
        case hasTaxBill = "has_tax_bill"
        case outcomeReportedAt = "outcome_reported_at"
        case actualSavingsCents = "actual_savings_cents"
        case filingProof = "filing_proof"
        case deadline, workfile
    }

    var locationLine: String {
        [city, state].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
    }
}

struct CaseNextAction: Decodable, Hashable {
    let code: NextActionCode
    let title: String
    let description: String
}

enum NextActionCode: String, Decodable, Hashable {
    case completeIntake = "complete_intake"
    case addPhotos = "add_photos"
    case addEvidence = "add_evidence"
    case waitForAnalysis = "wait_for_analysis"
    case waitForReview = "wait_for_review"
    case waitForSupport = "wait_for_support"
    case reviewAnalysis = "review_analysis"
    case verifyDeadline = "verify_deadline"
    case verifyAuthority = "verify_authority"
    case fileAppeal = "file_appeal"
    case recordFilingProof = "record_filing_proof"
    case prepareForHearing = "prepare_for_hearing"
    case recordDecision = "record_decision"
    case none
    case unknown

    init(from decoder: Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        self = NextActionCode(rawValue: value) ?? .unknown
    }

    var opensCapture: Bool {
        switch self {
        case .addPhotos, .addEvidence:
            return true
        case .completeIntake, .waitForAnalysis, .waitForReview, .waitForSupport, .reviewAnalysis,
             .verifyDeadline, .verifyAuthority, .fileAppeal, .recordFilingProof, .prepareForHearing,
             .recordDecision, .none, .unknown:
            return false
        }
    }

    var opensFilingProof: Bool {
        switch self {
        case .fileAppeal, .recordFilingProof:
            return true
        case .completeIntake, .addPhotos, .addEvidence, .waitForAnalysis, .waitForReview,
             .waitForSupport, .reviewAnalysis, .verifyDeadline, .verifyAuthority, .prepareForHearing,
             .recordDecision, .none, .unknown:
            return false
        }
    }

    var opensOutcome: Bool {
        switch self {
        case .recordDecision:
            return true
        case .completeIntake, .addPhotos, .addEvidence, .waitForAnalysis, .waitForReview,
             .waitForSupport, .reviewAnalysis, .verifyDeadline, .verifyAuthority, .fileAppeal,
             .recordFilingProof, .prepareForHearing, .none, .unknown:
            return false
        }
    }
}

struct CaseDeadline: Decodable, Hashable {
    let date: String?
    let rule: String?
    let confidence: String

    var isUnverified: Bool { confidence != "county_rule" || date == nil }

    var displayDate: String {
        guard let date, !isUnverified else {
            return "Deadline unverified"
        }
        return CaseDeadline.displayFormatter.string(from: CaseDeadline.parse(date)) ?? date
    }

    private static let parseFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    private static let displayFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "MMM d, yyyy"
        return formatter
    }()

    private static func parse(_ value: String) -> Date {
        parseFormatter.date(from: value) ?? Date()
    }
}

struct FilingProof: Decodable, Hashable {
    let confirmationNumber: String?
    let receiptStoragePath: String?

    enum CodingKeys: String, CodingKey {
        case confirmationNumber
        case confirmationNumberSnake = "confirmation_number"
        case receiptStoragePath
        case receiptStoragePathSnake = "receipt_storage_path"
    }

    init(confirmationNumber: String?, receiptStoragePath: String?) {
        self.confirmationNumber = confirmationNumber
        self.receiptStoragePath = receiptStoragePath
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        confirmationNumber =
            try container.decodeIfPresent(String.self, forKey: .confirmationNumber)
            ?? container.decodeIfPresent(String.self, forKey: .confirmationNumberSnake)
        receiptStoragePath =
            try container.decodeIfPresent(String.self, forKey: .receiptStoragePath)
            ?? container.decodeIfPresent(String.self, forKey: .receiptStoragePathSnake)
    }

    var hasDurableProof: Bool {
        !(confirmationNumber ?? "").isEmpty || !(receiptStoragePath ?? "").isEmpty
    }
}

struct WorkfileSummary: Decodable, Hashable {
    let delivered: Bool
    let pdfAvailable: Bool
    let caseStrengthScore: Double?

    enum CodingKeys: String, CodingKey {
        case delivered
        case pdfAvailable = "pdf_available"
        case caseStrengthScore = "case_strength_score"
    }
}

struct PhotoUploadResponse: Decodable {
    let photo: UploadedPhoto
}

struct UploadedPhoto: Decodable {
    let id: String
    let photoType: String?
    let caption: String?

    enum CodingKeys: String, CodingKey {
        case id
        case photoType = "photo_type"
        case caption
    }
}

struct FilingProofResponse: Decodable {
    let success: Bool?
    let filedWithProof: Bool?
    let caseDetail: CaseDetail?

    enum CodingKeys: String, CodingKey {
        case success
        case filedWithProof = "filed_with_proof"
        case caseDetail = "case"
    }
}

struct OutcomeResponse: Decodable {
    let success: Bool?
    let outcome: String?
    let final: Bool?
    let filingStatus: String?
    let assessmentReduction: Double?
    let savings: Double?

    enum CodingKeys: String, CodingKey {
        case success, outcome, final, savings
        case filingStatus = "filing_status"
        case assessmentReduction = "assessment_reduction"
    }
}

struct APIErrorBody: Decodable {
    let error: String?
}

enum PhotoKind: String, CaseIterable, Identifiable {
    case taxBill
    case exteriorFront = "exterior_front"
    case exteriorRear = "exterior_rear"
    case roofCondition = "roof_condition"
    case foundationVisible = "foundation_visible"
    case deferredMaintenance = "deferred_maintenance"
    case interiorMain = "interior_main"
    case interiorKitchen = "interior_kitchen"
    case interiorBathroom = "interior_bathroom"
    case interiorBasement = "interior_basement"
    case other

    var id: String { rawValue }

    var title: String {
        switch self {
        case .taxBill: return "Tax bill"
        case .exteriorFront: return "Exterior front"
        case .exteriorRear: return "Exterior rear"
        case .roofCondition: return "Roof condition"
        case .foundationVisible: return "Foundation"
        case .deferredMaintenance: return "Deferred maintenance"
        case .interiorMain: return "Interior"
        case .interiorKitchen: return "Kitchen"
        case .interiorBathroom: return "Bathroom"
        case .interiorBasement: return "Basement"
        case .other: return "Other property photo"
        }
    }

    var apiPhotoType: String {
        switch self {
        case .taxBill:
            return "other"
        case .exteriorFront, .exteriorRear, .roofCondition, .foundationVisible,
             .deferredMaintenance, .interiorMain, .interiorKitchen, .interiorBathroom,
             .interiorBasement, .other:
            return rawValue
        }
    }

    var caption: String? {
        switch self {
        case .taxBill:
            return "tax_bill"
        case .exteriorFront, .exteriorRear, .roofCondition, .foundationVisible,
             .deferredMaintenance, .interiorMain, .interiorKitchen, .interiorBathroom,
             .interiorBasement, .other:
            return nil
        }
    }
}

enum FilingMethodOption: String, CaseIterable, Identifiable {
    case online
    case email
    case mail
    case inPerson = "in_person"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .online: return "Online portal"
        case .email: return "Email"
        case .mail: return "Mail"
        case .inPerson: return "In person"
        }
    }
}

enum OutcomeOption: String, CaseIterable, Identifiable {
    case won
    case lost
    case pending
    case withdrew
    case didntFile = "didnt_file"

    var id: String { rawValue }

    var title: String {
        switch self {
        case .won: return "Won"
        case .lost: return "Lost"
        case .pending: return "Pending"
        case .withdrew: return "Withdrew"
        case .didntFile: return "Did not file"
        }
    }
}
