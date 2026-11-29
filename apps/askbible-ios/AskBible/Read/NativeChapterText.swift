import SwiftUI
import UIKit
import os

/// 整章原生可选文档（1 步即选即染浮条 + 双语琥珀竖线夹注 + 无叠乘精准字号）。
struct NativeChapterText: UIViewRepresentable {
    /// 阅读器内字号完全由 Aa 7 档控制，不再叠乘全局 appTextSize 造成字号暴涨
    private var textScale: CGFloat { 1.0 }

    let identity: String
    let groups: [[LoadedVerse]]
    let meta: ChapterSegmentMeta
    let contrast: [Int: String]
    let metrics: ReadTypographyMetrics
    let theme: Parchment
    let locale: AppLocale
    let bookName: String
    let chapter: Int
    let xrefs: Set<Int>
    let bookmarked: Set<Int>
    let highlights: [Int: [Int: String]]
    let activeVerse: Int?
    let activeProgress: Double
    let focusVerse: Int?
    let focusKeyword: String?
    let scrollToTopToken: Int
    let header: AnyView
    let footer: AnyView
    var onTapNumber: (Int) -> Void
    var onBookmark: ([Int]) -> Void
    var onHighlight: (Int) -> Void
    /// 1 步即选即染回调：(节号, 节内字符范围, 颜料 hex 或 nil 表示擦除)
    var onInstantPaint: (Int, ClosedRange<Int>, String?) -> Void = { _, _, _ in }
    /// 打开羊皮卷金句书签图面板：(出处如「约翰福音 3:16」, 选中正文)
    var onOpenShareCard: (String, String) -> Void = { _, _ in }
    var onCopiedToast: () -> Void = {}
    var onReadVerses: ([Int]) -> Void
    var onReachedEnd: () -> Void

    func makeUIView(context: Context) -> ChapterTextView {
        ChapterTextView()
    }

    static func dismantleUIView(_ uiView: ChapterTextView, coordinator: ()) {
        uiView.stopSelection()
    }

    func updateUIView(_ view: ChapterTextView, context: Context) {
        let changedChapter = view.chapterIdentity != identity
        view.configuration = self
        view.header.rootView = AnyView(header.environment(\.parchment, theme).environment(\.appTextSize, "standard"))
        view.footer.rootView = AnyView(footer.environment(\.parchment, theme).environment(\.appTextSize, "standard"))
        let built = buildDocument()
        let offset = view.contentOffset

        if view.attributedText != built.text {
            view.textStorage.beginEditing()
            if view.text != built.text.string {
                view.textStorage.setAttributedString(built.text)
            } else {
                view.textStorage.setAttributes([:], range: NSRange(location: 0, length: view.textStorage.length))
                built.text.enumerateAttributes(in: NSRange(location: 0, length: built.text.length)) { attrs, range, _ in
                    view.textStorage.setAttributes(attrs, range: range)
                }
            }
            view.textStorage.endEditing()
            if !changedChapter {
                view.setContentOffset(offset, animated: false)
            }
        }
        view.verseRanges = built.ranges
        view.numberRanges = built.numbers
        view.textRanges = built.textRanges
        view.contrastRanges = built.contrastRanges
        view.tintColor = UIColor(theme.accentOt)
        view.setNeedsLayout()

        if changedChapter {
            view.chapterIdentity = identity
            view.selectedVerses = []
            view.hidePopover()
            view.lastFocus = nil
            view.lastActive = nil
            view.lastVisibleVerses = []
            view.pendingVerse = nil
            view.scrollTopPending = true
        }
        if view.topToken != scrollToTopToken {
            view.topToken = scrollToTopToken
            view.scrollTopPending = true
        }
        if let focusVerse, view.lastFocus != focusVerse {
            view.lastFocus = focusVerse
            view.pendingVerse = focusVerse
        }
        if let activeVerse, view.lastActive != activeVerse {
            view.lastActive = activeVerse
            if view.selectedVerses.isEmpty { view.pendingVerse = activeVerse }
        }
        view.refreshPopoverContent()
    }

