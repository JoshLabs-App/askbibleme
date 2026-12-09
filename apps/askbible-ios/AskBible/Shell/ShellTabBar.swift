import SwiftUI

enum ShellTab: String, CaseIterable, Identifiable {
    case home, panorama, music, plan, read, explore
    var id: String { rawValue }

    /// 底栏图标：与网页 `lib/shell/shell-chrome-icons.ts`、安卓 `ui/ShellTabBar.kt` 同一套 Material 字形（D-284，原 SF Symbols 已弃用）
    var glyph: String {
        switch self {
        case .panorama: return MI.map
        case .home: return MI.home
        case .music: return MI.musicNote
        case .plan: return MI.today
        case .read: return MI.menuBook
        case .explore: return MI.explore
        }
    }


    func label(_ locale: AppLocale) -> String {
        switch (self, locale) {
        case (.home, .en): return "Home"
        case (.home, .zhTW): return "首頁"
        case (.home, _): return "首页"
        case (.panorama, .en): return "Atlas"
        case (.panorama, _): return "地图"
        case (.music, .en): return "Music"
        case (.music, .zhTW): return "音樂"
        case (.music, _): return "音乐"
        case (.plan, .en): return "Today"
        case (.plan, _): return "今日"
        case (.read, .en): return "Bible"
        case (.read, .zhTW): return "聖經"
        case (.read, _): return "圣经"
        case (.explore, .en): return "Explore"
        case (.explore, .zhTW): return "探索"
        case (.explore, _): return "探索"
        }
    }
}

/// D-355 底栏 5 槽位软配置（随 `v4/app-pack` `api-static/shell-tabs.json` 0ms 热更，无需发版即可改名、换图标或改目标页/外链）。
struct ShellTabsConfig: Codable {
    struct TabOverride: Codable {
        let route: String?
        let label: [String: String]?
        let iconCodepoint: String?
    }

    let schemaVersion: Int?
    let showLabel: Bool?
    let tabs: [String: TabOverride]?

    static let empty = ShellTabsConfig(schemaVersion: 1, showLabel: false, tabs: [:])

    private static let cacheLock = NSLock()
    private static var cachedBundleId: String?
    private static var cachedConfig: ShellTabsConfig = .empty

    static func current(store: AppPackStore = .shared) -> ShellTabsConfig {
        let bundleId = store.status().activeBundleId ?? "builtin"
        cacheLock.lock()
        if cachedBundleId == bundleId {
            let hit = cachedConfig
            cacheLock.unlock()
            return hit
        }
        cacheLock.unlock()

        let parsed: ShellTabsConfig
        if let res = store.resolveFile(relativePath: "api-static/shell-tabs.json"),
           let decoded = try? JSONDecoder().decode(ShellTabsConfig.self, from: res.data) {
            parsed = decoded
        } else {
            parsed = .empty
        }

        cacheLock.lock()
        cachedBundleId = bundleId
        cachedConfig = parsed
        cacheLock.unlock()
        return parsed
    }

    private func entry(for tab: ShellTab) -> TabOverride? {
        tabs?[tab.rawValue]
    }

    func glyph(for tab: ShellTab) -> String {
        guard let hex = entry(for: tab)?.iconCodepoint?.trimmingCharacters(in: .whitespacesAndNewlines),
              !hex.isEmpty,
              let code = UInt32(hex, radix: 16),
              let scalar = UnicodeScalar(code) else {
            return tab.glyph
        }
        return String(scalar)
    }

    func label(for tab: ShellTab, locale: AppLocale) -> String {
        if let map = entry(for: tab)?.label {
            if let hit = map[locale.rawValue]?.trimmingCharacters(in: .whitespacesAndNewlines), !hit.isEmpty {
                return hit
            }
            if locale == .zhTW, let hit = map["zh-CN"]?.trimmingCharacters(in: .whitespacesAndNewlines), !hit.isEmpty {
                return hit
            }
        }
        return tab.label(locale)
    }

    func resolvedRoute(for tab: ShellTab, bookId: String, chapter: Int) -> String? {
        guard let raw = entry(for: tab)?.route?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("/") else {
            return nil
        }
        return raw
            .replacingOccurrences(of: "{book}", with: bookId)
            .replacingOccurrences(of: "{chapter}", with: String(max(1, chapter)))
    }

    func externalURL(for tab: ShellTab) -> URL? {
        guard let raw = entry(for: tab)?.route?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("https://") || raw.hasPrefix("http://") else {
            return nil
        }
        return URL(string: raw)
    }
}

/// 五栏对称羊皮纸胶囊底栏：首页 · 全景 · 今日 · 圣经 · 探索（全端对齐）。
struct ShellTabBar: View {
    @Environment(\.parchment) private var theme
    @Binding var selection: ShellTab
    var locale: AppLocale = .zhCN
    var onCenterTap: () -> Void = {}
    var onReselectRead: () -> Void = {}

    private func selectOrOpen(_ tab: ShellTab, config: ShellTabsConfig, fallback: () -> Void) {
        if let url = config.externalURL(for: tab) {
            UIApplication.shared.open(url)
        } else {
            fallback()
        }
    }

