// 由 tools/gen-music-catalog.mjs 从 apps/askbible-mobile/assets/content/music-companion.json 生成，勿手改。
// 49 首；内置 0 首，其余经 R2 点播。

/// 一首曲子。字段对应 RN 版 PlaybackTrack 里原生真正用到的那几项。
struct MusicTrack: Identifiable, Hashable {
    let id: String
    /// zh-CN 优先，回落 en / 纯字符串（resolveMusicLocalizedField）
    let title: String
    let titleEn: String
    /// 按界面语言：英文面用 titleEn（RN resolveMusicLocalizedField 反向）
    var localizedTitle: String { AppLocale.pick(title, titleEn) }
    let artist: String
    /// 已归一化的专辑名（inferTrackAlbum）
    let album: String
    /// companion 原始 src：/music/uploads/… 或 https 直链
    let src: String
    let durationSec: Int
    /// 安装包内置（assets/music/tracks）
    let bundled: Bool
}

enum MusicCatalog {
    /// 与 RN KNOWN_MUSIC_ALBUMS 同序
    static let albums = ["安静", "下午茶", "专注", "睡眠"]
    static let defaultAlbum = "安静"

    static let tracks: [MusicTrack] = [
        MusicTrack(id: "track-mt391okyjj4i", title: "安息在祢恩典中", titleEn: "Resting in Your Grace", artist: "", album: "安静", src: "/music/uploads/0e63e309c5fd4e518174ed84ee74b391.mp3", durationSec: 1679, bundled: false),
        MusicTrack(id: "track-mt4vkhb4aom4", title: "柔光之下", titleEn: "Beneath Soft Light", artist: "", album: "安静", src: "/music/uploads/60704b4a1e6f4b5cace44946a7a5e7a7.mp3", durationSec: 1299, bundled: false),
        MusicTrack(id: "track-mt4vkhbu1wrw", title: "我来到祢面前", titleEn: "I Come Before You", artist: "", album: "安静", src: "/music/uploads/8e06e21df4874da29bf327add75e6ff9.mp3", durationSec: 1485, bundled: false),
        MusicTrack(id: "track-mt4vkhcg5zla", title: "轻柔盼望", titleEn: "Gentle Hope", artist: "", album: "安静", src: "/music/uploads/248371d04d8c41caab390a6ef34256a0.mp3", durationSec: 1178, bundled: false),
        MusicTrack(id: "track-mt4vkhd762ua", title: "听我的祷告", titleEn: "Hear My Prayer", artist: "", album: "安静", src: "/music/uploads/1f260d08aac74d3c9a0f01459c99232b.mp3", durationSec: 1492, bundled: false),
        MusicTrack(id: "track-mt4w1bwhs1qa", title: "我心依靠祢", titleEn: "My Heart Trusts in You", artist: "", album: "安静", src: "/music/uploads/3861d48db2a14350a5cb98a749f2346a.mp3", durationSec: 1262, bundled: false),
        MusicTrack(id: "track-mpkljem5ewpo", title: "Dancing in the Afternoon Light", titleEn: "Dancing in the Afternoon Light", artist: "", album: "下午茶", src: "/music/uploads/e1e831706a454fc1ad5e444c5433786f.mp3", durationSec: 1869, bundled: false),
        MusicTrack(id: "track-mpknl837n9oq", title: "Grace-Filled Afternoon", titleEn: "Grace-Filled Afternoon", artist: "", album: "下午茶", src: "/music/uploads/faedc528e0f646978fab98008baa1614.mp3", durationSec: 1930, bundled: false),
        MusicTrack(id: "track-mpkpc8f7zrte", title: "Resting on a French Bench", titleEn: "Resting on a French Bench", artist: "", album: "下午茶", src: "/music/uploads/ad7ff29461ab49a89111b44081d94a14.mp3", durationSec: 2231, bundled: false),
        MusicTrack(id: "track-mprxst9jy82y", title: "Dappled Light", titleEn: "Dappled Light", artist: "", album: "下午茶", src: "/music/uploads/cf1dfaabe387401d846e09054aaee6d4.mp3", durationSec: 1593, bundled: false),
        MusicTrack(id: "track-mt9pw2r5b2f4", title: "盼望", titleEn: "Hope", artist: "", album: "安静", src: "/music/uploads/b2f450e29d90d7da5c6ea5b0bde6179c.mp3", durationSec: 1204, bundled: false),
        MusicTrack(id: "track-mt9pw2s4d203", title: "曙光", titleEn: "Dawn", artist: "", album: "安静", src: "/music/uploads/4d2034cad8aa3d6331427761311d5af5.mp3", durationSec: 1250, bundled: false),
        MusicTrack(id: "track-mt9pw2sf237f", title: "甜蜜的午后", titleEn: "Sweet Afternoon", artist: "", album: "下午茶", src: "/music/uploads/f237f7ba9cb2de512b766edc6d2927d1.mp3", durationSec: 1284, bundled: false),
        MusicTrack(id: "track-mt9pw2t4de2b", title: "跳动的音符", titleEn: "Dancing Notes", artist: "", album: "下午茶", src: "/music/uploads/4de2bfd66ca7188fb454e2d56a7f5137.mp3", durationSec: 1185, bundled: false),
        MusicTrack(id: "track-mt9pw2u59bed", title: "雨后的阳光", titleEn: "Sunshine After Rain", artist: "", album: "下午茶", src: "/music/uploads/59bed15791c93948cd0886084b5cea98.mp3", durationSec: 1336, bundled: false),
        MusicTrack(id: "track-mt9pw2v0e680", title: "秋天的清晨", titleEn: "Autumn Morning", artist: "", album: "下午茶", src: "/music/uploads/0e6806015042f3ddd3d99715da1aa847.mp3", durationSec: 1206, bundled: false),
        MusicTrack(id: "track-ly35ca8bcc28a5", title: "星夜安息", titleEn: "Starlight Sabbath Sleep", artist: "", album: "睡眠", src: "/music/uploads/ca8bcc28a5af9be4c07ba7bf9354a2ec.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly359fda37ae7f", title: "守望以色列的不打盹", titleEn: "The Keeper Never Slumbers", artist: "", album: "睡眠", src: "/music/uploads/9fda37ae7f05a38c9bd269a01f4c345f.mp3", durationSec: 113, bundled: false),
        MusicTrack(id: "track-ly35fcfa352747", title: "夜露无声", titleEn: "Silent Night Dew", artist: "", album: "睡眠", src: "/music/uploads/fcfa352747160bd8ba97978a9ad451f2.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly35d59726214c", title: "深宵平安", titleEn: "Deep Midnight Shalom", artist: "", album: "睡眠", src: "/music/uploads/d59726214c179b227bfd0a203747be44.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly35103330e83b", title: "月光下的橄榄园", titleEn: "Moonlit Olive Grove", artist: "", album: "睡眠", src: "/music/uploads/103330e83becb52944ce9d5a1852bce2.mp3", durationSec: 117, bundled: false),
        MusicTrack(id: "track-ly35c412e2626f", title: "睡梦亦香甜", titleEn: "Sweet Sleep Granted", artist: "", album: "睡眠", src: "/music/uploads/c412e2626f80a551a69aa212aef57288.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35610fe78422", title: "卸下一日重担", titleEn: "Laying Down Today's Burden", artist: "", album: "睡眠", src: "/music/uploads/610fe78422a397020e1cc1faeb0b94a0.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly351302374cf8", title: "夜幕下的牧场", titleEn: "Night Over the Pastures", artist: "", album: "睡眠", src: "/music/uploads/1302374cf8ea49ddcbf6ffa4c0da61ba.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly3535f3859010", title: "静夜羽翼", titleEn: "Sheltered Through the Dark", artist: "", album: "睡眠", src: "/music/uploads/35f385901044b5aaf9ea8d3ca6831291.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35f0ebf35031", title: "微光伴眠", titleEn: "Dim Lamp Beside the Bed", artist: "", album: "睡眠", src: "/music/uploads/f0ebf350312ce755ec54b8c3f9d300f0.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly353018c3b681", title: "安睡在恩典里", titleEn: "Asleep Within Grace", artist: "", album: "睡眠", src: "/music/uploads/3018c3b6817cb122e67feaeb5899cf6f.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly3527de46b0d4", title: "星辰低语", titleEn: "Quiet Stars Above", artist: "", album: "睡眠", src: "/music/uploads/27de46b0d4a92a72ebaa1a4e60ae7e6d.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35de4da5a2a9", title: "更深夜静", titleEn: "Stillness of the Night Watch", artist: "", album: "睡眠", src: "/music/uploads/de4da5a2a9f1cae22aaf8c5d5445c6bc.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35ce708cf1c0", title: "柔和夜风", titleEn: "Soft Nocturnal Breeze", artist: "", album: "睡眠", src: "/music/uploads/ce708cf1c09ae29b54b00b6cdda0073e.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35a51d5375a5", title: "旷野星空", titleEn: "Starry Desert Canopy", artist: "", album: "睡眠", src: "/music/uploads/a51d5375a5e62281e3c6129376ff9a9f.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly35f29c7a9159", title: "心怀平安入梦", titleEn: "Drifting into Peace", artist: "", album: "睡眠", src: "/music/uploads/f29c7a915942e43854d536d9ad342ec6.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly350135c1e9ff", title: "夜间歌唱的余韵", titleEn: "Fading Song in the Night", artist: "", album: "睡眠", src: "/music/uploads/0135c1e9ff06b5b048778ef7680a300f.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35d918b06be5", title: "深海般的宁静", titleEn: "Ocean Depth Tranquility", artist: "", album: "睡眠", src: "/music/uploads/d918b06be546cfe12c47dd745d5269b7.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly350785bde937", title: "伯利恒的夜空", titleEn: "Night Sky Over Bethlehem", artist: "", album: "睡眠", src: "/music/uploads/0785bde9377aba1ea0b49f40770eb26b.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35384912637e", title: "安稳到天亮", titleEn: "Safe Until Morning Light", artist: "", album: "睡眠", src: "/music/uploads/384912637e6351a39e749ca6e8133988.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly352a6ee4d3c4", title: "月影溪声", titleEn: "Moonshadow by the Stream", artist: "", album: "睡眠", src: "/music/uploads/2a6ee4d3c492e5dd6e0ffffe9b1f8216.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35fa8a7091d9", title: "静默到破晓", titleEn: "Hushed Until Sunrise", artist: "", album: "睡眠", src: "/music/uploads/fa8a7091d9d5b181692baed39e54e507.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly3535f63110d0", title: "晚星初现", titleEn: "First Evening Star", artist: "", album: "睡眠", src: "/music/uploads/35f63110d0b44d841dd9166648c2a1da.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly35d5e85340f9", title: "夜色如水", titleEn: "Night Cool as Water", artist: "", album: "睡眠", src: "/music/uploads/d5e85340f9b9098483307e79eb5415b0.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly351ee437172c", title: "安息长夜", titleEn: "Long Restful Night", artist: "", album: "睡眠", src: "/music/uploads/1ee437172cf66dc63dffa0a89a57f72d.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly358f6ce606ae", title: "专心仰望", titleEn: "Steadfast Focus", artist: "", album: "专注", src: "/music/uploads/8f6ce606aefdc0caf0888af54865481b.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35a32d41c379", title: "书案晨光", titleEn: "Morning Light on the Desk", artist: "", album: "专注", src: "/music/uploads/a32d41c379c9f69741662f400f494b4c.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35f89c45848f", title: "安静作工", titleEn: "Working with Quiet Hands", artist: "", album: "专注", src: "/music/uploads/f89c45848fd0054f0041c248bd88e83e.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly356d7d32682b", title: "清澈思绪", titleEn: "Clear Contemplative Mind", artist: "", album: "专注", src: "/music/uploads/6d7d32682bd977d828406ebc681e6b52.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly354cf11609f1", title: "研读的时刻", titleEn: "Hour of Quiet Study", artist: "", album: "专注", src: "/music/uploads/4cf11609f12290727aad006b5baac174.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly351b3424d918", title: "殷勤与平静", titleEn: "Diligence in Peace", artist: "", album: "专注", src: "/music/uploads/1b3424d918281b23adbb6a3907d3c45c.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35081c5702d5", title: "立定心志", titleEn: "Steadfast Purpose", artist: "", album: "专注", src: "/music/uploads/081c5702d5477c39542c134e43f38000.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly355d0e72efa0", title: "抄经人的书房", titleEn: "Scribe's Quiet Study", artist: "", album: "专注", src: "/music/uploads/5d0e72efa087a7bcedf0cf19b2fac78c.mp3", durationSec: 110, bundled: false),
    ]
}