    private func buildDocument() -> (
        text: NSAttributedString,
        ranges: [(Int, NSRange)],
        numbers: [(Int, NSRange)],
        textRanges: [(Int, NSRange)],
        contrastRanges: [NSRange]
    ) {
        let out = NSMutableAttributedString(string: "")
        var ranges: [(Int, NSRange)] = []
        var numbers: [(Int, NSRange)] = []
        var textRanges: [(Int, NSRange)] = []
        var contrastRanges: [NSRange] = []

        for (groupIdx, group) in groups.enumerated() {
            let headings = group.first.flatMap { meta.headings[$0.number] } ?? []
            for heading in headings {
                let style = NSMutableParagraphStyle()
                style.alignment = .center
                style.paragraphSpacingBefore = groupIdx == 0 ? 10 : 18
                style.paragraphSpacing = 12
                out.append(NSAttributedString(string: locale.zh(heading) + "\n", attributes: [
                    .font: UIFont.systemFont(ofSize: (metrics.verseFontSize + 1) * textScale, weight: .semibold),
                    .foregroundColor: UIColor(Color(parchment: 0x70451F)),
                    .paragraphStyle: style
                ]))
            }
            let hasContrast = group.contains { contrast[$0.number] != nil }
            let units: [[LoadedVerse]] = hasContrast ? group.map { [$0] } : [group]
            for (unitIdx, unit) in units.enumerated() {
                let built = ChapterFlowParagraph(verses: unit, metrics: metrics, theme: theme, xrefVerses: xrefs, activeVerse: nil).build(scale: textScale)
                let text = NSMutableAttributedString(attributedString: built.text)
                for (number, range) in built.ranges where bookmarked.contains(number) {
                    text.addAttribute(.backgroundColor, value: UIColor(theme.verseBookmarkMarker).withAlphaComponent(0.32), range: range)
                }
                for run in ChapterFlowParagraph.runs(highlights: highlights, textRanges: built.textRanges, fullRanges: built.ranges) {
                    text.addAttribute(.backgroundColor, value: run.color, range: run.range)
                }
                if let activeVerse, !bookmarked.contains(activeVerse),
                   let verse = unit.first(where: { $0.number == activeVerse }),
                   let body = built.textRanges.first(where: { $0.verse == activeVerse })?.range,
                   let sentence = VerseSentences.sentence(at: activeProgress, in: verse.text),
                   sentence.upperBound < body.length {
                    text.addAttribute(.backgroundColor, value: ChapterFlowParagraph.FlowTextView.activeFill,
                                      range: NSRange(location: body.location + sentence.lowerBound, length: sentence.count))
                }
                if let focusVerse {
                    let matches = ChapterFlowParagraph.keywordRanges(verse: focusVerse, keyword: focusKeyword, verses: unit, textRanges: built.textRanges)
                    let marks = matches.isEmpty ? built.ranges.filter { $0.verse == focusVerse }.map(\.range) : matches
                    for range in marks { text.addAttribute(.backgroundColor, value: UIColor(theme.verseSearchFocusBg), range: range) }
                }
                let start = out.length
                ranges += built.ranges.map { ($0.verse, NSRange(location: start + $0.range.location, length: $0.range.length)) }
                numbers += built.numberRanges.map { ($0.verse, NSRange(location: start + $0.range.location, length: $0.range.length)) }
                textRanges += built.textRanges.map { ($0.verse, NSRange(location: start + $0.range.location, length: $0.range.length)) }
                out.append(text)

                let isLastUnit = unitIdx == units.count - 1
                let secondary = hasContrast ? unit.first.flatMap { contrast[$0.number] } : nil
                if let secondary {
                    let mainBreak = NSMutableParagraphStyle()
                    mainBreak.paragraphSpacing = 6
                    out.append(NSAttributedString(string: "\n", attributes: [
                        .font: UIFont.systemFont(ofSize: metrics.verseFontSize * textScale),
                        .paragraphStyle: mainBreak
                    ]))
                    // 古典双语琥珀夹注：不重复印节号，左侧微缩进 14pt 并配 2pt 暖琥珀竖线
                    let secFontSize = max(13.5, metrics.verseFontSize * 0.84 * textScale)
                    let secLineHeight = max(metrics.verseLineHeight * 0.80 * textScale, secFontSize * 1.42)
                    let secStyle = NSMutableParagraphStyle()
                    secStyle.firstLineHeadIndent = 14
                    secStyle.headIndent = 14
                    secStyle.minimumLineHeight = secLineHeight
                    secStyle.maximumLineHeight = secLineHeight
                    secStyle.paragraphSpacing = isLastUnit ? 18 : 12
                    let cStart = out.length
                    out.append(NSAttributedString(string: "\(secondary)\n", attributes: [
                        .font: UIFont.systemFont(ofSize: secFontSize),
                        .foregroundColor: UIColor(theme.muted),
                        .paragraphStyle: secStyle
                    ]))
                    contrastRanges.append(NSRange(location: cStart, length: max(0, out.length - cStart - 1)))
                } else {
                    let spacing: CGFloat = isLastUnit ? 16 : 10
                    out.append(NSAttributedString(string: "\n", attributes: [
                        .font: UIFont.systemFont(ofSize: metrics.verseFontSize * textScale),
                        .paragraphStyle: { let p = NSMutableParagraphStyle(); p.paragraphSpacing = spacing; return p }()
                    ]))
                }
            }
        }
        return (out, ranges, numbers, textRanges, contrastRanges)
    }

