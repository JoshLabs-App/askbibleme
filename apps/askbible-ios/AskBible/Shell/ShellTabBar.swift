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

/// D-355 中性底栏槽位模型（支持 1–7 栏；顺序、图标、名称、模式与交互行为全部由 `api-static/shell-tabs.json` 热更配置驱动，缺省回退默认值）。
struct ShellSlotSpec: Codable, Identifiable, Equatable {
    let slot: Int
    let id: String
    let mode: String
    let route: String?
    let dock: String
    let reselect: String
    let allowPureHide: Bool
    let iconCodepoint: String?
    let label: [String: String]?

    init(
        slot: Int,
        id: String,
        mode: String = "web",
        route: String? = nil,
        dock: String = "playing-only",
        reselect: String = "none",
        allowPureHide: Bool = false,
        iconCodepoint: String? = nil,
        label: [String: String]? = nil
    ) {
        self.slot = slot
        self.id = id
        self.mode = mode
        self.route = route
        self.dock = dock
        self.reselect = reselect
        self.allowPureHide = allowPureHide
        self.iconCodepoint = iconCodepoint
        self.label = label
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        self.slot = (try? c.decode(Int.self, forKey: .slot)) ?? 0
        self.id = (try? c.decode(String.self, forKey: .id)) ?? ""
        self.mode = (try? c.decode(String.self, forKey: .mode)) ?? "web"
        self.route = try? c.decode(String.self, forKey: .route)
        self.dock = (try? c.decode(String.self, forKey: .dock)) ?? "playing-only"
        self.reselect = (try? c.decode(String.self, forKey: .reselect)) ?? "none"
        self.allowPureHide = (try? c.decode(Bool.self, forKey: .allowPureHide)) ?? false
        self.iconCodepoint = try? c.decode(String.self, forKey: .iconCodepoint)
        self.label = try? c.decode([String: String].self, forKey: .label)
    }
}

/// D-355 底栏 1–7 槽位软配置（随 `v4/app-pack` `api-static/shell-tabs.json` 0ms 热更，无需发版即可增删、调序、改名、换图标或改目标页/外链）。
struct ShellTabsConfig: Codable {
    static let maxSupportedSlots = 7

    struct TabOverride: Codable {
        let route: String?
        let label: [String: String]?
        let iconCodepoint: String?
    }

    let schemaVersion: Int?
    let maxSlots: Int?
    let showLabel: Bool?
    let slots: [ShellSlotSpec]?
    let tabs: [String: TabOverride]?

    static let defaultSlots: [ShellSlotSpec] = [
        ShellSlotSpec(slot: 1, id: "home", mode: "native-home", dock: "playing-only", reselect: "none", allowPureHide: false, iconCodepoint: "e88a", label: ["zh-CN": "首页", "zh-TW": "首頁", "en": "Home"]),
        ShellSlotSpec(slot: 2, id: "panorama", mode: "native-map", route: "/panorama", dock: "scripture", reselect: "none", allowPureHide: false, iconCodepoint: "e55b", label: ["zh-CN": "地图", "zh-TW": "地圖", "en": "Atlas"]),
        ShellSlotSpec(slot: 3, id: "plan", mode: "web", route: "/plan", dock: "plan", reselect: "none", allowPureHide: false, iconCodepoint: "e8df", label: ["zh-CN": "今日", "zh-TW": "今日", "en": "Today"]),
        ShellSlotSpec(slot: 4, id: "read", mode: "web", route: "/read/{book}/{chapter}", dock: "scripture", reselect: "catalog", allowPureHide: true, iconCodepoint: "ea19", label: ["zh-CN": "圣经", "zh-TW": "聖經", "en": "Bible"]),
        ShellSlotSpec(slot: 5, id: "explore", mode: "web", route: "/explore", dock: "playing-only", reselect: "none", allowPureHide: false, iconCodepoint: "e87a", label: ["zh-CN": "探索", "zh-TW": "探索", "en": "Explore"]),
    ]

    static let empty = ShellTabsConfig(schemaVersion: 2, maxSlots: maxSupportedSlots, showLabel: false, slots: defaultSlots, tabs: nil)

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

