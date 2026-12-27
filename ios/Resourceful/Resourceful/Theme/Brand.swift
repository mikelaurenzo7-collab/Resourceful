import SwiftUI

enum Brand {
    static let navy = Color(red: 26 / 255, green: 39 / 255, blue: 68 / 255)
    static let navyDeep = Color(red: 15 / 255, green: 20 / 255, blue: 25 / 255)
    static let navyLight = Color(red: 30 / 255, green: 48 / 255, blue: 85 / 255)
    static let gold = Color(red: 212 / 255, green: 168 / 255, blue: 71 / 255)
    static let goldLight = Color(red: 232 / 255, green: 200 / 255, blue: 118 / 255)
    static let cream = Color(red: 245 / 255, green: 240 / 255, blue: 232 / 255)
    static let creamLight = Color(red: 250 / 255, green: 248 / 255, blue: 244 / 255)
}

struct BrandCard<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Brand.navyLight.opacity(0.55))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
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
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .disabled(isDisabled || isBusy)
    }
}