    final class ChapterTextView: UITextView, UITextViewDelegate, UIGestureRecognizerDelegate {
        var configuration: NativeChapterText!
        var verseRanges: [(Int, NSRange)] = []
        var numberRanges: [(Int, NSRange)] = []
        var textRanges: [(Int, NSRange)] = []
        var contrastRanges: [NSRange] = []
        var chapterIdentity = ""
        var topToken = 0
        var lastFocus: Int?
        var lastActive: Int?
        var pendingVerse: Int?
        var scrollTopPending = false
        let header = UIHostingController(rootView: AnyView(EmptyView()))
        let footer = UIHostingController(rootView: AnyView(EmptyView()))
        let popover = UIHostingController(rootView: AnyView(EmptyView()))
        var lastVisibleVerses: [Int] = []
        private var initialLong: UILongPressGestureRecognizer!
        private var singleTap: UITapGestureRecognizer!
        private var doubleTap: UITapGestureRecognizer!
        private var lastSingleTap: (verse: Int, time: CFTimeInterval)?
        /// 整节点选（JOSHUA 2026-11-29「整节点选」）：不用系统逐字选区和拖动手柄，
        /// 点一节选中整节、再点别的节加入 / 去掉，弹窗固定在可视区底部不跟字跳
        var selectedVerses: Set<Int> = [] { didSet { if oldValue != selectedVerses { selectionChanged() } } }
        private let selectionFill = CAShapeLayer()
        private let selectionLine = CAShapeLayer()
        private let contrastBarLayer = CAShapeLayer()

