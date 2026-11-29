import SwiftUI

/// 阅读章页。版式逐项对齐 RN 的 ReadChapterScreen（verseParagraphFlow 连排模式）：
/// 「书名 第N章」标题 + 细线、按 chapter-segments 分段连排、小标题居中、段间 16 / 带小标题 22 + 96 细线、
/// 结尾「‹ 第N章 | 书名 | 第N章 ›」+ 渐变收尾。
struct ChapterView: View {
    let bookId: String
    /// 按读经展示语言取好的书名（中文译本中文名 / 英文译本英文名）
    let bookName: String
    /// 读经展示语言（RN readDisplayLocale）：标题格式、小标题、章末「第N章 / Chapter N」、读后两版都按它
    var locale: AppLocale = .zhCN
    /// 界面语言（读后两版这类「只有中文内容」的模块按它决定出不出，不跟译本语言）
    var uiLocale: AppLocale = .zhCN
    /// 译本语言既不是中文也不是英文：章标题用「Génesis 1」，段落小标题不出（没有这个语种的）
    var foreignText: Bool = false
    /// 章页上的界面小字（署名、上一章 / 下一章）：法语等版本用英文，别在法语经文下面写中文
    private var chromeLocale: AppLocale { foreignText ? .en : locale }
    let bookNumber: Int
    let chapter: Int
    @Binding var size: ReadSize
    var onBack: () -> Void = {}
    var onOpenSettings: () -> Void = {}
    var onOpenPanorama: () -> Void = {}
    @ObservedObject var audio: ChapterAudioPlayer
    @ObservedObject var bookmarks: VerseBookmarkStore
    /// 从搜索 / 收藏跳进来要定位并标出的那节
    var focusVerse: Int?
    /// 从搜索跳进来时的关键词：那节里只标关键词，不铺整节框
    var focusKeyword: String?
    /// 点了哪一节的节号 → 弹 xref 详情
    var onTapVerse: (Int) -> Void = { _ in }
    var onOpenSearch: () -> Void = {}
    var onOpenFavorites: () -> Void = {}
    /// 双击正文 → 收藏 / 取消收藏；长按 → 操作单。弹层与轻提示由 RootView 出（章页里出会被坞 + 底栏宿主盖住）
    var onDoubleTapVerse: (LoadedVerse) -> Void = { _ in }
    var onLongPressVerse: (LoadedVerse) -> Void = { _ in }
    var onStartHighlight: () -> Void = {}
    /// 划重点：节号 → （节内字符下标 → 颜色）
    var highlights: [Int: [Int: String]] = [:]
    /// 划重点模式下的颜色；nil 且 eraseMode 为假 = 不在划重点
    var paintColor: String?
    var eraseMode = false
    var onPaint: (Int, ClosedRange<Int>) -> Void = { _, _ in }
    var onInstantPaint: (Int, ClosedRange<Int>, String?) -> Void = { _, _, _ in }
    var onOpenShareCard: (String, String) -> Void = { _, _ in }
    var onCopiedToast: () -> Void = {}
    /// 串珠跳转来源：有值时左上显示「↩ 回 罗马书 4:3」防迷航胶囊
    var xrefReturnLabel: String? = nil
    var onReturnXrefOrigin: () -> Void = {}
    var onOpenChapterPicker: () -> Void = {}
    /// 结尾中间的书名 → 回目录
    var onOpenCatalog: () -> Void = {}
    /// 结尾左右的上一章 / 下一章（可跨卷）
    var onNavigate: (_ bookId: String, _ chapter: Int) -> Void = { _, _ in }
    /// 成就：滚到章末即算读完这一章（点亮书卷印章的唯一入口）
    var onReachedEnd: () -> Void = {}
    /// 成就：滚过 n 节经文，给微反馈 XP（同一段只报一次）
    var onVersesRead: (Int) -> Void = { _ in }

    /// 已上报过的段 / 章末，换章自动作废（tag 里带卷章）
    @State private var reportedGroups: Set<String> = []
    @State private var reportedEnd = ""

