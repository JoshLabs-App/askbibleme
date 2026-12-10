// 由 tools/gen-music-catalog.mjs 从 apps/askbible-mobile/assets/content/music-companion.json 生成，勿手改。
// 49 首；内置 0 首，其余经 R2 点播。
package me.askbible.native_.data

/** 一首曲子。字段对应 RN 版 PlaybackTrack 里原生真正用到的那几项。 */
data class MusicTrack(
    val id: String,
    /** zh-CN 优先，回落 en / 纯字符串（resolveMusicLocalizedField） */
    val title: String,
    val titleEn: String,
    val artist: String,
    /** 已归一化的专辑名（inferTrackAlbum） */
    val album: String,
    /** companion 原始 src：/music/uploads/… 或 https 直链 */
    val src: String,
    val durationSec: Int,
    /** 安装包内置（assets/music） */
    val bundled: Boolean,
) {
    /** 按界面语言：英文面用 titleEn（RN resolveMusicLocalizedField 反向） */
    val localizedTitle: String get() = AppLocale.pick(title, titleEn)
}

object MusicCatalog {
    /** 与 RN KNOWN_MUSIC_ALBUMS 同序 */
    val albums = listOf("安静", "下午茶", "专注", "睡眠")
    const val DEFAULT_ALBUM = "安静"