        init() {
            let storage = NSTextStorage()
            let lm = NSLayoutManager()
            storage.addLayoutManager(lm)
            let container = NSTextContainer(size: .zero)
            container.widthTracksTextView = true
            container.heightTracksTextView = false
            lm.addTextContainer(container)
            super.init(frame: .zero, textContainer: container)
            isEditable = false
            isSelectable = false
            backgroundColor = .clear
            layer.insertSublayer(contrastBarLayer, at: 0)
            layer.insertSublayer(selectionFill, at: 1)
            layer.insertSublayer(selectionLine, at: 2)
            textContainer.lineFragmentPadding = 0
            showsVerticalScrollIndicator = false
            alwaysBounceVertical = true
            delegate = self
            accessibilityIdentifier = "read.chapter.text"

            header.view.backgroundColor = .clear
            footer.view.backgroundColor = .clear
            popover.view.backgroundColor = .clear
            popover.view.isHidden = true
            addSubview(header.view)
            addSubview(footer.view)

            initialLong = UILongPressGestureRecognizer(target: self, action: #selector(beginSelection(_:)))
            initialLong.minimumPressDuration = 0.42
            initialLong.delegate = self
            addGestureRecognizer(initialLong)

            doubleTap = UITapGestureRecognizer(target: self, action: #selector(handleDoubleTap(_:)))
            doubleTap.numberOfTapsRequired = 2
            doubleTap.delegate = self
            doubleTap.cancelsTouchesInView = false
            addGestureRecognizer(doubleTap)

            singleTap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
            singleTap.require(toFail: doubleTap)
            singleTap.delegate = self
            singleTap.cancelsTouchesInView = false
            addGestureRecognizer(singleTap)
        }
        required init?(coder: NSCoder) { fatalError() }

        override func canPerformAction(_ action: Selector, withSender sender: Any?) -> Bool {
            // 由我们定制的深沉香木 1 步即选即染胶囊接管，不再叠加系统白色气泡菜单遮挡
            false
        }

        override func buildMenu(with builder: any UIMenuBuilder) {
            builder.remove(menu: .lookup)
            builder.remove(menu: .share)
            builder.remove(menu: .standardEdit)
        }

        override func layoutSubviews() {
            let width = max(0, bounds.width - 40)
            guard width > 0 else { super.layoutSubviews(); return }
            let top = header.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude)).height
            let bottom = footer.sizeThatFits(in: CGSize(width: width, height: .greatestFiniteMagnitude)).height
            let inset = UIEdgeInsets(top: top, left: 20, bottom: bottom + 24, right: 20)
            if textContainerInset != inset { textContainerInset = inset }
            let dockClearance = ShellMetrics.dockContentHeight
                + ShellMetrics.dockBottomPad(safeBottom: window?.safeAreaInsets.bottom ?? 0)
            if abs(contentInset.bottom - dockClearance) > 0.5 {
                contentInset.bottom = dockClearance
                verticalScrollIndicatorInsets.bottom = dockClearance
            }
            super.layoutSubviews()
            header.view.frame = CGRect(x: 20, y: 0, width: width, height: top)
            layoutManager.ensureLayout(for: textContainer)
            let textHeight = layoutManager.usedRect(for: textContainer).height
            footer.view.frame = CGRect(x: 20, y: top + textHeight, width: width, height: bottom)
            if scrollTopPending {
                scrollTopPending = false
                setContentOffset(CGPoint(x: 0, y: -adjustedContentInset.top), animated: false)
            }
            if let verse = pendingVerse, let range = verseRanges.first(where: { $0.0 == verse })?.1 {
                pendingVerse = nil
                scrollRangeToVisible(range)
            }
            updateContrastBars()
            updateSelectionFill()
            positionPopoverIfVisible()
            reportVisibleVerses()
        }

        /// 为每一段双语对照绘制左侧 2pt 暖琥珀夹注细竖线
        private func updateContrastBars() {
            contrastBarLayer.frame = CGRect(origin: .zero, size: contentSize)
            guard configuration != nil, !contrastRanges.isEmpty else {
                contrastBarLayer.path = nil
                return
            }
            let path = UIBezierPath()
            for r in contrastRanges where r.length > 0 && NSMaxRange(r) <= textStorage.length {
                let glyphs = layoutManager.glyphRange(forCharacterRange: r, actualCharacterRange: nil)
                let rect = layoutManager.boundingRect(forGlyphRange: glyphs, in: textContainer)
                guard rect.height > 2 else { continue }
                let barRect = CGRect(
                    x: textContainerInset.left + 2,
                    y: textContainerInset.top + rect.minY + 3,
                    width: 2.2,
                    height: max(8, rect.height - 6)
                )
                path.append(UIBezierPath(roundedRect: barRect, cornerRadius: 1.1))
            }
            contrastBarLayer.fillColor = UIColor(configuration.theme.accentOt).withAlphaComponent(0.45).cgColor
            contrastBarLayer.path = path.cgPath
        }

        /// 选中节的范围（按正文顺序）
        private var selectedVerseRanges: [(Int, NSRange)] {
            verseRanges.filter { selectedVerses.contains($0.0) }
        }

