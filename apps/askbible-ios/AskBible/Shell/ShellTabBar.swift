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

/// 五栏对称羊皮纸胶囊底栏：首页 · 全景 · 今日 · 圣经 · 探索（全端对齐）。
struct ShellTabBar: View {
    @Environment(\.parchment) private var theme
    @Binding var selection: ShellTab
    var locale: AppLocale = .zhCN
    var onCenterTap: () -> Void = {}
    var onReselectRead: () -> Void = {}

    var body: some View {
        HStack(spacing: 4) {
            tabPill(.home, active: selection == .home || selection == .music) { selection = .home }
            tabPill(.panorama, active: selection == .panorama) { selection = .panorama }
            tabPill(.plan, active: selection == .plan) { onCenterTap() }
            tabPill(.read, active: selection == .read) {
                if selection == .read {
                    onReselectRead()
                } else {
                    selection = .read
                }
            }
            tabPill(.explore, active: selection == .explore) { selection = .explore }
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

    private func tabPill(_ tab: ShellTab, active: Bool, action: @escaping () -> Void) -> some View {
        let activeColor = theme.isDark ? Brand.logo : Color(red: 181 / 255, green: 93 / 255, blue: 8 / 255)
        let inactiveColor = theme.ink.opacity(0.76)
        return Button(action: action) {
            MaterialIcon(glyph: tab.glyph, size: 27, color: active ? activeColor : inactiveColor)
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
        .accessibilityLabel(tab.label(locale))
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
