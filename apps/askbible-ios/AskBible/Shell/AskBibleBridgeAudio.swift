import Combine
import Foundation

/// D-47 `AskBibleBridge` 三路音频意图与状态快照扩展（保持主分发器精简 ≤ 400 行）。
extension AskBibleBridgeDispatcher {
    func handleAudioIntent(_ params: [String: Any]) -> [String: Any] {
        let stream = (params["stream"] as? String)?.lowercased() ?? ""
        let action = (params["action"] as? String)?.lowercased() ?? ""
        let payload = (params["payload"] as? [String: Any]) ?? [:]
        let _ = (params["origin"] as? String) ?? "kernel"

        switch stream {
        case "music":
            applyMusicIntent(action: action, payload: payload)
        case "scripture", "chapter":
            applyScriptureIntent(action: action, payload: payload)
        case "verse":
            applyVerseIntent(action: action, payload: payload)
        case "ambient":
            applyAmbientIntent(action: action, payload: payload)
        default:
            break
        }

        let snapshot = currentAudioSnapshot()
        emit(event: "audio.state", payload: snapshot)
        return ["ok": true, "state": snapshot]
    }

    private func applyMusicIntent(action: String, payload: [String: Any]) {
        switch action {
        case "play", "resume":
            let rawUrl = (payload["url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            if !rawUrl.isEmpty, let resolvedURL = MusicAudioSource.remoteURL(rawUrl) {
                let title = (payload["title"] as? String) ?? ""
                let artist = (payload["artist"] as? String) ?? ""
                let album = (payload["album"] as? String) ?? (payload["albumId"] as? String)
                let trackId = payload["trackId"] as? String
                musicPlayer?.playDirect(url: resolvedURL, title: title, artist: artist, album: album, trackId: trackId)
                return
            }
            if let trackId = (payload["trackId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
               !trackId.isEmpty,
               let idx = musicPlayer?.catalogTracks.firstIndex(where: { $0.id == trackId }) {
                musicPlayer?.select(index: idx)
                return
            }
            if let album = (payload["album"] as? String) ?? (payload["albumId"] as? String) {
                musicPlayer?.selectAlbum(album)
            }
            if let idx = (payload["trackIndex"] as? NSNumber)?.intValue {
                musicPlayer?.select(index: idx)
            } else {
                musicPlayer?.resume()
            }
        case "pause", "stop": musicPlayer?.pause()
        case "toggle": musicPlayer?.toggle()
        case "next": musicPlayer?.next()
        case "previous", "prev": musicPlayer?.previous()
        case "seek":
            if let sec = (payload["seconds"] as? NSNumber)?.doubleValue { musicPlayer?.seek(to: sec) }
            else if let ratio = (payload["ratio"] as? NSNumber)?.doubleValue { musicPlayer?.seek(ratio: ratio) }
        case "selectalbum":
            if let album = payload["album"] as? String { musicPlayer?.selectAlbum(album) }
        case "togglerepeatone": musicPlayer?.toggleRepeatOne()
        case "togglerepeatall": musicPlayer?.toggleRepeatAll()
        case "setsleeptimer":
            let mins = (payload["minutes"] as? NSNumber)?.intValue ?? 0
            if let onSetSleepTimer { onSetSleepTimer(max(0, mins)) }
            else { musicPlayer?.setSleepTimer(minutes: mins > 0 ? mins : nil) }
        default: break
        }
    }

    private func applyScriptureIntent(action: String, payload: [String: Any]) {
        switch action {
        case "play", "resume":
            let rawUrl = (payload["url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let parsedQueue = Self.parseChapterQueue(payload["queue"])
            if !parsedQueue.isEmpty {
                chapterAudio?.setQueue(parsedQueue)
            } else if !rawUrl.isEmpty || ((payload["bookId"] as? String)?.isEmpty == false) {
                chapterAudio?.setQueue([])
            }
            if !rawUrl.isEmpty,
               let directURL = URL(string: rawUrl),
               directURL.scheme?.lowercased() == "https" {
                let bookId = ((payload["bookId"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
                let chapter = (payload["chapter"] as? NSNumber)?.intValue ?? 0
                let tid = (payload["translationId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                let key = !bookId.isEmpty && chapter >= 1 ? "\(tid).\(bookId).\(chapter)" : rawUrl
                let rawTitle = (payload["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                let title = rawTitle.isEmpty ? (bookId.isEmpty ? "AskBible" : "\(bookId) \(chapter)") : rawTitle
                chapterAudio?.load(
                    url: directURL,
                    key: key,
                    title: title,
                    translationId: tid,
                    bookId: bookId,
                    chapter: chapter,
                    autoPlay: true
                )
                return
            }
            if let bookId = payload["bookId"] as? String, !bookId.isEmpty,
               let chapter = (payload["chapter"] as? NSNumber)?.intValue, chapter >= 1 {
                let tid = (payload["translationId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
                if let onLoadChapterAudio { onLoadChapterAudio(bookId, chapter, tid, true) }
                else { onOpenChapter?(bookId, chapter) }
            } else {
                chapterAudio?.resume()
            }
        case "pause", "stop": chapterAudio?.pause()
        case "toggle": chapterAudio?.toggle()
        case "next": chapterAudio?.onSkipNext?()
        case "previous", "prev": chapterAudio?.seek(to: 0)
        case "seek":
            if let sec = (payload["seconds"] as? NSNumber)?.doubleValue { chapterAudio?.seek(to: sec) }
        case "cyclerate": chapterAudio?.cycleRate()
        case "setrate":
            if let rate = (payload["rate"] as? NSNumber)?.floatValue { chapterAudio?.rate = rate }
        case "cycleloop": chapterAudio?.cycleLoop()
        case "setsleeptimer":
            let mins = (payload["minutes"] as? NSNumber)?.intValue ?? 0
            if let onSetSleepTimer { onSetSleepTimer(max(0, mins)) }
            else { chapterAudio?.setSleepTimer(minutes: mins > 0 ? mins : nil) }
        default: break
        }
    }

    private func applyVerseIntent(action: String, payload: [String: Any]) {
        switch action {
        case "play", "start", "resume":
            let rawUrl = (payload["url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            if !rawUrl.isEmpty,
               let directURL = URL(string: rawUrl),
               directURL.scheme?.lowercased() == "https" {
                homeController?.playDirect(
                    url: directURL,
                    verseKey: payload["verseKey"] as? String,
                    title: payload["title"] as? String
                )
            } else {
                homeController?.startVoice()
            }
        case "pause", "stop": homeController?.stopVoice()
        case "toggle": homeController?.toggleVoice()
        case "next": homeController?.advance(play: homeController?.voiceOn ?? false)
        case "setsleeptimer":
            let mins = (payload["minutes"] as? NSNumber)?.intValue ?? 0
            if let onSetSleepTimer { onSetSleepTimer(max(0, mins)) }
            else { homeController?.setSleepTimer(minutes: mins > 0 ? mins : nil) }
        default: break
        }
    }

    private func applyAmbientIntent(action: String, payload: [String: Any]) {
        if let vol = (payload["volume"] as? NSNumber)?.doubleValue {
            ambientPlayer?.volume = max(0, min(1, vol))
        }
        switch action {
        case "play", "start", "resume":
            let rawId = (payload["slotId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let resolvedId = rawId.isEmpty ? AmbientScenes.defaultSlotId : rawId
            let urlStr = payload["url"] as? String
            let title = payload["title"] as? String
            let gain = (payload["gain"] as? NSNumber)?.floatValue
            ambientPlayer?.start(slotId: resolvedId, urlString: urlStr, title: title, gain: gain)
        case "pause", "stop":
            ambientPlayer?.stop()
        case "toggle":
            ambientPlayer?.toggle()
        case "setvolume":
            break
        default:
            break
        }
    }

    func currentAudioSnapshot() -> [String: Any] {
        var music: [String: Any] = [
            "isPlaying": musicPlayer?.isPlaying ?? false,
            "isLoading": musicPlayer?.isLoading ?? false,
            "album": musicPlayer?.album ?? "",
            "currentTime": musicPlayer?.currentTime ?? 0,
            "duration": musicPlayer?.displayDuration ?? 0,
            "repeatMode": musicPlayer?.repeatMode.rawValue ?? "all",
        ]
        if let track = musicPlayer?.track {
            music["trackId"] = track.id
            music["title"] = track.localizedTitle
            music["artist"] = track.artist
        }

        var scripture: [String: Any] = [
            "isPlaying": chapterAudio?.isPlaying ?? false,
            "isLoading": chapterAudio?.isLoading ?? false,
            "loadedKey": chapterAudio?.loadedKey ?? "",
            "title": chapterAudio?.nowPlayingTitle ?? "",
            "currentTime": chapterAudio?.currentTime ?? 0,
            "duration": chapterAudio?.duration ?? 0,
            "rate": Double(chapterAudio?.rate ?? 1.0),
            "loopMode": chapterAudio?.loopMode.rawValue ?? "forward",
        ]
        if let activeVerse = chapterAudio?.activeVerse {
            scripture["activeVerse"] = activeVerse
        }
        if let bookId = chapterAudio?.loadedBookId, !bookId.isEmpty {
            scripture["bookId"] = bookId
        }
        if let chapter = chapterAudio?.loadedChapter, chapter >= 1 {
            scripture["chapter"] = chapter
        }
        if let tid = chapterAudio?.loadedTranslationId, !tid.isEmpty {
            scripture["translationId"] = tid
        }

        let verse: [String: Any] = [
            "voiceOn": homeController?.voiceOn ?? false,
            "isPlaying": homeController?.player.isPlaying ?? false,
            "verseKey": homeController?.verseKey ?? "",
            "reference": homeController?.verse.reference ?? "",
            "text": homeController?.verse.text ?? "",
        ]

        let ambient: [String: Any] = [
            "isOn": ambientPlayer?.isOn ?? false,
            "slotId": ambientPlayer?.slotId ?? "",
            "volume": ambientPlayer?.volume ?? 1.0,
        ]

        return ["music": music, "scripture": scripture, "verse": verse, "ambient": ambient]
    }

    func observeAudioStreams() {
        cancellables.removeAll()
        let scheduleEmit = { [weak self] in
            guard let self, !self.audioEmitScheduled else { return }
            self.audioEmitScheduled = true
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                self.audioEmitScheduled = false
                self.emitAudioState()
            }
        }
        chapterAudio?.objectWillChange.sink { _ in scheduleEmit() }.store(in: &cancellables)
        musicPlayer?.objectWillChange.sink { _ in scheduleEmit() }.store(in: &cancellables)
        homeController?.objectWillChange.sink { _ in scheduleEmit() }.store(in: &cancellables)
        homeController?.player.objectWillChange.sink { _ in scheduleEmit() }.store(in: &cancellables)
        ambientPlayer?.objectWillChange.sink { _ in scheduleEmit() }.store(in: &cancellables)
    }

    private static func parseChapterQueue(_ raw: Any?) -> [ChapterAudioPlayer.QueuedChapter] {
        guard let list = raw as? [[String: Any]] else { return [] }
        var out: [ChapterAudioPlayer.QueuedChapter] = []
        for item in list {
            let rawUrl = (item["url"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            guard !rawUrl.isEmpty,
                  let url = URL(string: rawUrl),
                  url.scheme?.lowercased() == "https" else { continue }
            let bookId = ((item["bookId"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            let chapter = (item["chapter"] as? NSNumber)?.intValue ?? 0
            let tid = (item["translationId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let key = !bookId.isEmpty && chapter >= 1 ? "\(tid).\(bookId).\(chapter)" : rawUrl
            let rawTitle = (item["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            let title = rawTitle.isEmpty ? (bookId.isEmpty ? "AskBible" : "\(bookId) \(chapter)") : rawTitle
            out.append(ChapterAudioPlayer.QueuedChapter(
                url: url,
                key: key,
                title: title,
                translationId: tid,
                bookId: bookId,
                chapter: chapter
            ))
        }
        return out
    }
}