        private func updateSelectionFill() {
            selectionFill.frame = CGRect(origin: .zero, size: contentSize)
            selectionLine.frame = selectionFill.frame
            guard configuration != nil, !selectedVerses.isEmpty else {
                selectionFill.path = nil; selectionLine.path = nil; return
            }
            let fill = UIBezierPath()
            let line = UIBezierPath()
            for (_, range) in selectedVerseRanges where range.length > 0 && NSMaxRange(range) <= textStorage.length {
                // 节末的空格不算，免得底线拖到下一节开头
                var r = range
                let ns = textStorage.string as NSString
                while r.length > 0, ns.character(at: NSMaxRange(r) - 1) == 0x20 || ns.character(at: NSMaxRange(r) - 1) == 0x0A { r.length -= 1 }
                let glyphs = layoutManager.glyphRange(forCharacterRange: r, actualCharacterRange: nil)
                layoutManager.enumerateEnclosingRects(forGlyphRange: glyphs, withinSelectedGlyphRange: NSRange(location: NSNotFound, length: 0), in: textContainer) { rect, _ in
                    guard rect.width > 1 else { return }
                    let box = rect.offsetBy(dx: self.textContainerInset.left, dy: self.textContainerInset.top).insetBy(dx: -2, dy: 0)
                    fill.append(UIBezierPath(roundedRect: box, cornerRadius: 4))
                    line.append(UIBezierPath(roundedRect: CGRect(x: box.minX, y: box.maxY - 2, width: box.width, height: 2), cornerRadius: 1))
                }
            }
            selectionFill.fillColor = UIColor(configuration.theme.verseSelectFill).cgColor
            selectionFill.path = fill.cgPath
            selectionLine.fillColor = UIColor(configuration.theme.verseSelectLine).cgColor
            selectionLine.path = line.cgPath
        }

        private func selectionChanged() {
            updateSelectionFill()
            if selectedVerses.isEmpty { hidePopover() } else { showPopoverNow() }
        }

        private func reportVisibleVerses() {
            guard configuration != nil, !verseRanges.isEmpty else { return }
            let visible = CGRect(x: 0, y: contentOffset.y - textContainerInset.top,
                                 width: bounds.width, height: bounds.height)
            let glyphs = layoutManager.glyphRange(forBoundingRect: visible, in: textContainer)
            let characters = layoutManager.characterRange(forGlyphRange: glyphs, actualGlyphRange: nil)
            let numbers = verseRanges.filter { NSIntersectionRange($0.1, characters).length > 0 }.map { $0.0 }
            guard numbers != lastVisibleVerses else { return }
            lastVisibleVerses = numbers
            let callback = configuration.onReadVerses
            DispatchQueue.main.async { callback(numbers) }
        }

        private func isXrefNumberHit(_ point: CGPoint) -> Bool {
            xrefVerseNumber(at: point) != nil
        }

