import Foundation

struct StoredSession: Codable {
    var accessToken: String
    var refreshToken: String
    var expiresAt: Date?
    var email: String?
    var userId: String?
}

@MainActor
final class AuthStore: ObservableObject {
    @Published private(set) var session: StoredSession?
    @Published private(set) var isRestoring = true
    @Published var lastError: String?

    private let decoder = JSONDecoder()
    private let encoder = JSONEncoder()

    var isSignedIn: Bool { session != nil }

    init() {
        restore()
    }

    func restore() {
        defer { isRestoring = false }
        guard let data = KeychainStore.load() else {
            session = nil
            return
        }
        session = try? decoder.decode(StoredSession.self, from: data)
    }

    func signIn(email: String, password: String) async {
        lastError = nil
        do {
            let stored = try await requestPasswordGrant(email: email, password: password)
            try persist(stored)
            session = stored
        } catch {
            lastError = error.localizedDescription
        }
    }

    func signOut() {
        try? KeychainStore.delete()
        session = nil
        lastError = nil
    }

    func accessToken() async throws -> String {
        guard var current = session else {
            throw APIError.unauthenticated
        }
        if let expiresAt = current.expiresAt, expiresAt.timeIntervalSinceNow < 60 {
            current = try await refresh(current)
        }
        return current.accessToken
    }

    func refreshAfterUnauthorized() async throws {
        guard let current = session else {
            throw APIError.unauthenticated
        }
        let refreshed = try await refresh(current)
        session = refreshed
    }

    private func persist(_ stored: StoredSession) throws {
        let data = try encoder.encode(stored)
        try KeychainStore.save(data)
    }

    private func refresh(_ current: StoredSession) async throws -> StoredSession {
        guard let supabaseURL = AppConfig.supabaseURL, let anonKey = AppConfig.supabaseAnonKey else {
            throw AuthError.notConfigured
        }

        var request = URLRequest(url: supabaseURL.appending(path: "auth/v1/token").appending(queryItems: [
            URLQueryItem(name: "grant_type", value: "refresh_token"),
        ]))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(["refresh_token": current.refreshToken])

        let (data, response) = try await URLSession.shared.data(for: request)
        try throwIfAuthFailed(data: data, response: response)
        let stored = try decodeSession(data, fallbackEmail: current.email)
        try persist(stored)
        session = stored
        return stored
    }

    private func requestPasswordGrant(email: String, password: String) async throws -> StoredSession {
        guard let supabaseURL = AppConfig.supabaseURL, let anonKey = AppConfig.supabaseAnonKey else {
            throw AuthError.notConfigured
        }

        var request = URLRequest(url: supabaseURL.appending(path: "auth/v1/token").appending(queryItems: [
            URLQueryItem(name: "grant_type", value: "password"),
        ]))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue(anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(anonKey)", forHTTPHeaderField: "Authorization")
        request.httpBody = try JSONEncoder().encode(["email": email, "password": password])

        let (data, response) = try await URLSession.shared.data(for: request)
        try throwIfAuthFailed(data: data, response: response)
        return try decodeSession(data, fallbackEmail: email)
    }

    private func decodeSession(_ data: Data, fallbackEmail: String?) throws -> StoredSession {
        let payload = try decoder.decode(SupabaseTokenResponse.self, from: data)
        let expiresAt = payload.expiresIn.map { Date().addingTimeInterval(TimeInterval($0)) }
        return StoredSession(
            accessToken: payload.accessToken,
            refreshToken: payload.refreshToken,
            expiresAt: expiresAt,
            email: payload.user?.email ?? fallbackEmail,
            userId: payload.user?.id
        )
    }

    private func throwIfAuthFailed(data: Data, response: URLResponse) throws {
        guard let http = response as? HTTPURLResponse else {
            throw AuthError.unexpected
        }
        guard (200 ..< 300).contains(http.statusCode) else {
            if let payload = try? decoder.decode(SupabaseErrorResponse.self, from: data) {
                let message = payload.errorDescription ?? payload.msg ?? payload.error ?? ""
                if message.localizedCaseInsensitiveContains("invalid login") {
                    throw AuthError.invalidCredentials
                }
                if message.localizedCaseInsensitiveContains("email not confirmed") {
                    throw AuthError.emailNotConfirmed
                }
            }
            throw AuthError.signInFailed
        }
    }
}

private struct SupabaseTokenResponse: Decodable {
    let accessToken: String
    let refreshToken: String
    let expiresIn: Int?
    let user: SupabaseUser?

    enum CodingKeys: String, CodingKey {
        case accessToken = "access_token"
        case refreshToken = "refresh_token"
        case expiresIn = "expires_in"
        case user
    }
}

private struct SupabaseUser: Decodable {
    let id: String
    let email: String?
}

private struct SupabaseErrorResponse: Decodable {
    let error: String?
    let errorDescription: String?
    let msg: String?

    enum CodingKeys: String, CodingKey {
        case error
        case errorDescription = "error_description"
        case msg
    }
}

enum AuthError: LocalizedError {
    case notConfigured
    case invalidCredentials
    case emailNotConfirmed
    case signInFailed
    case unexpected

    var errorDescription: String? {
        switch self {
        case .notConfigured:
            return "Add the Resourceful Supabase URL and anon key in Settings before signing in."
        case .invalidCredentials:
            return "Invalid email or password. Please try again."
        case .emailNotConfirmed:
            return "Please check your email and confirm your account before signing in."
        case .signInFailed:
            return "Unable to sign in. Please check your credentials and try again."
        case .unexpected:
            return "Unable to reach the sign-in service."
        }
    }
}
