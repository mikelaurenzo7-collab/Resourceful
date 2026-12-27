import Foundation

enum APIError: LocalizedError {
    case unauthenticated
    case message(String)
    case unexpected

    var errorDescription: String? {
        switch self {
        case .unauthenticated:
            return "Sign in to continue."
        case .message(let message):
            return message
        case .unexpected:
            return "The case API returned an unexpected response."
        }
    }
}

@MainActor
final class AppAPIClient {
    private let authStore: AuthStore
    private let decoder = JSONDecoder()
    private let session = URLSession.shared

    init(authStore: AuthStore) {
        self.authStore = authStore
    }

    func fetchSession() async throws -> SessionResponse {
        try await get("/api/app/v1/session")
    }

    func listCases() async throws -> [CaseSummary] {
        let response: CaseListResponse = try await get("/api/app/v1/cases")
        return response.cases
    }

    func fetchCase(id: String) async throws -> CaseDetail {
        let response: CaseDetailResponse = try await get("/api/app/v1/cases/\(id)")
        return response.caseDetail
    }

    func fetchNextAction(id: String) async throws -> NextActionResponse {
        try await get("/api/app/v1/cases/\(id)/next-action")
    }

    func uploadPhoto(caseId: String, imageData: Data, kind: PhotoKind) async throws -> UploadedPhoto {
        var fields: [MultipartField] = [
            .file(name: "file", filename: "capture.jpg", mimeType: "image/jpeg", data: imageData),
            .text(name: "photo_type", value: kind.apiPhotoType),
            .text(name: "sort_order", value: "0"),
        ]
        if let caption = kind.caption {
            fields.append(.text(name: "caption", value: caption))
        }
        let response: PhotoUploadResponse = try await postMultipart("/api/app/v1/cases/\(caseId)/photos", fields: fields)
        return response.photo
    }

    func recordFilingProof(
        caseId: String,
        filedAt: String,
        filingMethod: String,
        confirmationNumber: String?,
        receiptJPEG: Data?
    ) async throws -> FilingProofResponse {
        if let receiptJPEG {
            var fields: [MultipartField] = [
                .text(name: "filed_at", value: filedAt),
                .text(name: "filing_method", value: filingMethod),
                .file(name: "receipt", filename: "receipt.jpg", mimeType: "image/jpeg", data: receiptJPEG),
            ]
            if let confirmationNumber, !confirmationNumber.isEmpty {
                fields.append(.text(name: "confirmation_number", value: confirmationNumber))
            }
            return try await postMultipart("/api/app/v1/cases/\(caseId)/filing-proof", fields: fields)
        }

        var body: [String: String] = [
            "filed_at": filedAt,
            "filing_method": filingMethod,
        ]
        if let confirmationNumber, !confirmationNumber.isEmpty {
            body["confirmation_number"] = confirmationNumber
        }
        return try await postJSON("/api/app/v1/cases/\(caseId)/filing-proof", body: body)
    }

    func recordOutcome(
        caseId: String,
        outcome: String,
        newAssessedValue: Double?,
        notes: String?
    ) async throws -> OutcomeResponse {
        var body: [String: Any] = ["outcome": outcome]
        if let newAssessedValue {
            body["new_assessed_value"] = newAssessedValue
        }
        if let notes, !notes.isEmpty {
            body["notes"] = notes
        }
        return try await postJSON("/api/app/v1/cases/\(caseId)/outcome", body: body)
    }

    private func get<T: Decodable>(_ path: String) async throws -> T {
        try await send(path: path, method: "GET", body: nil, contentType: nil)
    }

    private func postJSON<T: Decodable>(_ path: String, body: Any) async throws -> T {
        let data = try JSONSerialization.data(withJSONObject: body)
        return try await send(path: path, method: "POST", body: data, contentType: "application/json")
    }

    private func postMultipart<T: Decodable>(_ path: String, fields: [MultipartField]) async throws -> T {
        let boundary = "ResourcefulBoundary\(UUID().uuidString)"
        let data = MultipartField.encode(fields, boundary: boundary)
        return try await send(
            path: path,
            method: "POST",
            body: data,
            contentType: "multipart/form-data; boundary=\(boundary)"
        )
    }

    private func send<T: Decodable>(
        path: String,
        method: String,
        body: Data?,
        contentType: String?,
        didRefresh: Bool = false
    ) async throws -> T {
        let token = try await authStore.accessToken()
        var request = URLRequest(url: url(for: path))
        request.httpMethod = method
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let contentType {
            request.setValue(contentType, forHTTPHeaderField: "Content-Type")
        }
        request.httpBody = body

        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIError.unexpected
        }

        if http.statusCode == 401, !didRefresh {
            try await authStore.refreshAfterUnauthorized()
            return try await send(path: path, method: method, body: body, contentType: contentType, didRefresh: true)
        }

        guard (200 ..< 300).contains(http.statusCode) else {
            if let payload = try? decoder.decode(APIErrorBody.self, from: data), let message = payload.error {
                throw APIError.message(message)
            }
            throw APIError.message("Request failed (\(http.statusCode)).")
        }

        do {
            return try decoder.decode(T.self, from: data)
        } catch {
            throw APIError.unexpected
        }
    }

    private func url(for path: String) -> URL {
        let base = AppConfig.apiBaseURL.absoluteString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let suffix = path.hasPrefix("/") ? path : "/\(path)"
        return URL(string: base + suffix)!
    }
}

enum MultipartField {
    case text(name: String, value: String)
    case file(name: String, filename: String, mimeType: String, data: Data)

    static func encode(_ fields: [MultipartField], boundary: String) -> Data {
        var data = Data()
        for field in fields {
            data.append("--\(boundary)\r\n")
            switch field {
            case .text(let name, let value):
                data.append("Content-Disposition: form-data; name=\"\(name)\"\r\n\r\n")
                data.append("\(value)\r\n")
            case .file(let name, let filename, let mimeType, let fileData):
                data.append("Content-Disposition: form-data; name=\"\(name)\"; filename=\"\(filename)\"\r\n")
                data.append("Content-Type: \(mimeType)\r\n\r\n")
                data.append(fileData)
                data.append("\r\n")
            }
        }
        data.append("--\(boundary)--\r\n")
        return data
    }
}

private extension Data {
    mutating func append(_ string: String) {
        if let encoded = string.data(using: .utf8) {
            append(encoded)
        }
    }
}