    var body: some View {
        let config = ShellTabsConfig.current()
        HStack(spacing: 4) {
            tabPill(.home, config: config, active: selection == .home || selection == .music) {
                selection = .home
            }
            tabPill(.panorama, config: config, active: selection == .panorama) {
                selectOrOpen(.panorama, config: config) { selection = .panorama }
            }
            tabPill(.plan, config: config, active: selection == .plan) {
                selectOrOpen(.plan, config: config) { onCenterTap() }
            }
            tabPill(.read, config: config, active: selection == .read) {
                selectOrOpen(.read, config: config) {
                    if selection == .read {
                        onReselectRead()
                    } else {
                        selection = .read
                    }
                }
            }
            tabPill(.explore, config: config, active: selection == .explore) {
                selectOrOpen(.explore, config: config) { selection = .explore }
            }
        }
        .padding(.horizontal, 6)
        .padding(.vertical, 4)
        .frame(maxWidth: 400)
        .background(
            Capsule()
                .fill(theme.isDark
                      ? Color(red: 34 / 255, green: 28 / 255, blue: 22 / 255)
                      : Color(red: 238 / 255, green: 227 / 255, blue: 208 / 255))
        )
        .overlay(
            Capsule()
                .strokeBorder(theme.border, lineWidth: 0.75)
        )
        .shadow(color: .black.opacity(0.14), radius: 10, x: 0, y: 4)
        .padding(.horizontal, 14)
        .frame(maxWidth: .infinity)
    }

    private func tabPill(_ tab: ShellTab, config: ShellTabsConfig, active: Bool, action: @escaping () -> Void) -> some View {
        let activeColor = theme.isDark ? Brand.logo : Color(red: 181 / 255, green: 93 / 255, blue: 8 / 255)
        let inactiveColor = theme.ink.opacity(0.76)
        let tint = active ? activeColor : inactiveColor
        let title = config.label(for: tab, locale: locale)
        let showTitle = config.showLabel == true
        return Button(action: action) {
            VStack(spacing: 1) {
                MaterialIcon(glyph: config.glyph(for: tab), size: showTitle ? 22 : 27, color: tint)
                if showTitle {
                    Text(title)
                        .font(.system(size: 10, weight: active ? .semibold : .medium))
                        .foregroundStyle(tint)
                        .lineLimit(1)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 50)
            .background {
                if active {
                    Capsule()
                        .fill(activeColor.opacity(0.16))
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
        .accessibilityAddTraits(active ? .isSelected : [])
    }
}

private struct NativeSafeTopInsetKey: EnvironmentKey {
    static let defaultValue: CGFloat = 50
}

extension EnvironmentValues {
    var nativeSafeTopInset: CGFloat {
        get { self[NativeSafeTopInsetKey.self] }
        set { self[NativeSafeTopInsetKey.self] = newValue }
    }
}

struct AskTabShell<Screen: View, Dock: View>: View {
    @Environment(\.parchment) private var theme
    @Binding var selection: ShellTab
    var locale: AppLocale
    var dockActive: Bool = false
    var showTabBar: Bool = true
    var homeBarHidden: Bool = false
    var onWakeHomeChrome: () -> Void = {}
    var onEnterPlan: () -> Void = {}
    var onReselectRead: () -> Void = {}
    @ViewBuilder var screen: (ShellTab) -> Screen
    @ViewBuilder var dock: () -> Dock

    var body: some View {
        GeometryReader { geo in
            let bottomPad = max(geo.safeAreaInsets.bottom, ShellMetrics.tabBarMinBottomInset)
            let topPad = max(geo.safeAreaInsets.top, 44)
            ZStack(alignment: .bottom) {
                screen(selection)
                    .environment(\.nativeSafeTopInset, topPad)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                if showTabBar {
                    VStack(spacing: 0) {
                        if dockActive {
                            dock()
                            Spacer().frame(height: ShellMetrics.tabBarDockGap)
                        }
                        ZStack {
                            ShellTabBar(
                                selection: $selection,
                                locale: locale,
                                onCenterTap: onEnterPlan,
                                onReselectRead: onReselectRead
                            )
                            .frame(height: ShellMetrics.tabRowHeight)
                            .opacity(homeBarHidden ? 0 : 1)
                            .animation(.easeInOut(duration: 0.3), value: homeBarHidden)

                            if homeBarHidden {
                                Color.clear
                                    .frame(height: ShellMetrics.tabRowHeight)
                                    .contentShape(Rectangle())
                                    .onTapGesture(perform: onWakeHomeChrome)
                            }
                        }
                        .padding(.bottom, bottomPad)
                    }
                    .frame(maxWidth: .infinity)
                    // 实测悬浮栏顶边到屏幕最底的距离（含安全区），推给网页统一避让，不再各处写死
                    .background(
                        GeometryReader { g in
                            Color.clear.preference(
                                key: ShellChromeBottomKey.self,
                                value: max(0, geo.frame(in: .global).maxY + geo.safeAreaInsets.bottom - g.frame(in: .global).minY)
                            )
                        }
                    )
                }
            }
            .ignoresSafeArea(edges: .bottom)
        }
        .background(theme.canvas.ignoresSafeArea())
    }
}

extension View {
    func shellBottomInset(hasDock: Bool = false) -> some View {
        safeAreaInset(edge: .bottom) {
            Color.clear.frame(
                height: ShellMetrics.tabRowHeight + ShellMetrics.tabBarDockGap
                    + (hasDock ? ShellMetrics.dockContentHeight : 0)
            )
        }
    }
}

/// 悬浮栏（播放坞 + 底栏）占掉的屏幕底部高度，含安全区；没有底栏时为 0
struct ShellChromeBottomKey: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}
