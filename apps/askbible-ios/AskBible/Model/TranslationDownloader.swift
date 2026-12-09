import Foundation
import Combine

/// 下载型译本（KJV）：从 R2 拉整本 sqlite 到 Application Support/scripture/<id>.sqlite，装好后离线可读
/// （RN scripture-translation-download.ts；RN 2026-09 起 KJV 不再打包、按需下载）。
@MainActor
final class TranslationDownloader: ObservableObject {
    enum State: Equatable { case idle, downloading(Double), done, failed(String) }
    @Published private(set) var states: [String: State] = [:]
    private var tasks: [String: Task<Void, Never>] = [:]

    // 落盘位置由 ScriptureDatabase 定义（它要能脱离下载器单独编译）
    nonisolated static var directory: URL { ScriptureDatabase.installedDirectory }
    nonisolated static func localFile(_ id: String) -> URL { ScriptureDatabase.installedFile(id) }
    nonisolated static func isInstalled(_ id: String) -> Bool { ScriptureDatabase.isInstalled(id) }

    func state(_ id: String) -> State {
        if let s = states[id] { return s }
        return Self.isInstalled(id) ? .done : .idle
    }

    private static let safeIdPattern = try? NSRegularExpression(pattern: "^[A-Za-z0-9._-]{1,64}$")

    static func isValidTranslationId(_ id: String) -> Bool {
        let range = NSRange(id.startIndex..<id.endIndex, in: id)
        return Self.safeIdPattern?.firstMatch(in: id, range: range) != nil
    }

    /// 没装就下；已在下就等它
    func ensure(_ t: ScriptureTranslation) async -> Bool {
        // 目录里的下载地址写死了一条 media 线路，换到当前线路上
        guard t.delivery == .download else { return true }
        return await ensure(id: t.id, downloadUrl: t.downloadUrl)
    }

    /// D-359：支持内核动态传入任意合法译本 `id` + `downloadUrl` 下载离线 SQLite（新增译本免发版）。
    func ensure(id: String, downloadUrl: String) async -> Bool {
        guard Self.isValidTranslationId(id) else { return false }
        if Self.isInstalled(id) { states[id] = .done; return true }
        let rebased = Endpoints.rebasedMedia(downloadUrl.trimmingCharacters(in: .whitespacesAndNewlines))
        guard let url = URL(string: rebased), url.scheme?.lowercased() == "https" else { return false }
        if let running = tasks[id] { await running.value; return Self.isInstalled(id) }
        let task = Task { await self.download(id, from: url) }
        tasks[id] = task
        await task.value
        tasks[id] = nil
        return Self.isInstalled(id)
    }

    private func download(_ id: String, from url: URL) async {
        states[id] = .downloading(0)
        do {
            let (tmp, resp) = try await URLSession.shared.download(from: url, delegate: nil)
            guard let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
                states[id] = .failed("HTTP \((resp as? HTTPURLResponse)?.statusCode ?? 0)"); return
            }
            try PackStore.installSQLiteAtomically(from: tmp, to: Self.localFile(id))
            states[id] = .done
        } catch {
            states[id] = .failed(error.localizedDescription)
        }
    }
}
