import Foundation

enum AppConfig {
    private static let apiOverrideKey = "resourceful.apiBaseURL"
    private static let supabaseURLOverrideKey = "resourceful.supabaseURL"
    private static let supabaseAnonOverrideKey = "resourceful.supabaseAnonKey"

    static var apiBaseURL: URL {
        if let override = UserDefaults.standard.string(forKey: apiOverrideKey),
           let url = URL(string: override),
           !override.isEmpty {
            return url
        }
        let plist = Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_API_BASE_URL") as? String
        return URL(string: plist ?? "") ?? URL(string: "http://127.0.0.1:3000")!
    }

    static var supabaseURL: URL? {
        let value = firstNonEmpty(
            UserDefaults.standard.string(forKey: supabaseURLOverrideKey),
            Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_SUPABASE_URL") as? String
        )
        return value.flatMap(URL.init(string:))
    }

    static var supabaseAnonKey: String? {
        firstNonEmpty(
            UserDefaults.standard.string(forKey: supabaseAnonOverrideKey),
            Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_SUPABASE_ANON_KEY") as? String
        )
    }

    static var isAuthConfigured: Bool {
        supabaseURL != nil && !(supabaseAnonKey ?? "").isEmpty
    }

    static func saveOverrides(apiBaseURL: String, supabaseURL: String, supabaseAnonKey: String) {
        UserDefaults.standard.set(apiBaseURL.trimmingCharacters(in: .whitespacesAndNewlines), forKey: apiOverrideKey)
        UserDefaults.standard.set(supabaseURL.trimmingCharacters(in: .whitespacesAndNewlines), forKey: supabaseURLOverrideKey)
        UserDefaults.standard.set(supabaseAnonKey.trimmingCharacters(in: .whitespacesAndNewlines), forKey: supabaseAnonOverrideKey)
    }

    static var currentAPIBaseURLString: String {
        UserDefaults.standard.string(forKey: apiOverrideKey)?.nilIfEmpty
            ?? (Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_API_BASE_URL") as? String)
            ?? "http://127.0.0.1:3000"
    }

    static var currentSupabaseURLString: String {
        UserDefaults.standard.string(forKey: supabaseURLOverrideKey)?.nilIfEmpty
            ?? (Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_SUPABASE_URL") as? String)
            ?? ""
    }

    static var currentSupabaseAnonKeyString: String {
        UserDefaults.standard.string(forKey: supabaseAnonOverrideKey)?.nilIfEmpty
            ?? (Bundle.main.object(forInfoDictionaryKey: "RESOURCEFUL_SUPABASE_ANON_KEY") as? String)
            ?? ""
    }

    private static func firstNonEmpty(_ values: String?...) -> String? {
        for value in values {
            if let trimmed = value?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty {
                return trimmed
            }
        }
        return nil
    }
}

private extension String {
    var nilIfEmpty: String? {
        let trimmed = trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }
}