        override func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            let point = gestureRecognizer.location(in: self)
            if !popover.view.isHidden, popoverFrameInSelf.insetBy(dx: -8, dy: -8).contains(point) {
                return false
            }
            if gestureRecognizer === initialLong {
                return verse(at: point) != nil
            }
            if gestureRecognizer === doubleTap {
                if isXrefNumberHit(point) { return false }
                guard let (number, _) = verse(at: point) else { return false }
                if !selectedVerses.isEmpty && selectedVerses != [number] { return false }
                return true
            }
            return true
        }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
            if gestureRecognizer === initialLong || otherGestureRecognizer === initialLong { return false }
            if (gestureRecognizer === singleTap && otherGestureRecognizer === doubleTap) ||
               (gestureRecognizer === doubleTap && otherGestureRecognizer === singleTap) {
                return false
            }
            return true
        }

        private func character(at point: CGPoint) -> Int? {
            let p = CGPoint(x: point.x - textContainerInset.left, y: point.y - textContainerInset.top)
            guard layoutManager.usedRect(for: textContainer).contains(p) else { return nil }
            return layoutManager.characterIndex(for: p, in: textContainer, fractionOfDistanceBetweenInsertionPoints: nil)
        }

        private func verse(at point: CGPoint) -> (Int, NSRange)? {
            guard let index = character(at: point) else { return nil }
            return verseRanges.first { NSLocationInRange(index, $0.1) }
        }

        /// 长按：和轻点一样整节加入（长按时手指不动，不会误触节号串珠）
        @objc private func beginSelection(_ gesture: UILongPressGestureRecognizer) {
            guard gesture.state == .began, let (number, _) = verse(at: gesture.location(in: self)) else { return }
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            selectedVerses.insert(number)
        }

        /// 命中带串珠（交叉引用）的节号热区：
        /// 单数字节号字形仅约 6.5pt 宽，手指轻点极易落到左侧页边距或右侧 en-space 空白而误入整节点选；
        /// 这里按节号字形真实矩形向左右上下适度外扩（左含页边距、右含节号间隔、不侵入正文字形），确保一按即开。
        private func xrefVerseNumber(at point: CGPoint) -> Int? {
            guard configuration != nil, !configuration.xrefs.isEmpty, !numberRanges.isEmpty else { return nil }
            layoutManager.ensureLayout(for: textContainer)
            let p = CGPoint(x: point.x - textContainerInset.left, y: point.y - textContainerInset.top)
            var bestVerse: Int?
            var bestDist = CGFloat.greatestFiniteMagnitude
            for (verse, range) in numberRanges where configuration.xrefs.contains(verse) && range.length > 0 && NSMaxRange(range) <= textStorage.length {
                let glyphs = layoutManager.glyphRange(forCharacterRange: range, actualCharacterRange: nil)
                let glyphRect = layoutManager.boundingRect(forGlyphRange: glyphs, in: textContainer)
                guard !glyphRect.isEmpty else { continue }
                let hitRect = CGRect(
                    x: glyphRect.minX - 14,
                    y: glyphRect.minY - 8,
                    width: glyphRect.width + 14 + 9,
                    height: glyphRect.height + 16
                )
                if hitRect.contains(p) {
                    let dx = p.x - glyphRect.midX
                    let dy = p.y - glyphRect.midY
                    let d = dx * dx + dy * dy
                    if d < bestDist {
                        bestDist = d
                        bestVerse = verse
                    }
                }
            }
            return bestVerse
        }

        @objc private func handleDoubleTap(_ gesture: UITapGestureRecognizer) {
            guard gesture.state == .ended else { return }
            let pt = gesture.location(in: self)
            if !popover.view.isHidden, popoverFrameInSelf.insetBy(dx: -6, dy: -6).contains(pt) {
                return
            }
            if isXrefNumberHit(pt) { return }
            guard let (number, _) = verse(at: pt) else { return }
            lastSingleTap = nil
            clearSelection()
            configuration.onBookmark([number])
        }

        @objc private func handleTap(_ gesture: UITapGestureRecognizer) {
            let pt = gesture.location(in: self)
            // 点在底部操作条内部：交给 SwiftUI 按钮自己响应
            if !popover.view.isHidden, popoverFrameInSelf.insetBy(dx: -6, dy: -6).contains(pt) {
                return
            }
            // 点在带串珠的节号热区上 → 收起可能存在的选中态并直接打开经文关联弹层
            if let xrefNumber = xrefVerseNumber(at: pt) {
                lastSingleTap = nil
                clearSelection()
                configuration.onTapNumber(xrefNumber)
                return
            }
            let now = CACurrentMediaTime()
            let index = character(at: pt)
            let hit = index.flatMap { i in verseRanges.first(where: { NSLocationInRange(i, $0.1) }) }
            // 兼容 Mac 触控板轻点在模拟器内间隔略超系统双击阈值（~300–480ms）的同节连续双击收藏
            if let (number, _) = hit,
               let prev = lastSingleTap,
               prev.verse == number,
               now - prev.time <= 0.48,
               (selectedVerses.isEmpty || selectedVerses == [number]) {
                lastSingleTap = nil
                clearSelection()
                configuration.onBookmark([number])
                return
            }
            // 已在选择中：点经文 = 加入 / 去掉这一节；点空白 = 收起
            if !selectedVerses.isEmpty {
                lastSingleTap = nil
                guard let (number, _) = hit else { clearSelection(); return }
                UIImpactFeedbackGenerator(style: .soft).impactOccurred()
                if selectedVerses.contains(number) { selectedVerses.remove(number) } else { selectedVerses.insert(number) }
                return
            }
            // 轻点一节正文 → 选中整节，底部浮出染色 / 复制条
            if let (number, _) = hit {
                lastSingleTap = (verse: number, time: now)
                UIImpactFeedbackGenerator(style: .soft).impactOccurred()
                selectedVerses.insert(number)
            } else {
                lastSingleTap = nil
            }
        }

        func clearSelection() {
            selectedVerses = []
        }

        func hidePopover() {
            popover.view.isHidden = true
        }

        func stopSelection() {
            hidePopover()
            popover.view.removeFromSuperview()
        }

        /// 操作条挂在外层容器上（不在 UITextView 里：TextKit 的文字层会画到子视图上面，经文会透过操作条）
        private var popoverFrameInSelf: CGRect {
            guard let host = popover.view.superview else { return .null }
            return host.convert(popover.view.frame, to: self)
        }

        func refreshPopoverContent() {
            guard configuration != nil, !selectedVerses.isEmpty else {
                hidePopover()
                return
            }
            let c = configuration!
            let activeColor = dominantSelectedColor()
            let nums = selectedNumbers
            let isBookmarked = !nums.isEmpty && nums.allSatisfy { c.bookmarked.contains($0) }

            popover.rootView = AnyView(
                SelectionHighlightPopover(
                    locale: c.locale,
                    activeColor: activeColor,
                    isBookmarked: isBookmarked,
                    onPickColor: { [weak self] hex in
                        self?.applyInstantHighlight(hex)
                    },
                    onCopy: { [weak self] in
                        guard let self else { return }
                        self.copyVerses()
                        c.onCopiedToast()
                        self.clearSelection()
                    },
                    onBookmark: { [weak self] in
                        guard let self, !nums.isEmpty else { return }
                        c.onBookmark(nums)
                        self.clearSelection()
                    },
                    onShareCard: { [weak self] in
                        guard let self, let snap = self.selectedSnapshot else { return }
                        self.clearSelection()
                        c.onOpenShareCard(snap.ref, snap.body)
                    }
                )
            )
        }

        private func showPopoverNow() {
            guard window != nil, !selectedVerses.isEmpty else { hidePopover(); return }
            refreshPopoverContent()
            if let host = superview, popover.view.superview !== host { host.addSubview(popover.view) }
            popover.view.isHidden = false
            popover.view.superview?.bringSubviewToFront(popover.view)
            positionPopoverIfVisible()
        }

        /// 固定在可视区底部居中，不跟选中的字走，也就不会挡住要点的下一节或来回跳
        private func positionPopoverIfVisible() {
            guard !popover.view.isHidden else { return }
            let maxW = max(240, bounds.width - 24)
            let size = popover.sizeThatFits(in: CGSize(width: maxW, height: 160))
            let popW = min(maxW, max(252, size.width))
            let popH = max(100, size.height)
            let x = (bounds.width - popW) / 2
            // 正文会滚到播放坞 + 底栏后面，所以按窗口算：贴在播放坞上沿
            var y = contentOffset.y + bounds.height - adjustedContentInset.bottom - popH - 12
            if let window {
                let dockTop = window.bounds.height - ShellMetrics.dockContentHeight
                    - ShellMetrics.dockBottomPad(safeBottom: window.safeAreaInsets.bottom)
                y = min(y, convert(CGPoint(x: 0, y: dockTop), from: window).y - popH - 22)
            }
            let rect = CGRect(x: x, y: max(contentOffset.y + adjustedContentInset.top, y), width: popW, height: popH)
            guard let host = popover.view.superview else { return }
            popover.view.frame = convert(rect, to: host)
        }

        /// 判断当前选中区域是否整段已经是同一种高亮色（若是则再点该色即擦除）
        private func dominantSelectedColor() -> String? {
            guard configuration != nil, !selectedVerses.isEmpty else { return nil }
            var found: String?
            var count = 0
            for (verse, bodyRange) in textRanges {
                let inter = self.bodyIntersection(verse: verse, bodyRange: bodyRange)
                guard let inter else { continue }
                let byIdx = configuration.highlights[verse] ?? [:]
                for i in inter {
                    guard let col = byIdx[i] else { return nil }
                    let norm = VerseHighlightRules.normalizeColor(col)
                    if let f = found, f != norm { return nil }
                    found = norm
                    count += 1
                }
            }
            return count > 0 ? found : nil
        }

        /// 选中整节 → 该节正文全部字符
        private func bodyIntersection(verse: Int, bodyRange: NSRange) -> ClosedRange<Int>? {
            guard selectedVerses.contains(verse), bodyRange.length > 0 else { return nil }
            return 0...(bodyRange.length - 1)
        }

        private func applyInstantHighlight(_ pickedHex: String) {
            guard let c = configuration else { return }
            let norm = VerseHighlightRules.normalizeColor(pickedHex)
            let nextColor: String? = (dominantSelectedColor() == norm) ? nil : norm
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            for (verse, bodyRange) in textRanges {
                if let localRange = bodyIntersection(verse: verse, bodyRange: bodyRange) {
                    c.onInstantPaint(verse, localRange, nextColor)
                }
            }
            clearSelection()
        }

        private var selectedNumbers: [Int] {
            selectedVerses.sorted()
        }

        private var selectedSnapshot: (ref: String, body: String)? {
            let source = text as NSString
            let nums = selectedNumbers
            guard let first = nums.first, let last = nums.last else { return nil }
            // 连续的写 3–5，跳着选的写 3,5,8
            let contiguous = last - first + 1 == nums.count
            let reference = first == last ? "\(first)" : (contiguous ? "\(first)–\(last)" : nums.map(String.init).joined(separator: ","))
            let body = textRanges.compactMap { entry -> String? in
                guard selectedVerses.contains(entry.0), NSMaxRange(entry.1) <= source.length else { return nil }
                return source.substring(with: entry.1).trimmingCharacters(in: .whitespacesAndNewlines)
            }.filter { !$0.isEmpty }.joined(separator: "\n")
            guard !body.isEmpty else { return nil }
            return ("\(configuration.bookName) \(configuration.chapter):\(reference)", body)
        }

        private func copyVerses() {
            guard let snap = selectedSnapshot else { return }
            UIPasteboard.general.string = "\(snap.ref) \(snap.body)"
        }

        func scrollViewDidScroll(_ scrollView: UIScrollView) {
            guard configuration != nil, !verseRanges.isEmpty else { return }
            if !selectedVerses.isEmpty {
                positionPopoverIfVisible()
            }
            reportVisibleVerses()
            if footer.view.frame.minY > 0, contentOffset.y + bounds.height - adjustedContentInset.bottom >= footer.view.frame.minY {
                let callback = configuration.onReachedEnd
                DispatchQueue.main.async { callback() }
            }
        }
    }
}

