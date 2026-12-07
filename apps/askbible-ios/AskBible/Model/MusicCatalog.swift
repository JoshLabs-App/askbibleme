// 由 tools/gen-music-catalog.mjs 从 apps/askbible-mobile/assets/content/music-companion.json 生成，勿手改。
// 112 首；内置 0 首，其余经 R2 点播。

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
        MusicTrack(id: "track-ly353cc85237ce", title: "晨光弱音钢琴", titleEn: "Stillness Before Dawn", artist: "", album: "安静", src: "/music/uploads/3cc85237cee4237c2e7cf30d7b0a5332.mp3", durationSec: 114, bundled: false),
        MusicTrack(id: "track-ly35d5061c1f80", title: "静默恩典弦乐", titleEn: "Unfolding Grace", artist: "", album: "安静", src: "/music/uploads/d5061c1f804fdc7fffa9fb46b36850fc.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly35de62414a0b", title: "溪畔竖琴与木吉他", titleEn: "Evening Sabbath Rest", artist: "", album: "安静", src: "/music/uploads/de62414a0bdfa19f9adf4b96066ba52e.mp3", durationSec: 102, bundled: false),
        MusicTrack(id: "track-ly3521c8e78edd", title: "青草地上", titleEn: "In Green Pastures", artist: "", album: "安静", src: "/music/uploads/21c8e78eddac7fa3d4a2cc61eabcf95b.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly35df1dd8be1e", title: "可安歇的水边", titleEn: "Beside Still Waters", artist: "", album: "安静", src: "/music/uploads/df1dd8be1e753b60c0b1e8955cac51d9.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly359c91467661", title: "你们要休息", titleEn: "Be Still and Know", artist: "", album: "安静", src: "/music/uploads/9c9146766108b1ce8cf175e5b10a5d60.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35c58904010d", title: "清晨的甘露", titleEn: "Morning Dew of Grace", artist: "", album: "安静", src: "/music/uploads/c58904010d9e33ddfd4ea17ae1f0e50c.mp3", durationSec: 101, bundled: false),
        MusicTrack(id: "track-ly357ed0e67ccc", title: "内室的微声", titleEn: "Gentle Whisper Within", artist: "", album: "安静", src: "/music/uploads/7ed0e67ccc20ef5f2bbc2da824ec5620.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly35272823224f", title: "橄榄树下的宁静", titleEn: "Quiet Beneath the Olives", artist: "", album: "安静", src: "/music/uploads/272823224f02ae76e2b82ad5848cf08d.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly355dec903da3", title: "圣所的微光", titleEn: "Sanctuary Soft Light", artist: "", album: "安静", src: "/music/uploads/5dec903da3c5278200965e15ac4bb3f2.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly354a9e1d8e1d", title: "苏醒我的灵魂", titleEn: "Restoring My Soul", artist: "", album: "安静", src: "/music/uploads/4a9e1d8e1da312b6e1a02a5be83a58ba.mp3", durationSec: 103, bundled: false),
        MusicTrack(id: "track-ly3517316299e7", title: "隐密处的平安", titleEn: "Peace in the Secret Place", artist: "", album: "安静", src: "/music/uploads/17316299e76642c95858c1b2dd954acd.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly350c0ea72896", title: "翅膀荫下", titleEn: "Under the Shadow of Wings", artist: "", album: "安静", src: "/music/uploads/0c0ea728967c5eb7f79d06ac752b705e.mp3", durationSec: 104, bundled: false),
        MusicTrack(id: "track-ly358725b76d87", title: "旷野的清泉", titleEn: "Springs in the Wilderness", artist: "", album: "安静", src: "/music/uploads/8725b76d872141acee080e338e455af7.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly357feb21da39", title: "仰望晨星", titleEn: "Looking to the Morning Star", artist: "", album: "安静", src: "/music/uploads/7feb21da396fb7190e9b7f4513599871.mp3", durationSec: 115, bundled: false),
        MusicTrack(id: "track-ly3579e1cf8a5e", title: "静水深流", titleEn: "Deep Still Waters", artist: "", album: "安静", src: "/music/uploads/79e1cf8a5e7726b18c1ad0c6d8b176ae.mp3", durationSec: 111, bundled: false),
        MusicTrack(id: "track-ly3563745c4a8f", title: "心灵的避难所", titleEn: "Refuge of the Heart", artist: "", album: "安静", src: "/music/uploads/63745c4a8ff196e53f1c3b0f0e8d8d93.mp3", durationSec: 104, bundled: false),
        MusicTrack(id: "track-ly35214940016e", title: "破晓前的仰望", titleEn: "Watch Before Daybreak", artist: "", album: "安静", src: "/music/uploads/214940016e9199df5c5c4cd6e6ffb2f6.mp3", durationSec: 104, bundled: false),
        MusicTrack(id: "track-ly3596a446bec0", title: "恩典如露降临", titleEn: "Grace Falling Like Dew", artist: "", album: "安静", src: "/music/uploads/96a446bec021afdbec66245650365e90.mp3", durationSec: 101, bundled: false),
        MusicTrack(id: "track-ly35f454779e62", title: "柔和谦卑的心", titleEn: "Gentle and Lowly Heart", artist: "", album: "安静", src: "/music/uploads/f454779e62eb93850ff131340039af6f.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly3585c244f781", title: "加利利湖的清晨", titleEn: "Dawn on Lake Galilee", artist: "", album: "安静", src: "/music/uploads/85c244f7818ef0c2f72dce9f3eee608c.mp3", durationSec: 102, bundled: false),
        MusicTrack(id: "track-ly35cfe0943de3", title: "安静等候祢", titleEn: "Waiting Quietly for You", artist: "", album: "安静", src: "/music/uploads/cfe0943de3e464d53382b5be00d20ee7.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly3500c0421a53", title: "灯火微明", titleEn: "Soft Lamp at Twilight", artist: "", album: "安静", src: "/music/uploads/00c0421a5389d4fc16f15baf5b7b2d58.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly3539641c3464", title: "山谷中的百合", titleEn: "Lily of the Valley", artist: "", album: "安静", src: "/music/uploads/39641c34640130aae4c411431d5cb456.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35e507119e22", title: "不住的思念", titleEn: "Abiding Meditation", artist: "", album: "安静", src: "/music/uploads/e507119e22736c4ab7bd9453cd54a5ba.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly357b78404dae", title: "平静的港湾", titleEn: "Haven of Stillness", artist: "", album: "安静", src: "/music/uploads/7b78404dae1010606ca4c606fc4bbd8e.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly3570493529e2", title: "微风拂过麦田", titleEn: "Breeze Across the Grain", artist: "", album: "安静", src: "/music/uploads/70493529e2f7ee98dd3db7cbcdd9ba60.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly35d5b765996a", title: "帐幕里的安息", titleEn: "Rest Within the Tent", artist: "", album: "安静", src: "/music/uploads/d5b765996aad813ac123f98dcb60bb38.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35c18249f4a0", title: "清心的人", titleEn: "Pure in Heart", artist: "", album: "安静", src: "/music/uploads/c18249f4a0c313dd096d00c7bf73ded8.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly358f06318bf6", title: "牧人的看顾", titleEn: "Shepherd's Tender Watch", artist: "", album: "安静", src: "/music/uploads/8f06318bf6c522d497a7acc2fe551853.mp3", durationSec: 101, bundled: false),
        MusicTrack(id: "track-ly354810ff1891", title: "晨祷的呼吸", titleEn: "Breath of Morning Prayer", artist: "", album: "安静", src: "/music/uploads/4810ff18913e6e57c80e62c93f1b3453.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35afc7f62dc3", title: "恩慈的日光", titleEn: "Sunlight of Lovingkindness", artist: "", album: "安静", src: "/music/uploads/afc7f62dc350530457a4e2f458b5fd74.mp3", durationSec: 106, bundled: false),
        MusicTrack(id: "track-ly35191acc9d2f", title: "静夜默想", titleEn: "Meditation in the Watch", artist: "", album: "安静", src: "/music/uploads/191acc9d2fdef5575b1ab3ad2ad3b3d0.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly3500048f41b2", title: "生命河畔", titleEn: "By the River of Life", artist: "", album: "安静", src: "/music/uploads/00048f41b20f052ba3509f02bbe2c83a.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly350b2495e659", title: "古道微风", titleEn: "Wind Along the Ancient Path", artist: "", album: "安静", src: "/music/uploads/0b2495e6598a7f394a6f6136d3609c51.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly3563d051b933", title: "蒙福的清晨", titleEn: "Blessed Morning Hour", artist: "", album: "安静", src: "/music/uploads/63d051b9336f94d9480724cee4b82c3a.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35f5a9c9a9ad", title: "信实的脚踪", titleEn: "Footsteps of Faithfulness", artist: "", album: "安静", src: "/music/uploads/f5a9c9a9ad50ada9b76417e18faef418.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly35988b68d6fa", title: "恩言如蜜", titleEn: "Words Sweeter Than Honey", artist: "", album: "安静", src: "/music/uploads/988b68d6fa90cf2ea812b606faef6095.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35732d95f64c", title: "静听主声", titleEn: "Listening in the Quiet", artist: "", album: "安静", src: "/music/uploads/732d95f64ccfd9f9417c2094650d587d.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly35ccfe06c8bb", title: "禾场上的晚风", titleEn: "Evening Breeze on the Threshing Floor", artist: "", album: "安静", src: "/music/uploads/ccfe06c8bbf49ce04ff019e9a7420817.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly358ce240f36d", title: "柔和的安慰", titleEn: "Tender Consolation", artist: "", album: "安静", src: "/music/uploads/8ce240f36d493aeff0ed04991013a778.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35c71970f26a", title: "云柱的引领", titleEn: "Guided by the Cloud", artist: "", album: "安静", src: "/music/uploads/c71970f26a20e39257bb495fba6f3658.mp3", durationSec: 104, bundled: false),
        MusicTrack(id: "track-ly3589dc59b3ab", title: "心中安静", titleEn: "Quietness of Spirit", artist: "", album: "安静", src: "/music/uploads/89dc59b3ab385b747f352229ceb947b6.mp3", durationSec: 103, bundled: false),
        MusicTrack(id: "track-ly35210c725699", title: "旷野开道路", titleEn: "Way in the Quiet Desert", artist: "", album: "安静", src: "/music/uploads/210c7256990c9ff982ba4e99ad92297c.mp3", durationSec: 102, bundled: false),
        MusicTrack(id: "track-ly35844851f993", title: "伯大尼的黄昏", titleEn: "Dusk Over Bethany", artist: "", album: "安静", src: "/music/uploads/844851f9934f455e04d852955620aafd.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly351f551c0e8a", title: "怜悯每早晨都是新的", titleEn: "Mercies New Every Morning", artist: "", album: "安静", src: "/music/uploads/1f551c0e8a77890b4f622b1634663104.mp3", durationSec: 111, bundled: false),
        MusicTrack(id: "track-ly35d1bf6b5d25", title: "得力在乎平静", titleEn: "Strength in Quietness", artist: "", album: "安静", src: "/music/uploads/d1bf6b5d250d56c7eae1c5b412446fa4.mp3", durationSec: 117, bundled: false),
        MusicTrack(id: "track-ly359aeb2800ee", title: "归回安息", titleEn: "Returning to Rest", artist: "", album: "安静", src: "/music/uploads/9aeb2800eedfbdba4f23f1b155debdd3.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly3520ece43f2f", title: "溪水潺潺", titleEn: "Murmur of the Brook", artist: "", album: "安静", src: "/music/uploads/20ece43f2f399ad18dd8cb2e79abbe8d.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly3550b94b6679", title: "圣山朝露", titleEn: "Morning Dew on the Hill", artist: "", album: "安静", src: "/music/uploads/50b94b667937e92772b45c815de52faa.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly358e39a97e0e", title: "灯台微光", titleEn: "Glow of the Lampstand", artist: "", album: "安静", src: "/music/uploads/8e39a97e0eb64fba7255626ac371c3cc.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35566b5389c2", title: "藏在主里面", titleEn: "Hidden in Your Presence", artist: "", album: "安静", src: "/music/uploads/566b5389c24c4a8b59eee05cea221996.mp3", durationSec: 107, bundled: false),
        MusicTrack(id: "track-ly350f1d2ae058", title: "温柔的医治", titleEn: "Gentle Healing Touch", artist: "", album: "安静", src: "/music/uploads/0f1d2ae058816c23ebc922005567e123.mp3", durationSec: 112, bundled: false),
        MusicTrack(id: "track-ly359908dbe62d", title: "平安如江河", titleEn: "Peace Like a Quiet River", artist: "", album: "安静", src: "/music/uploads/9908dbe62da3fdcd7239b77e4da8c5f6.mp3", durationSec: 104, bundled: false),
        MusicTrack(id: "track-ly35d840ef51fe", title: "秋雨之福", titleEn: "Blessing of Autumn Rain", artist: "", album: "安静", src: "/music/uploads/d840ef51fe5dc7fdc9e3be4d339e219e.mp3", durationSec: 112, bundled: false),
        MusicTrack(id: "track-ly3554747c4192", title: "迦密山海风", titleEn: "Sea Breeze on Carmel", artist: "", album: "安静", src: "/music/uploads/54747c4192c956d99000cd076ad976cf.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly35313affaad4", title: "守望者的黎明", titleEn: "Watchman's Quiet Dawn", artist: "", album: "安静", src: "/music/uploads/313affaad489f3753f19d38ac9d7e425.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly3514815c138c", title: "恩典的留白", titleEn: "Spacious Grace", artist: "", album: "安静", src: "/music/uploads/14815c138c70e3e60287353dd504896c.mp3", durationSec: 109, bundled: false),
        MusicTrack(id: "track-ly3588b4f76cc0", title: "静谧书卷", titleEn: "Unrolled Scroll in Silence", artist: "", album: "安静", src: "/music/uploads/88b4f76cc060300ff7889da8c60dab0a.mp3", durationSec: 105, bundled: false),
        MusicTrack(id: "track-ly354b76382782", title: "以马忤斯的暮色", titleEn: "Twilight Road to Emmaus", artist: "", album: "安静", src: "/music/uploads/4b763827823367222603e20be9f4cebe.mp3", durationSec: 108, bundled: false),
        MusicTrack(id: "track-ly35f813d0dfa9", title: "不住的平安", titleEn: "Unceasing Shalom", artist: "", album: "安静", src: "/music/uploads/f813d0dfa911f7cd093d9945f2df5ba5.mp3", durationSec: 101, bundled: false),
        MusicTrack(id: "track-ly35566b1c6f94", title: "清澈的眼目", titleEn: "Clear Quiet Gaze", artist: "", album: "安静", src: "/music/uploads/566b1c6f943acb544eccb9946da006d3.mp3", durationSec: 110, bundled: false),
        MusicTrack(id: "track-ly3532c00cd5dc", title: "约旦河畔的芦苇", titleEn: "Reeds Along the Jordan", artist: "", album: "安静", src: "/music/uploads/32c00cd5dca6f8ee88613d51e0bf5528.mp3", durationSec: 105, bundled: false),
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