    val tracks: List<MusicTrack> = listOf(
        MusicTrack("track-mt391okyjj4i", "安息在祢恩典中", "Resting in Your Grace", "", "安静", "/music/uploads/0e63e309c5fd4e518174ed84ee74b391.mp3", 1679, false),
        MusicTrack("track-mt4vkhb4aom4", "柔光之下", "Beneath Soft Light", "", "安静", "/music/uploads/60704b4a1e6f4b5cace44946a7a5e7a7.mp3", 1299, false),
        MusicTrack("track-mt4vkhbu1wrw", "我来到祢面前", "I Come Before You", "", "安静", "/music/uploads/8e06e21df4874da29bf327add75e6ff9.mp3", 1485, false),
        MusicTrack("track-mt4vkhcg5zla", "轻柔盼望", "Gentle Hope", "", "安静", "/music/uploads/248371d04d8c41caab390a6ef34256a0.mp3", 1178, false),
        MusicTrack("track-mt4vkhd762ua", "听我的祷告", "Hear My Prayer", "", "安静", "/music/uploads/1f260d08aac74d3c9a0f01459c99232b.mp3", 1492, false),
        MusicTrack("track-mt4w1bwhs1qa", "我心依靠祢", "My Heart Trusts in You", "", "安静", "/music/uploads/3861d48db2a14350a5cb98a749f2346a.mp3", 1262, false),
        MusicTrack("track-mpkljem5ewpo", "Dancing in the Afternoon Light", "Dancing in the Afternoon Light", "", "下午茶", "/music/uploads/e1e831706a454fc1ad5e444c5433786f.mp3", 1869, false),
        MusicTrack("track-mpknl837n9oq", "Grace-Filled Afternoon", "Grace-Filled Afternoon", "", "下午茶", "/music/uploads/faedc528e0f646978fab98008baa1614.mp3", 1930, false),
        MusicTrack("track-mpkpc8f7zrte", "Resting on a French Bench", "Resting on a French Bench", "", "下午茶", "/music/uploads/ad7ff29461ab49a89111b44081d94a14.mp3", 2231, false),
        MusicTrack("track-mprxst9jy82y", "Dappled Light", "Dappled Light", "", "下午茶", "/music/uploads/cf1dfaabe387401d846e09054aaee6d4.mp3", 1593, false),
        MusicTrack("track-mt9pw2r5b2f4", "盼望", "Hope", "", "安静", "/music/uploads/b2f450e29d90d7da5c6ea5b0bde6179c.mp3", 1204, false),
        MusicTrack("track-mt9pw2s4d203", "曙光", "Dawn", "", "安静", "/music/uploads/4d2034cad8aa3d6331427761311d5af5.mp3", 1250, false),
        MusicTrack("track-mt9pw2sf237f", "甜蜜的午后", "Sweet Afternoon", "", "下午茶", "/music/uploads/f237f7ba9cb2de512b766edc6d2927d1.mp3", 1284, false),
        MusicTrack("track-mt9pw2t4de2b", "跳动的音符", "Dancing Notes", "", "下午茶", "/music/uploads/4de2bfd66ca7188fb454e2d56a7f5137.mp3", 1185, false),
        MusicTrack("track-mt9pw2u59bed", "雨后的阳光", "Sunshine After Rain", "", "下午茶", "/music/uploads/59bed15791c93948cd0886084b5cea98.mp3", 1336, false),
        MusicTrack("track-mt9pw2v0e680", "秋天的清晨", "Autumn Morning", "", "下午茶", "/music/uploads/0e6806015042f3ddd3d99715da1aa847.mp3", 1206, false),
        MusicTrack("track-ly35ca8bcc28a5", "星夜安息", "Starlight Sabbath Sleep", "", "睡眠", "/music/uploads/ca8bcc28a5af9be4c07ba7bf9354a2ec.mp3", 108, false),
        MusicTrack("track-ly359fda37ae7f", "守望以色列的不打盹", "The Keeper Never Slumbers", "", "睡眠", "/music/uploads/9fda37ae7f05a38c9bd269a01f4c345f.mp3", 113, false),
        MusicTrack("track-ly35fcfa352747", "夜露无声", "Silent Night Dew", "", "睡眠", "/music/uploads/fcfa352747160bd8ba97978a9ad451f2.mp3", 106, false),
        MusicTrack("track-ly35d59726214c", "深宵平安", "Deep Midnight Shalom", "", "睡眠", "/music/uploads/d59726214c179b227bfd0a203747be44.mp3", 109, false),
        MusicTrack("track-ly35103330e83b", "月光下的橄榄园", "Moonlit Olive Grove", "", "睡眠", "/music/uploads/103330e83becb52944ce9d5a1852bce2.mp3", 117, false),
        MusicTrack("track-ly35c412e2626f", "睡梦亦香甜", "Sweet Sleep Granted", "", "睡眠", "/music/uploads/c412e2626f80a551a69aa212aef57288.mp3", 107, false),
        MusicTrack("track-ly35610fe78422", "卸下一日重担", "Laying Down Today's Burden", "", "睡眠", "/music/uploads/610fe78422a397020e1cc1faeb0b94a0.mp3", 108, false),
        MusicTrack("track-ly351302374cf8", "夜幕下的牧场", "Night Over the Pastures", "", "睡眠", "/music/uploads/1302374cf8ea49ddcbf6ffa4c0da61ba.mp3", 106, false),
        MusicTrack("track-ly3535f3859010", "静夜羽翼", "Sheltered Through the Dark", "", "睡眠", "/music/uploads/35f385901044b5aaf9ea8d3ca6831291.mp3", 105, false),
        MusicTrack("track-ly35f0ebf35031", "微光伴眠", "Dim Lamp Beside the Bed", "", "睡眠", "/music/uploads/f0ebf350312ce755ec54b8c3f9d300f0.mp3", 110, false),
        MusicTrack("track-ly353018c3b681", "安睡在恩典里", "Asleep Within Grace", "", "睡眠", "/music/uploads/3018c3b6817cb122e67feaeb5899cf6f.mp3", 105, false),
        MusicTrack("track-ly3527de46b0d4", "星辰低语", "Quiet Stars Above", "", "睡眠", "/music/uploads/27de46b0d4a92a72ebaa1a4e60ae7e6d.mp3", 105, false),
        MusicTrack("track-ly35de4da5a2a9", "更深夜静", "Stillness of the Night Watch", "", "睡眠", "/music/uploads/de4da5a2a9f1cae22aaf8c5d5445c6bc.mp3", 107, false),
        MusicTrack("track-ly35ce708cf1c0", "柔和夜风", "Soft Nocturnal Breeze", "", "睡眠", "/music/uploads/ce708cf1c09ae29b54b00b6cdda0073e.mp3", 108, false),
        MusicTrack("track-ly35a51d5375a5", "旷野星空", "Starry Desert Canopy", "", "睡眠", "/music/uploads/a51d5375a5e62281e3c6129376ff9a9f.mp3", 109, false),
        MusicTrack("track-ly35f29c7a9159", "心怀平安入梦", "Drifting into Peace", "", "睡眠", "/music/uploads/f29c7a915942e43854d536d9ad342ec6.mp3", 109, false),
        MusicTrack("track-ly350135c1e9ff", "夜间歌唱的余韵", "Fading Song in the Night", "", "睡眠", "/music/uploads/0135c1e9ff06b5b048778ef7680a300f.mp3", 107, false),
        MusicTrack("track-ly35d918b06be5", "深海般的宁静", "Ocean Depth Tranquility", "", "睡眠", "/music/uploads/d918b06be546cfe12c47dd745d5269b7.mp3", 105, false),
        MusicTrack("track-ly350785bde937", "伯利恒的夜空", "Night Sky Over Bethlehem", "", "睡眠", "/music/uploads/0785bde9377aba1ea0b49f40770eb26b.mp3", 105, false),
        MusicTrack("track-ly35384912637e", "安稳到天亮", "Safe Until Morning Light", "", "睡眠", "/music/uploads/384912637e6351a39e749ca6e8133988.mp3", 109, false),
        MusicTrack("track-ly352a6ee4d3c4", "月影溪声", "Moonshadow by the Stream", "", "睡眠", "/music/uploads/2a6ee4d3c492e5dd6e0ffffe9b1f8216.mp3", 108, false),
        MusicTrack("track-ly35fa8a7091d9", "静默到破晓", "Hushed Until Sunrise", "", "睡眠", "/music/uploads/fa8a7091d9d5b181692baed39e54e507.mp3", 108, false),
        MusicTrack("track-ly3535f63110d0", "晚星初现", "First Evening Star", "", "睡眠", "/music/uploads/35f63110d0b44d841dd9166648c2a1da.mp3", 110, false),
        MusicTrack("track-ly35d5e85340f9", "夜色如水", "Night Cool as Water", "", "睡眠", "/music/uploads/d5e85340f9b9098483307e79eb5415b0.mp3", 107, false),
        MusicTrack("track-ly351ee437172c", "安息长夜", "Long Restful Night", "", "睡眠", "/music/uploads/1ee437172cf66dc63dffa0a89a57f72d.mp3", 110, false),
        MusicTrack("track-ly358f6ce606ae", "专心仰望", "Steadfast Focus", "", "专注", "/music/uploads/8f6ce606aefdc0caf0888af54865481b.mp3", 107, false),
        MusicTrack("track-ly35a32d41c379", "书案晨光", "Morning Light on the Desk", "", "专注", "/music/uploads/a32d41c379c9f69741662f400f494b4c.mp3", 107, false),
        MusicTrack("track-ly35f89c45848f", "安静作工", "Working with Quiet Hands", "", "专注", "/music/uploads/f89c45848fd0054f0041c248bd88e83e.mp3", 108, false),
        MusicTrack("track-ly356d7d32682b", "清澈思绪", "Clear Contemplative Mind", "", "专注", "/music/uploads/6d7d32682bd977d828406ebc681e6b52.mp3", 105, false),
        MusicTrack("track-ly354cf11609f1", "研读的时刻", "Hour of Quiet Study", "", "专注", "/music/uploads/4cf11609f12290727aad006b5baac174.mp3", 108, false),
        MusicTrack("track-ly351b3424d918", "殷勤与平静", "Diligence in Peace", "", "专注", "/music/uploads/1b3424d918281b23adbb6a3907d3c45c.mp3", 107, false),
        MusicTrack("track-ly35081c5702d5", "立定心志", "Steadfast Purpose", "", "专注", "/music/uploads/081c5702d5477c39542c134e43f38000.mp3", 105, false),
        MusicTrack("track-ly355d0e72efa0", "抄经人的书房", "Scribe's Quiet Study", "", "专注", "/music/uploads/5d0e72efa087a7bcedf0cf19b2fac78c.mp3", 110, false),
    )
}