/// 1 步即选即染深沉香木浮动胶囊（四色颜料圆点 + 复制 · 收藏 · 书签图）
private struct SelectionHighlightPopover: View {
    let locale: AppLocale
    let activeColor: String?
    let isBookmarked: Bool
    var onPickColor: (String) -> Void
    var onCopy: () -> Void
    var onBookmark: () -> Void
    var onShareCard: () -> Void

    var body: some View {
        // 上排颜色、下排操作分两层：中间留空 + 一条分隔线，操作键做成 ≥36pt 高的独立小按钮
        // （JOSHUA 2026-11-29「复制 收藏 书签与上面的色彩连在一起，容易点错」）
        VStack(spacing: 0) {
            HStack(spacing: 16) {
                ForEach(VerseHighlightRules.palette, id: \.self) { hex in
                    let isCurrent = activeColor == hex
                    Button { onPickColor(hex) } label: {
                        ZStack {
                            Circle()
                                .fill(Color(hex: hex))
                                .frame(width: 28, height: 28)
                                .overlay(
                                    Circle().strokeBorder(.white.opacity(isCurrent ? 0.95 : 0.22), lineWidth: isCurrent ? 2 : 0.75)
                                )
                            if isCurrent {
                                Image(systemName: "xmark")
                                    .font(.system(size: 11, weight: .bold))
                                    .foregroundStyle(Color(rgb: 0x1C1410))
                            }
                        }
                        .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                }
            }

            .padding(.bottom, 12)

            Rectangle()
                .fill(Color.white.opacity(0.16))
                .frame(height: 0.75)

            HStack(spacing: 8) {
                actionText(AppLocale.pick("复制", "Copy", locale), action: onCopy)
                actionText(
                    isBookmarked
                    ? AppLocale.pick("取消收藏", "Saved", locale)
                    : AppLocale.pick("收藏", "Save", locale),
                    highlight: isBookmarked,
                    action: onBookmark
                )
                actionText(AppLocale.pick("书签图", "Card", locale), highlight: true, action: onShareCard)
            }
            .padding(.top, 8)
        }
        .padding(.horizontal, 14)
        .padding(.top, 12)
        .padding(.bottom, 8)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(Color(rgb: 0x241A13))
                .overlay(
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .strokeBorder(Color.white.opacity(0.14), lineWidth: 0.75)
                )
        )
        .shadow(color: .black.opacity(0.28), radius: 12, y: 5)
    }

    private func actionText(_ title: String, highlight: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(highlight ? Color(rgb: 0xFFB103) : Color(rgb: 0xF4EBE1))
                .frame(minWidth: 60, minHeight: 36)
                .padding(.horizontal, 6)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(Color.white.opacity(0.08))
                )
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