    @Environment(\.parchment) private var theme
    @EnvironmentObject private var store: ScriptureStore
    @EnvironmentObject private var ach: AchievementStore
    /// 「读完这一章」的专属动效：标题和细线短暂亮成金色再落回静止。
    /// 刻意不弹卡片 —— 这是读经页最核心的完成时刻，语气要克制（Josh 2026-09-20 定）。
    @State private var chapterDoneGlow: Double = 0
    @State private var verses: [LoadedVerse] = []
    @State private var xrefVerses: Set<Int> = []
    @State private var contrast: [Int: String] = [:]
    @State private var meta: ChapterSegmentMeta = .empty
    /// 章末「读后两版」当前展开的是哪一版；换章清空
    @State private var activeEdition: InfoEditionVariant?
    /// 搜索定位标记：进来时亮着，用户一动某节就灭
    @State private var searchFocus: Int?
    /// 进来后还没滚到那节：由含那节的段落排好版后直接滚外层 ScrollView，滚完清掉
    @State private var pendingFocusScroll = false
    @State private var scrollToTopToken = 0

    private var nativeReader: some View {
        NativeChapterText(
            identity: "\(store.translation.id).\(store.secondary?.id ?? "-").\(bookId).\(chapter)",
            groups: groups, meta: meta, contrast: contrast, metrics: size.metrics,
            theme: theme, locale: chromeLocale, bookName: bookName, chapter: chapter,
            xrefs: xrefVerses, bookmarked: bookmarkedVerses, highlights: highlights,
            activeVerse: audio.isPlaying ? audio.activeVerse : nil,
            activeProgress: audio.activeVerseProgress, focusVerse: searchFocus,
            focusKeyword: focusKeyword, scrollToTopToken: scrollToTopToken,
            header: AnyView(chapterHeader), footer: AnyView(chapterFooter),
            onTapNumber: onTapVerse,
            onBookmark: { numbers in
                let remove = numbers.allSatisfy { bookmarkedVerses.contains($0) }
                for verse in verses where numbers.contains(verse.number) {
                    if remove || !bookmarkedVerses.contains(verse.number) { onDoubleTapVerse(verse) }
                }
            },
            onHighlight: { number in
                searchFocus = number; pendingFocusScroll = true; onStartHighlight()
            },
            onInstantPaint: onInstantPaint,
            onOpenShareCard: onOpenShareCard,
            onCopiedToast: onCopiedToast,
            onReadVerses: { numbers in
                for (index, group) in groups.enumerated() where group.contains(where: { numbers.contains($0.number) }) {
                    let tag = "\(bookId):\(chapter):\(index)"
                    if reportedGroups.insert(tag).inserted { onVersesRead(group.count) }
                }
            },
            onReachedEnd: {
                let tag = "\(bookId):\(chapter)"
                if reportedEnd != tag { reportedEnd = tag; onReachedEnd() }
            }
        )
        .parchmentFade(.chapter)
    }

    /// 避免中文「第10章」在数字与「章」之间断开造成单字「章」落单
    private var displayChapterTitle: String {
        let raw = ReadChrome.chapterTitle(bookName: bookName, chapter: chapter, locale: chromeLocale)
        return raw.replacingOccurrences(of: "第\(chapter)章", with: "第\u{2060}\(chapter)\u{2060}章")
    }

