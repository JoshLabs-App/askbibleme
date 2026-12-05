import SwiftUI

/// 读经播放坞：100% 对齐安卓 `PlaybackDock.kt`（D-45）。
/// 自带悬浮椭圆胶囊底色，与底栏两个独立胶囊（2026-12-05）。
/// 播放坞只认这几样状态：读经和灵修共用同一个坞（D-309，JOSHUA「播放器用一个」）。
/// rate / loopMode 为 nil 时（灵修）语速、循环两格留空，播放键仍在正中。
struct DockAudio {
    var isPlaying: Bool
    var isLoading: Bool
    var wantsPlayback: Bool
    var currentTime: Double
    var duration: Double
    var errorMessage: String? = nil
    var isPreparingFirstTimeData: Bool = false
    var rate: Float? = nil
    var loopMode: LoopMode? = nil
    var seek: (Double) -> Void
    var toggle: () -> Void
    var cycleRate: () -> Void = {}
    var cycleLoop: () -> Void = {}
    var progress: Double { duration > 0 ? min(max(currentTime / duration, 0), 1) : 0 }
}

extension ChapterAudioPlayer {
    var dockAudio: DockAudio {
        DockAudio(isPlaying: isPlaying, isLoading: isLoading, wantsPlayback: wantsPlayback,
                  currentTime: currentTime, duration: duration, errorMessage: errorMessage,
                  isPreparingFirstTimeData: isPreparingFirstTimeData, rate: rate, loopMode: loopMode,
                  seek: { [weak self] in self?.seek(to: $0) }, toggle: { [weak self] in self?.toggle() },
                  cycleRate: { [weak self] in self?.cycleRate() }, cycleLoop: { [weak self] in self?.cycleLoop() })
    }
}

/// 读经入口：订阅读经播放器，画的是同一个 `PlaybackDockView`
struct PlaybackDock: View {
    @ObservedObject var audio: ChapterAudioPlayer
    var available: Bool = true
    var onSearch: () -> Void = {}
    var onSkipNext: () -> Void = {}
    /// 有值时左键为「上一章」（章页播放坞，JOSHUA 2026-12-02）；否则为搜索
    var onSkipPrev: (() -> Void)? = nil
    var onToggle: (() -> Void)? = nil
    var onOpenCatalog: (() -> Void)? = nil

    var body: some View {
        PlaybackDockView(audio: audio.dockAudio, available: available, onSearch: onSearch,
                         onSkipNext: onSkipNext, onSkipPrev: onSkipPrev, onToggle: onToggle,
                         onOpenCatalog: onOpenCatalog)
    }
}

/// 全 App 唯一的播放坞外观（读经、计划、灵修都画它）
struct PlaybackDockView: View {
    let audio: DockAudio
    var available: Bool = true
    var onSearch: () -> Void = {}
    var onSkipNext: () -> Void = {}
    var onSkipPrev: (() -> Void)? = nil
    var onToggle: (() -> Void)? = nil
    /// 方案 B（D-322）：有值时一行「目录 | 上一 · 播放 · 下一 | 调节」，语速 / 循环收进调节菜单
    var onOpenCatalog: (() -> Void)? = nil
    /// 坞顶一行（灵修：日期 · 篇名 + ×）
    var header: AnyView? = nil

    @Environment(\.parchment) private var theme