    func resolvedSlots() -> [ShellSlotSpec] {
        let cap = max(1, min(Self.maxSupportedSlots, maxSlots ?? Self.maxSupportedSlots))
        if let rawSlots = slots, !rawSlots.isEmpty {
            let valid = rawSlots.filter { !$0.id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            if !valid.isEmpty {
                let sorted = valid.sorted { a, b in
                    (a.slot > 0 ? a.slot : 99) < (b.slot > 0 ? b.slot : 99)
                }
                return Array(sorted.prefix(cap))
            }
        }
        if let tabs, !tabs.isEmpty {
            return Array(Self.defaultSlots.map { def in
                guard let over = tabs[def.id] else { return def }
                return ShellSlotSpec(
                    slot: def.slot,
                    id: def.id,
                    mode: def.mode,
                    route: over.route ?? def.route,
                    dock: def.dock,
                    reselect: def.reselect,
                    allowPureHide: def.allowPureHide,
                    iconCodepoint: over.iconCodepoint ?? def.iconCodepoint,
                    label: over.label ?? def.label
                )
            }.prefix(cap))
        }
        return Array(Self.defaultSlots.prefix(cap))
    }

    func slot(forId id: String) -> ShellSlotSpec? {
        let list = resolvedSlots()
        return list.first(where: { $0.id == id })
    }

    func firstSlot(mode: String) -> ShellSlotSpec? {
        resolvedSlots().first(where: { $0.mode == mode })
    }

    func firstSlot(dock: String) -> ShellSlotSpec? {
        resolvedSlots().first(where: { $0.dock == dock })
    }

    func glyph(for slot: ShellSlotSpec) -> String {
        if let hex = slot.iconCodepoint?.trimmingCharacters(in: .whitespacesAndNewlines),
           !hex.isEmpty,
           let code = UInt32(hex, radix: 16),
           let scalar = UnicodeScalar(code) {
            return String(scalar)
        }
        if let legacy = ShellTab(rawValue: slot.id) { return legacy.glyph }
        return MI.explore
    }

    func label(for slot: ShellSlotSpec, locale: AppLocale) -> String {
        if let map = slot.label {
            if let hit = map[locale.rawValue]?.trimmingCharacters(in: .whitespacesAndNewlines), !hit.isEmpty {
                return hit
            }
            if locale == .zhTW, let hit = map["zh-CN"]?.trimmingCharacters(in: .whitespacesAndNewlines), !hit.isEmpty {
                return hit
            }
        }
        if let legacy = ShellTab(rawValue: slot.id) { return legacy.label(locale) }
        return slot.id
    }

    func resolvedRoute(for slot: ShellSlotSpec, bookId: String, chapter: Int) -> String? {
        guard let raw = slot.route?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("/") else {
            return nil
        }
        return raw
            .replacingOccurrences(of: "{book}", with: bookId)
            .replacingOccurrences(of: "{chapter}", with: String(max(1, chapter)))
    }

    func externalURL(for slot: ShellSlotSpec) -> URL? {
        guard let raw = slot.route?.trimmingCharacters(in: .whitespacesAndNewlines),
              raw.hasPrefix("https://") || raw.hasPrefix("http://") else {
            return nil
        }
        return URL(string: raw)
    }
}

/// 中性 1–7 栏羊皮纸胶囊底栏（由 `ShellTabsConfig.slots` 属性驱动，彻底不写死业务语义）。
struct ShellTabBar: View {
    @Environment(\.parchment) private var theme
    let slots: [ShellSlotSpec]
    let selectedSlotId: String
    var locale: AppLocale = .zhCN
    var showLabel: Bool = false
    var config: ShellTabsConfig = .empty
    var onSelectSlot: (ShellSlotSpec) -> Void = { _ in }

    var body: some View {
        let count = max(1, slots.count)
        let iconSize: CGFloat = count >= 7 ? 21 : (count == 6 ? 23 : (showLabel ? 22 : 27))
        let spacing: CGFloat = count >= 6 ? 2 : 4
        HStack(spacing: spacing) {
            ForEach(slots) { slot in
                tabPill(slot, active: selectedSlotId == slot.id, iconSize: iconSize) {
                    if let url = config.externalURL(for: slot) {
                        UIApplication.shared.open(url)
                    } else {
                        onSelectSlot(slot)
                    }
                }
            }
        }
        .padding(.horizontal, count >= 6 ? 4 : 6)
        .padding(.vertical, 4)
        .frame(maxWidth: 420)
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
        .padding(.horizontal, count >= 6 ? 10 : 14)
        .frame(maxWidth: .infinity)
    }

    private func tabPill(_ slot: ShellSlotSpec, active: Bool, iconSize: CGFloat, action: @escaping () -> Void) -> some View {
        let activeColor = theme.isDark ? Brand.logo : Color(red: 181 / 255, green: 93 / 255, blue: 8 / 255)
        let inactiveColor = theme.ink.opacity(0.76)
        let tint = active ? activeColor : inactiveColor
        let title = config.label(for: slot, locale: locale)
        return Button(action: action) {
            VStack(spacing: 1) {
                MaterialIcon(glyph: config.glyph(for: slot), size: iconSize, color: tint)
                if showLabel {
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
    let slots: [ShellSlotSpec]
    let selectedSlotId: String
    var locale: AppLocale
    var showLabel: Bool = false
    var config: ShellTabsConfig = .empty
    var dockActive: Bool = false
    var showTabBar: Bool = true
    var homeBarHidden: Bool = false
    var onWakeHomeChrome: () -> Void = {}
    var onSelectSlot: (ShellSlotSpec) -> Void = { _ in }
    @ViewBuilder var screen: (String) -> Screen
    @ViewBuilder var dock: () -> Dock

    var body: some View {
        GeometryReader { geo in
            let bottomPad = max(geo.safeAreaInsets.bottom, ShellMetrics.tabBarMinBottomInset)
            let topPad = max(geo.safeAreaInsets.top, 44)
            ZStack(alignment: .bottom) {
                screen(selectedSlotId)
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
                                slots: slots,
                                selectedSlotId: selectedSlotId,
                                locale: locale,
                                showLabel: showLabel,
                                config: config,
                                onSelectSlot: onSelectSlot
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