    private var chapterHeader: some View {
        VStack(spacing: 0) {
            if let (i, s) = BiblePanorama.shared.location(bookId, chapter) {
                Button(AppLocale.pick(BiblePanorama.shared.acts[i].zh, BiblePanorama.shared.acts[i].en, uiLocale) + " › " + AppLocale.pick(s.zh, s.en, uiLocale)) { onOpenPanorama() }
                    .askFont(size: 12.5, weight: .medium, maxScale: 1.0)
                    .foregroundStyle(theme.ink.opacity(0.68))
                    .padding(.bottom, 6)
            }
            Text(displayChapterTitle)
                .askFont(size: size.metrics.chapterTitleSize, weight: .semibold, maxScale: 1.0)
                .foregroundStyle(theme.ink)
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .overlay {
                    Text(displayChapterTitle)
                        .askFont(size: size.metrics.chapterTitleSize, weight: .semibold, maxScale: 1.0)
                        .foregroundStyle(Color(rgb: 0xFFB101))
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .minimumScaleFactor(0.85)
                        .opacity(chapterDoneGlow)
                        .allowsHitTesting(false)
                }
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 8)
                .padding(.top, 2)
                .padding(.bottom, 16)
            Rectangle().fill(theme.border).frame(height: 1 / UIScreen.main.scale)
                .overlay(Color(rgb: 0xFFB101).opacity(chapterDoneGlow))
            if let message = store.lastError {
                Text(message).askFont(size: 14, maxScale: 1.0).foregroundStyle(theme.muted).padding(.vertical, 12)
            }
            chapterStatus
        }
        .padding(.top, 56).padding(.bottom, 6)
    }

    private var chapterFooter: some View {
        VStack(spacing: 0) {
            if let copyright = RemoteTranslations.attribution(store.translation.id, chromeLocale) {
                Text(copyright).askFont(size: 12, maxScale: 1.0).lineSpacing(4).foregroundStyle(theme.faint)
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.top, 18)
            }
            endingSection()
            if !foreignText {
                let n = neighbors
                PostReadingEditions(
                    bookId: bookId, chapter: chapter, size: size, theme: theme,
                    prev: n.prev, next: n.next, onNavigate: onNavigate,
                    onBackToTop: { scrollToTopToken += 1 }, active: $activeEdition,
                    english: locale == .en || uiLocale == .en
                )
                .environment(\.openURL, OpenURLAction { url in
                    if case .chapter(let b, let c, _) = ArticleLink.resolve(url) { onNavigate(b, c); return .handled }
                    return .systemAction
                })
            }
        }
        .environment(\.parchment, theme)
    }

    private var paintReader: some View {
        let m = size.metrics
        let groups = self.groups
        return
            ScrollViewReader { proxy in
                ScrollView(showsIndicators: false) {
                    VStack(spacing: 0) {
                        // 换章滚回顶部的锚点：放在最顶上的零高视图上，锚在标题上会把标题顶到视口边缘（把 56 的顶距滚没了）
                        Color.clear.frame(height: 0).id("chapter-top")
                        VStack(spacing: 0) {
                            if let (i,s) = BiblePanorama.shared.location(bookId,chapter) {
                                Button(AppLocale.pick(BiblePanorama.shared.acts[i].zh,BiblePanorama.shared.acts[i].en,uiLocale) + " › " + AppLocale.pick(s.zh,s.en,uiLocale)) { onOpenPanorama() }
                                    .askFont(size: 12.5, weight: .medium, maxScale: 1.0)
                                    .foregroundStyle(theme.ink.opacity(0.68))
                                    .padding(.bottom, 6)
                            }
                            Text(displayChapterTitle)
                                .askFont(size: m.chapterTitleSize, weight: .semibold, maxScale: 1.0)
                                .foregroundStyle(theme.ink)
                                .multilineTextAlignment(.center)
                                .lineLimit(2)
                                .minimumScaleFactor(0.85)
                                .overlay {
                                    // 金色那层叠在上面淡入淡出，不用 Color.mix（那是 iOS 18 才有的）
                                    Text(displayChapterTitle)
                                        .askFont(size: m.chapterTitleSize, weight: .semibold, maxScale: 1.0)
                                        .foregroundStyle(Color(rgb: 0xFFB101))
                                        .multilineTextAlignment(.center)
                                        .lineLimit(2)
                                        .minimumScaleFactor(0.85)
                                        .opacity(chapterDoneGlow)
                                        .allowsHitTesting(false)
                                }
                                .frame(maxWidth: .infinity)
                                .padding(.horizontal, 8)
                                .padding(.top, 2)
                                .padding(.bottom, 16)
                            Rectangle().fill(theme.border)
                                .frame(height: 1 / UIScreen.main.scale)
                                .overlay(Color(rgb: 0xFFB101).opacity(chapterDoneGlow))
                        }
                        .padding(.top, 56)
                        .padding(.bottom, 6)

                        if let message = store.lastError {
                            Text(message)
                                .askFont(size: 14)
                                .foregroundStyle(Color(parchment: 0x994812))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 12)
                        }

                        chapterStatus
                        ForEach(groups.indices, id: \.self) { gi in
                            paragraphBlock(groups[gi], index: gi, metrics: m)
                                .id(gi)
                                .onAppear {
                                    let tag = "\(bookId):\(chapter):\(gi)"
                                    guard !reportedGroups.contains(tag) else { return }
                                    reportedGroups.insert(tag)
                                    onVersesRead(groups[gi].count)
                                }
                        }

                        // 在线译本的版权声明（YouVersion 条款要求展示；内置译本没有这一行）
                        if let copyright = RemoteTranslations.attribution(store.translation.id, chromeLocale) {
                            Text(copyright)
                                .askFont(size: 12).lineSpacing(4)
                                .foregroundStyle(theme.faint)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .padding(.horizontal, 20).padding(.top, 18)
                        }

                        endingSection()
                            .onAppear {
                                // 看到章末 = 读完这一章（拖到底也算：读经本来就允许略读）
                                let tag = "\(bookId):\(chapter)"
                                guard reportedEnd != tag else { return }
                                reportedEnd = tag
                                onReachedEnd()
                            }

                        // 读后两版入口：陪你探索 / 查找资料（RN ReadChapterPostReadingEditions）。
                        // 库里只有中英两套：读中文版本给中文那套，读英文版本（或英文界面）给英文那套；
                        // 法语 / 西语等版本没有对应语言的资料，整块不出 —— 不拿中文顶（Josh 2026-09-10：「没有语言就不展示更合适」）
                        if !foreignText {
                            let n = neighbors
                            PostReadingEditions(
                                bookId: bookId, chapter: chapter, size: size, theme: theme,
                                prev: n.prev, next: n.next,
                                onNavigate: onNavigate,
                                onBackToTop: { withAnimation(.easeInOut(duration: 0.35)) { proxy.scrollTo("chapter-top", anchor: .top) } },
                                active: $activeEdition,
                                english: locale == .en || uiLocale == .en
                            )
                            .environment(\.openURL, OpenURLAction { url in
                                if case .chapter(let b, let c, _) = ArticleLink.resolve(url) { onNavigate(b, c); return .handled }
                                return .systemAction
                            })
                        }
                    }
                    .padding(.horizontal, 20)
                }
                .shellBottomInset(hasDock: true)
                // 浮层时在 shellBottomInset 之外再留出空间，防止底部文字被遮住
                .safeAreaInset(edge: .bottom) {
                    if paintColor != nil || eraseMode { Color.clear.frame(height: 140) }
                }
                .parchmentFade(.chapter)
                // 换章回到顶部：ScrollView 身份没变，不主动滚回去会停在上一章的滚动位置（计划流顺章时标题在屏外）
                .onChange(of: "\(bookId).\(chapter)") { _, _ in proxy.scrollTo("chapter-top", anchor: .top) }
                // 读完这一章：把 chapterRead 事件消费掉，标题和细线亮一下金色再落回去
                .onChange(of: ach.pending.count) { _, _ in pumpChapterDoneGlow() }
                .onAppear { pumpChapterDoneGlow() }
                .onChange(of: audio.activeVerse) { _, verse in
                    // 跟读时把当前节所在的段滚到视野中部；用户手动滚动不打断（只在播放中跟随）
                    guard let verse, audio.isPlaying,
                          let gi = groups.firstIndex(where: { $0.contains { $0.number == verse } }) else { return }
                    withAnimation(.easeInOut(duration: 0.35)) { proxy.scrollTo(gi, anchor: .center) }
                }
            }
    }

    /// 在线 / 下载型译本要等网络：loading 时给转圈，抓不到给「重试」
    enum LoadState { case idle, loading, failed }
    @State private var loadState: LoadState = .idle
    @State private var reloadToken = 0
    /// Aa 排版与译本对照半屏面板开关
    @State private var showTypographySheet = false

    private var bookmarkedVerses: Set<Int> { bookmarks.bookmarkedVerses(translationId: store.translation.id, bookId: bookId, chapter: chapter) }

    private var groups: [[LoadedVerse]] { ChapterSegments.paragraphGroups(verses, meta: meta) }
    private var neighbors: (prev: ChapterNeighbor?, next: ChapterNeighbor?) { ChapterNeighbor.resolve(bookId: bookId, chapter: chapter) }

    var body: some View {
        ZStack(alignment: .topLeading) {
            if paintColor != nil || eraseMode {
                paintReader
            } else {
                nativeReader
            }

            topChrome()

            if showTypographySheet {
                ReaderTypographySheet(
                    size: $size,
                    locale: uiLocale,
                    onOpenMoreTranslations: onOpenSettings,
                    onOpenSearch: onOpenSearch,
                    onOpenFavorites: onOpenFavorites,
                    onClose: { showTypographySheet = false }
                )
                .environmentObject(store)
                .zIndex(30)
            }
        }
        .background(ParchmentBackground(theme: theme).ignoresSafeArea())
        .onChange(of: ach.pending.count) { _, _ in pumpChapterDoneGlow() }
        .onAppear { pumpChapterDoneGlow() }
        .task(id: "\(store.translation.id).\(store.secondary?.id ?? "-").\(bookId).\(chapter).\(reloadToken)") {
            activeEdition = nil
            searchFocus = focusVerse
            pendingFocusScroll = focusVerse != nil
            xrefVerses = store.versesWithXrefs(bookId: bookId, chapter: chapter)
            let m = ChapterSegments.meta(bookId: bookId, chapter: chapter, english: locale == .en)
            // 西语等版本：段落照分，小标题不出（我们只有中英两套）
            meta = foreignText ? ChapterSegmentMeta(headings: [:], paragraphStarts: m.paragraphStarts) : m
            loadState = .loading
            let loaded = await store.loadChapterAsync(translationId: store.translation.id, bookId: bookId, chapter: chapter)
            if Task.isCancelled { return }
            verses = loaded ?? []
            loadState = loaded == nil ? .failed : .idle
            if let sec = store.secondary, sec.id != store.translation.id {
                let rows = await store.loadChapterAsync(translationId: sec.id, bookId: bookId, chapter: chapter) ?? []
                if Task.isCancelled { return }
                contrast = Dictionary(rows.map { ($0.number, $0.text) }, uniquingKeysWith: { a, _ in a })
            } else {
                contrast = [:]
            }
        }
    }

    /// 在线 / 下载型译本取数中或失败时的提示（内置译本瞬时读库，不会看到）
    @ViewBuilder private var chapterStatus: some View {
        if verses.isEmpty, loadState == .loading {
            HStack(spacing: 10) {
                ProgressView().tint(theme.muted)
                Text(ScriptureTranslation.find(store.translation.id)?.delivery == .download ? SiteCopy.t("native.translationDownloading", locale) : SiteCopy.t("native.chapterFetching", locale))
                    .askFont(size: 15).foregroundStyle(theme.muted)
            }
            .frame(maxWidth: .infinity).padding(.vertical, 40)
        } else if verses.isEmpty, loadState == .failed {
            VStack(spacing: 12) {
                Text(SiteCopy.t("native.translationOfflineHint", locale))
                    .askFont(size: 15).foregroundStyle(theme.muted).multilineTextAlignment(.center)
                Button { reloadToken += 1 } label: {
                    Text(SiteCopy.t("pages.read.retry", locale)).askFont(size: 15, weight: .semibold).foregroundStyle(theme.ink)
                        .padding(.horizontal, 18).padding(.vertical, 9)
                        .background(Capsule().fill(theme.surface))
                        .overlay(Capsule().strokeBorder(theme.border, lineWidth: 1))
                }
                .buttonStyle(.plain)
            }
            .frame(maxWidth: .infinity).padding(.vertical, 40).padding(.horizontal, 24)
        }
    }


    /// 连排正文单独拆一个函数：和段落块写在一起时 SwiftUI 的类型推断会超时
    /// 只认「当前这一章刚读完」这一条；别的章的事件留给别人，不在这里消费。
    private func pumpChapterDoneGlow() {
        guard case .chapterRead(let b, let c)? = ach.pending.first,
              b.uppercased() == bookId.uppercased(), c == chapter else { return }
        ach.consume()
        // 柔和档（Josh 2026-09-23「观感需要柔和一些」）：峰值只到 0.55，
        // 进场放慢到 0.52s、退场拉到 1.3s —— 是「被光照到」而不是「闪一下」
        withAnimation(.easeInOut(duration: 0.52)) { chapterDoneGlow = 0.55 }
        Task {
            try? await Task.sleep(for: .seconds(0.94))
            withAnimation(.easeInOut(duration: 1.3)) { chapterDoneGlow = 0 }
        }
    }

    private func flowParagraph(_ group: [LoadedVerse], metrics m: ReadTypographyMetrics) -> some View {
        let marks = bookmarkedVerses
        return ChapterFlowParagraph(
            verses: group, metrics: m, theme: theme, xrefVerses: xrefVerses,
            activeVerse: audio.activeVerse,
            activeVerseProgress: audio.activeVerseProgress,
            bookmarked: marks,
            searchFocus: searchFocus,
            // 搜索 / 收藏跳进来：由那节所在的段落按字形位置把那一行滚到视口中间（长段里也准）
            searchKeyword: focusKeyword,
            scrollToFocus: pendingFocusScroll,
            onFocusScrolled: { pendingFocusScroll = false },
            highlights: highlights,
            paintColor: paintColor,
            eraseMode: eraseMode,
            onPaint: onPaint,
            onTapVerseNumber: { v in
                searchFocus = nil
                if xrefVerses.contains(v) { onTapVerse(v) }
            },
            onDoubleTapVerse: { v in
                searchFocus = nil
                if let lv = group.first(where: { $0.number == v }) { onDoubleTapVerse(lv) }
            },
            onLongPressVerse: { v in
                searchFocus = nil
                if let lv = group.first(where: { $0.number == v }) { onLongPressVerse(lv) }
            }
        )
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// 一个段落：段前分隔（首段没有；带小标题时 22 高 + 96 宽细线，否则 16 空）→ 小标题 → 连排正文 → 副译本对照
    @ViewBuilder
    private func paragraphBlock(_ group: [LoadedVerse], index: Int, metrics m: ReadTypographyMetrics) -> some View {
        let headings = group.first.flatMap { meta.headings[$0.number] } ?? []
        VStack(spacing: 0) {
            if index > 0 {
                if headings.isEmpty {
                    Color.clear.frame(height: 16)
                } else {
                    Capsule().fill(theme.border)
                        .frame(width: 96, height: 1 / UIScreen.main.scale)
                        .frame(height: 22)
                }
            }
            ForEach(headings.indices, id: \.self) { i in
                // segmentHeading：字号 +1、行高 +2、#70451F、600、字距 0.3、居中、首段上 10 其余上 18 下 12
                Text(locale.zh(headings[i]))
                    .askFont(size: m.verseFontSize + 1, weight: .semibold, maxScale: 1.0)
                    .tracking(0.3)
                    .foregroundStyle(Color(parchment: 0x70451F))
                    .opacity(0.92)
                    .multilineTextAlignment(.center)
                    .lineSpacing(max(0, m.verseLineHeight + 2 - (m.verseFontSize + 1)))
                    .frame(maxWidth: .infinity)
                    .padding(.horizontal, 12)
                    .padding(.top, index == 0 ? 10 : 18)
                    .padding(.bottom, 12)
            }
            if group.allSatisfy({ contrast[$0.number] == nil }) {
                flowParagraph(group, metrics: m)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                // 开了对照：逐节交错（主译本一节 → 对照一节），对齐 Android ChapterScreen
                ForEach(Array(group.enumerated()), id: \.element.id) { i, v in
                    if i > 0 { Color.clear.frame(height: 10) }
                    flowParagraph([v], metrics: m)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if contrast[v.number] != nil {
                        contrastLine(v, metrics: m)
                    }
                }
            }
        }
        .padding(.bottom, 14)  // verseParagraphBlock.marginBottom
    }

    private func contrastLine(_ v: LoadedVerse, metrics m: ReadTypographyMetrics) -> some View {
        let fontSize: CGFloat = m.verseFontSize * 0.82
        let lineHeight: CGFloat = max(m.verseLineHeight * 0.78, fontSize * 1.2)
        let body: String = contrast[v.number] ?? ""
        return Text("\(v.number)\u{2002}\(body)")
            .askFont(size: fontSize, maxScale: 1.0)
            .foregroundStyle(theme.muted)
            .lineSpacing(max(0, lineHeight - fontSize))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.top, 7)
    }

    /// 结尾：endNav（上 80 下 50）+ 收尾渐变（28 高，贴满屏宽）+ 段尾 30
    private func endingSection() -> some View {
        let n = neighbors
        return VStack(spacing: 0) {
            HStack(spacing: 8) {
                HStack(spacing: 0) {
                    if let p = n.prev {
                        Button { onNavigate(p.bookId, p.chapter) } label: {
                            // RN：MaterialIcons chevron-left 16 + 13/500，颜色 breadcrumbColor = faint
                            HStack(spacing: 2) {
                                MaterialIcon(glyph: MI.chevronLeft, size: 16, color: theme.faint)
                                Text(ReadChrome.chapterLabel(p.chapter, locale: chromeLocale)).askFont(size: 13, weight: .medium, maxScale: 1.0)
                            }
                            .foregroundStyle(theme.faint)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Button(action: onOpenCatalog) {
                    Text(bookName)
                        .askFont(size: 16, weight: .semibold, maxScale: 1.0)
                        .foregroundStyle(theme.ink)
                        // 章末这块也跟着亮：完成是「滚到章末」触发的，那一刻标题早滚出屏幕了，
                        // 只亮标题的话用户根本看不见（2026-09-23 安卓模拟器实测发现，iOS 同构）
                        .overlay {
                            Text(bookName)
                                .askFont(size: 16, weight: .semibold, maxScale: 1.0)
                                .foregroundStyle(Color(rgb: 0xFFB101))
                                .lineLimit(1)
                                .opacity(chapterDoneGlow)
                                .allowsHitTesting(false)
                        }
                        .lineLimit(1)
                        .padding(.horizontal, 4)
                        .frame(maxWidth: 120)
                }
                .buttonStyle(.plain)
                HStack(spacing: 0) {
                    if let nx = n.next {
                        Button { onNavigate(nx.bookId, nx.chapter) } label: {
                            HStack(spacing: 2) {
                                Text(ReadChrome.chapterLabel(nx.chapter, locale: chromeLocale)).askFont(size: 13, weight: .medium, maxScale: 1.0)
                                MaterialIcon(glyph: MI.chevronRight, size: 16, color: theme.faint)
                            }
                            .foregroundStyle(theme.faint)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .trailing)
            }
            .padding(.top, 80)
            .padding(.bottom, 50)

            // scriptureClosingDivider：rgba(78,52,30) .22 → .14 → .07 → .03 → 0，宽 = 屏宽
            LinearGradient(
                stops: [
                    .init(color: Color(red: 78 / 255, green: 52 / 255, blue: 30 / 255, opacity: 0.22), location: 0),
                    .init(color: Color(red: 78 / 255, green: 52 / 255, blue: 30 / 255, opacity: 0.14), location: 0.28),
                    .init(color: Color(red: 78 / 255, green: 52 / 255, blue: 30 / 255, opacity: 0.07), location: 0.58),
                    .init(color: Color(red: 78 / 255, green: 52 / 255, blue: 30 / 255, opacity: 0.03), location: 0.82),
                    .init(color: Color(red: 78 / 255, green: 52 / 255, blue: 30 / 255, opacity: 0), location: 1),
                ],
                startPoint: .top, endPoint: .bottom
            )
            .frame(height: 28)
            .frame(minHeight: 34)
            .padding(.horizontal, -20)
            .padding(.bottom, 14)
        }
        .padding(.bottom, 30)
    }


    /// 零遮挡沉浸顶栏：左「‹」+ 串珠回程胶囊，中「书名 章 · 译本 ▾」，右单颗「Aa」（告别压住经文的 5 颗悬浮球与冒充译本的齿轮）
    private func topChrome() -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                Button(action: onBack) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(theme.ink.opacity(0.84))
                        .frame(width: 38, height: 38)
                        .background(Circle().fill(theme.surface.opacity(0.86)))
                        .overlay(Circle().strokeBorder(theme.border, lineWidth: 0.75))
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)

                Spacer(minLength: 4)

                HStack(spacing: 0) {
                    Button(action: onOpenChapterPicker) {
                        HStack(spacing: 4) {
                            Text("\(bookName) \(chapter)")
                                .askFont(size: 13.5, weight: .semibold, maxScale: 1.08)
                                .foregroundStyle(theme.ink)
                                .lineLimit(1)
                            Image(systemName: "chevron.down")
                                .font(.system(size: 9.5, weight: .bold))
                                .foregroundStyle(theme.accentOt)
                        }
                        .padding(.leading, 13)
                        .padding(.trailing, 9)
                        .frame(height: 36)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .layoutPriority(1)
                    .accessibilityLabel(AppLocale.pick("切换书卷与章节", "Choose Book & Chapter", uiLocale))

                    Rectangle()
                        .fill(theme.border)
                        .frame(width: 1, height: 16)

                    Button(action: onOpenSettings) {
                        HStack(spacing: 4) {
                            Text(shortTranslationTitle)
                                .askFont(size: 12.5, weight: .semibold, maxScale: 1.08)
                                .foregroundStyle(theme.muted)
                                .lineLimit(1)
                            Image(systemName: "chevron.down")
                                .font(.system(size: 9, weight: .bold))
                                .foregroundStyle(theme.muted)
                        }
                        .padding(.leading, 9)
                        .padding(.trailing, 12)
                        .frame(height: 36)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(AppLocale.pick("切换圣经译本与双版本", "Bible Translations", uiLocale))
                }
                .background(Capsule().fill(theme.surface.opacity(0.92)))
                .overlay(Capsule().strokeBorder(theme.border, lineWidth: 0.75))

                Spacer(minLength: 4)

                Button {
                    withAnimation(.easeInOut(duration: 0.22)) { showTypographySheet = true }
                } label: {
                    Text("Aa")
                        .askFont(size: 14, weight: .bold, maxScale: 1.0)
                        .foregroundStyle(theme.ink.opacity(0.86))
                        .frame(width: 38, height: 38)
                        .background(Circle().fill(theme.surface.opacity(0.86)))
                        .overlay(Circle().strokeBorder(theme.border, lineWidth: 0.75))
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(AppLocale.pick("排版与译本", "Typography & Translation", uiLocale))
            }

            if let backLabel = xrefReturnLabel {
                Button(action: onReturnXrefOrigin) {
                    HStack(spacing: 4) {
                        Image(systemName: "arrow.uturn.backward")
                            .font(.system(size: 10.5, weight: .bold))
                        Text(AppLocale.pick("回 \(backLabel)", "Back to \(backLabel)", uiLocale))
                            .askFont(size: 12, weight: .semibold, maxScale: 1.1)
                            .lineLimit(1)
                    }
                    .foregroundStyle(theme.ink)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 6)
                    .background(Capsule().fill(Brand.logo.opacity(0.32)))
                    .overlay(Capsule().strokeBorder(theme.accentOt.opacity(0.55), lineWidth: 0.75))
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 14)
        .padding(.top, 6)
    }

    private var shortTranslationTitle: String {
        if let sec = store.secondary {
            return AppLocale.pick("对照", "Dual", uiLocale) + "(\(sec.id.uppercased().prefix(3)))"
        }
        let short = store.translation.shortLabel(uiLocale).trimmingCharacters(in: .whitespacesAndNewlines)
        if !short.isEmpty { return short }
        let full = store.translation.label(uiLocale)
        return full.components(separatedBy: "（").first?
            .components(separatedBy: "(").first?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? full
    }
}

/// 上一章 / 下一章（可跨卷）。对应 RN `read-chapter-neighbors.ts`：按目录顺序，卷首的上一章是前一卷末章，卷末的下一章是后一卷首章。
struct ChapterNeighbor {
    let bookId: String
    let chapter: Int

    static func resolve(bookId: String, chapter: Int) -> (prev: ChapterNeighbor?, next: ChapterNeighbor?) {
        let all = BibleCatalog.all
        guard let i = all.firstIndex(where: { $0.id == bookId.uppercased() }) else { return (nil, nil) }
        let book = all[i]
        guard chapter >= 1, chapter <= book.chapterCount else { return (nil, nil) }
        var prev: ChapterNeighbor?
        if chapter > 1 { prev = ChapterNeighbor(bookId: book.id, chapter: chapter - 1) }
        else if i > 0 { prev = ChapterNeighbor(bookId: all[i - 1].id, chapter: all[i - 1].chapterCount) }
        var next: ChapterNeighbor?
        if chapter < book.chapterCount { next = ChapterNeighbor(bookId: book.id, chapter: chapter + 1) }
        else if i + 1 < all.count { next = ChapterNeighbor(bookId: all[i + 1].id, chapter: 1) }
        return (prev, next)
    }
}