    private var elapsed: String { ChapterAudioPlayer.timeLabel(audio.currentTime) }
    private var total: String {
        audio.duration > 0 ? ChapterAudioPlayer.timeLabel(audio.duration) : "\u{2014}:\u{2014}"
    }

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 0) {
                if let header { header }
                if let message = audio.errorMessage {
                    Text(message)
                        .askFont(size: 11)
                        .foregroundStyle(theme.divineSpeech)
                        .lineLimit(1)
                }
                if audio.isPreparingFirstTimeData {
                    let prepLabel: String = {
                        switch AppLocale.current {
                        case .en: return "First-time setup: preparing audio data…"
                        case .zhTW: return "首次準備資料中…"
                        default: return "首次准备资料中…"
                        }
                    }()
                    Text(prepLabel)
                        .askFont(size: 11)
                        .foregroundStyle(theme.muted)
                        .lineLimit(1)
                        .padding(.bottom, 2)
                }
                scrubber
                    .padding(.bottom, ShellMetrics.dockMarginBottom)
                transport
                    .padding(.top, ShellMetrics.dockMarginBottom)
            }
            .padding(.top, ShellMetrics.dockPaddingTop)
            .padding(.horizontal, ShellMetrics.dockPaddingH)
            .padding(.bottom, ShellMetrics.dockMarginBottom)
        }
        // 播放栏与底栏一样做成独立悬浮椭圆胶囊（对齐网页 dbac6bc8）
        .frame(maxWidth: ShellMetrics.dockMaxWidth)
        .background(
            RoundedRectangle(cornerRadius: 30, style: .continuous)
                .fill(theme.isDark
                      ? Color(red: 34 / 255, green: 28 / 255, blue: 22 / 255)
                      : Color(red: 238 / 255, green: 227 / 255, blue: 208 / 255))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 30, style: .continuous)
                .strokeBorder(theme.border, lineWidth: 0.75)
        )
        .shadow(color: .black.opacity(0.14), radius: 10, x: 0, y: 4)
        .padding(.horizontal, 14)
        .frame(maxWidth: .infinity)
    }

    private var scrubber: some View {
        HStack(spacing: ShellMetrics.scrubberTimeGap) {
            timeText(elapsed)
                .frame(minWidth: ShellMetrics.timeLabelMinWidth, alignment: .leading)

            SeekableProgressBar(
                audio: audio,
                trackHeight: 3,
                trackColor: theme.isDark
                    ? Color.white.opacity(0.24)
                    : Color(red: 92 / 255, green: 64 / 255, blue: 48 / 255, opacity: 0.22)
            )

            timeText(total)
                .frame(minWidth: ShellMetrics.timeLabelMinWidth, alignment: .trailing)
        }
        .frame(minHeight: ShellMetrics.scrubberRowHeight)
        .padding(.horizontal, 4)
    }

    private func timeText(_ s: String) -> some View {
        Text(s)
            .askFont(size: ShellMetrics.timeFontSize, weight: .medium)
            .monospacedDigit()
            .foregroundStyle(theme.muted)
    }

    @ViewBuilder private var transport: some View {
        if let onOpenCatalog { transportB(onOpenCatalog) } else { transportA }
    }

    /// 方案 B 传输行（D-322，对齐网页 ReadScripturePlaybackDock onOpenCatalog）
    private func transportB(_ openCatalog: @escaping () -> Void) -> some View {
        HStack(spacing: 0) {
            glyphButton(MI.menuBook, size: ShellMetrics.loopIconSize, frame: ShellMetrics.transportButtonSize, action: openCatalog)
                .frame(maxWidth: .infinity)
            glyphButton(MI.skipPrevious, size: ShellMetrics.skipIconSize, frame: ShellMetrics.transportButtonSize, action: { onSkipPrev?() })
                .disabled(!available || onSkipPrev == nil)
                .opacity(available ? 1 : 0.35)
                .frame(maxWidth: .infinity)
            playButton.frame(maxWidth: .infinity)
            glyphButton(MI.skipNext, size: ShellMetrics.skipIconSize, frame: ShellMetrics.transportButtonSize, action: onSkipNext)
                .disabled(!available)
                .opacity(available ? 1 : 0.35)
                .frame(maxWidth: .infinity)
            Group {
                if audio.rate != nil || audio.loopMode != nil { settingsMenu }
                else { Color.clear.frame(height: ShellMetrics.transportButtonSize) }
            }
            .frame(maxWidth: .infinity)
        }
    }

    /// 调节键：系统小菜单（点别处自动关），倍速 / 重复各一行，点一行轮换（D-322）
    private var settingsMenu: some View {
        let en = AppLocale.current == .en
        let tw = AppLocale.current == .zhTW
        return Menu {
            if let r = audio.rate {
                Button { audio.cycleRate() } label: {
                    Text("\(en ? "Speed" : "倍速")  \(r == r.rounded() ? String(Int(r)) : String(r))×")
                }
            }
            if let m = audio.loopMode {
                let v: String = m.badge == nil ? (en ? "Off" : tw ? "不重複" : "不重复") : m.badge == "1" ? (en ? "Chapter" : "本章") : (en ? "Book" : "本卷")
                Button { audio.cycleLoop() } label: {
                    Text("\(en ? "Repeat" : tw ? "重複" : "重复")  \(v)")
                }
            }
        } label: {
            MaterialIcon(glyph: MI.tune, size: ShellMetrics.loopIconSize, color: theme.ink)
                .frame(width: ShellMetrics.transportButtonSize, height: ShellMetrics.transportButtonSize)
                .contentShape(Rectangle())
        }
        .menuActionDismissBehavior(.disabled)
    }

    /// 五格等宽：播放键永远在正中（原来左右键宽度不同把播放键挤偏）
    private var transportA: some View {
        HStack(spacing: 0) {
            Group {
                if let onSkipPrev {
                    glyphButton(MI.skipPrevious, size: ShellMetrics.skipIconSize, frame: ShellMetrics.transportButtonSize, action: onSkipPrev)
                        .disabled(!available)
                        .opacity(available ? 1 : 0.35)
                } else {
                    glyphButton(MI.search, size: ShellMetrics.loopIconSize, frame: ShellMetrics.transportButtonSize, action: onSearch)
                }
            }
            .frame(maxWidth: .infinity)

            Group {
                if let rate = audio.rate {
                    Button { audio.cycleRate() } label: {
                        SpeedRateImage(rate: Double(rate), color: theme.ink)
                            .frame(minHeight: ShellMetrics.transportButtonSize)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                } else { Color.clear.frame(height: ShellMetrics.transportButtonSize) }
            }
            .frame(maxWidth: .infinity)

            playButton
                .frame(maxWidth: .infinity)

            Group {
                if let loopMode = audio.loopMode {
                    Button { audio.cycleLoop() } label: {
                        // 与其它键同一套 Material 实心字形：本章 repeat_one，本书 repeat + B 角标，往前为淡色
                        let tint = loopMode == .forward ? theme.muted : theme.ink
                        ZStack(alignment: .topTrailing) {
                            MaterialIcon(glyph: loopMode.badge == "1" ? MI.repeatOne : MI.repeatGlyph,
                                         size: ShellMetrics.skipIconSize * 0.8, color: tint)
                            if let b = loopMode.badge, b != "1" {
                                Text(b).font(.system(size: 9, weight: .bold)).foregroundStyle(tint)
                            }
                        }
                        .frame(width: ShellMetrics.loopButtonSize, height: ShellMetrics.loopButtonSize)
                        .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                } else { Color.clear.frame(height: ShellMetrics.transportButtonSize) }
            }
            .frame(maxWidth: .infinity)

            glyphButton(MI.skipNext, size: ShellMetrics.skipIconSize, frame: ShellMetrics.transportButtonSize, action: onSkipNext)
                .disabled(!available)
                .opacity(available ? 1 : 0.35)
                .frame(maxWidth: .infinity)
        }
    }

    private var playButton: some View {
        Button {
            if let onToggle { onToggle() } else { audio.toggle() }
        } label: {
            ZStack {
                Circle().fill(audio.isPlaying ? Brand.logo : theme.ink)
                if audio.isLoading && audio.wantsPlayback {
                    ProgressView()
                        .tint(audio.isPlaying ? theme.ink : theme.surfaceSolid)
                } else {
                    MaterialIcon(glyph: audio.isPlaying ? MI.pause : MI.playArrow,
                                 size: ShellMetrics.playIconSize,
                                 color: audio.isPlaying ? theme.ink : theme.surfaceSolid)
                        .offset(x: audio.isPlaying ? 0 : ShellMetrics.playIconNudge)
                }
            }
            .frame(width: ShellMetrics.playButtonSize, height: ShellMetrics.playButtonSize)
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .disabled(!available)
        .opacity(available ? 1 : 0.35)
    }

    private func glyphButton(_ glyph: String, size: CGFloat, frame: CGFloat,
                             action: @escaping () -> Void) -> some View {
        Button(action: action) {
            MaterialIcon(glyph: glyph, size: size, color: theme.ink)
                .frame(width: frame, height: frame)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// 语速档位预渲染图（scripture-speed-*.png，56×22，tint 成 ink）
struct SpeedRateImage: View {
    let rate: Double
    let color: Color

    private var key: String {
        switch Int((rate * 100).rounded()) {
        case 75: return "075"
        case 125: return "125"
        case 150: return "15"
        case 175: return "175"
        case 200: return "2"
        default: return "1"
        }
    }

    var body: some View {
        Group {
            if let img = UIImage(named: "scripture-speed-\(key)") {
                Image(uiImage: img.withRenderingMode(.alwaysTemplate))
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .foregroundStyle(color)
            } else {
                Text(key == "1" ? "1x" : "\(rate)x").askFont(size: 15, weight: .bold).foregroundStyle(color)
            }
        }
        .frame(width: ShellMetrics.speedButtonSize, height: ShellMetrics.speedButtonSize * 22 / 56)
    }
}

struct RepeatGlyph: View {
    var badge: String?
    var color: Color
    var size: CGFloat = 24

    var body: some View {
        let s = size / 24
        ZStack {
            Path { p in
                p.move(to: CGPoint(x: 7, y: 7)); p.addLine(to: CGPoint(x: 15, y: 7))
                p.addCurve(to: CGPoint(x: 19, y: 11), control1: CGPoint(x: 17.21, y: 7), control2: CGPoint(x: 19, y: 8.79))
                p.addLine(to: CGPoint(x: 19, y: 12))
                p.move(to: CGPoint(x: 17, y: 17)); p.addLine(to: CGPoint(x: 9, y: 17))
                p.addCurve(to: CGPoint(x: 5, y: 13), control1: CGPoint(x: 6.79, y: 17), control2: CGPoint(x: 5, y: 15.21))
                p.addLine(to: CGPoint(x: 5, y: 12))
                p.move(to: CGPoint(x: 7, y: 4)); p.addLine(to: CGPoint(x: 4, y: 7)); p.addLine(to: CGPoint(x: 7, y: 10))
                p.move(to: CGPoint(x: 17, y: 20)); p.addLine(to: CGPoint(x: 20, y: 17)); p.addLine(to: CGPoint(x: 17, y: 14))
            }
            .applying(CGAffineTransform(scaleX: s, y: s))
            .stroke(color, style: StrokeStyle(lineWidth: 1.6 * s, lineCap: .round, lineJoin: .round))

            if let badge {
                Text(badge)
                    .askFont(size: 8 * s, weight: .bold)
                    .foregroundStyle(color)
                    .position(x: 12 * s, y: 12.3 * s)
            }
        }
        .frame(width: size, height: size)
    }
}

struct SeekableProgressBar: View {
    let audio: DockAudio
    var trackHeight: CGFloat
    var trackColor: Color
    var fillColor: Color = Brand.logo

    @State private var dragFraction: Double?

    private var fraction: Double {
        dragFraction ?? min(max(audio.progress, 0), 1)
    }

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(trackColor)
                Capsule().fill(fillColor).frame(width: geo.size.width * fraction)
            }
            .frame(height: trackHeight)
            .frame(maxHeight: .infinity, alignment: .center)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { value in
                        guard audio.duration > 0, geo.size.width > 0 else { return }
                        dragFraction = min(max(value.location.x / geo.size.width, 0), 1)
                    }
                    .onEnded { value in
                        defer { dragFraction = nil }
                        guard audio.duration > 0, geo.size.width > 0 else { return }
                        let f = min(max(value.location.x / geo.size.width, 0), 1)
                        audio.seek(f * audio.duration)
                    }
            )
        }
        .frame(height: 44)
    }
}
