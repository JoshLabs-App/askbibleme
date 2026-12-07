// 由 tools/gen-music-catalog.mjs 从 apps/askbible-mobile/assets/content/music-companion.json 生成，勿手改。
// 79 首；内置 0 首，其余经 R2 点播。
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
    val albums = listOf("安静", "下午茶")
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
        MusicTrack("track-ly353cc85237ce", "晨光弱音钢琴", "Stillness Before Dawn", "", "安静", "/music/uploads/3cc85237cee4237c2e7cf30d7b0a5332.mp3", 114, false),
        MusicTrack("track-ly35d5061c1f80", "静默恩典弦乐", "Unfolding Grace", "", "安静", "/music/uploads/d5061c1f804fdc7fffa9fb46b36850fc.mp3", 106, false),
        MusicTrack("track-ly35de62414a0b", "溪畔竖琴与木吉他", "Evening Sabbath Rest", "", "安静", "/music/uploads/de62414a0bdfa19f9adf4b96066ba52e.mp3", 102, false),
        MusicTrack("track-ly3521c8e78edd", "青草地上", "In Green Pastures", "", "安静", "/music/uploads/21c8e78eddac7fa3d4a2cc61eabcf95b.mp3", 110, false),
        MusicTrack("track-ly35df1dd8be1e", "可安歇的水边", "Beside Still Waters", "", "安静", "/music/uploads/df1dd8be1e753b60c0b1e8955cac51d9.mp3", 106, false),
        MusicTrack("track-ly359c91467661", "你们要休息", "Be Still and Know", "", "安静", "/music/uploads/9c9146766108b1ce8cf175e5b10a5d60.mp3", 108, false),
        MusicTrack("track-ly35c58904010d", "清晨的甘露", "Morning Dew of Grace", "", "安静", "/music/uploads/c58904010d9e33ddfd4ea17ae1f0e50c.mp3", 101, false),
        MusicTrack("track-ly357ed0e67ccc", "内室的微声", "Gentle Whisper Within", "", "安静", "/music/uploads/7ed0e67ccc20ef5f2bbc2da824ec5620.mp3", 106, false),
        MusicTrack("track-ly35272823224f", "橄榄树下的宁静", "Quiet Beneath the Olives", "", "安静", "/music/uploads/272823224f02ae76e2b82ad5848cf08d.mp3", 109, false),
        MusicTrack("track-ly355dec903da3", "圣所的微光", "Sanctuary Soft Light", "", "安静", "/music/uploads/5dec903da3c5278200965e15ac4bb3f2.mp3", 108, false),
        MusicTrack("track-ly354a9e1d8e1d", "苏醒我的灵魂", "Restoring My Soul", "", "安静", "/music/uploads/4a9e1d8e1da312b6e1a02a5be83a58ba.mp3", 103, false),
        MusicTrack("track-ly3517316299e7", "隐密处的平安", "Peace in the Secret Place", "", "安静", "/music/uploads/17316299e76642c95858c1b2dd954acd.mp3", 106, false),
        MusicTrack("track-ly350c0ea72896", "翅膀荫下", "Under the Shadow of Wings", "", "安静", "/music/uploads/0c0ea728967c5eb7f79d06ac752b705e.mp3", 104, false),
        MusicTrack("track-ly358725b76d87", "旷野的清泉", "Springs in the Wilderness", "", "安静", "/music/uploads/8725b76d872141acee080e338e455af7.mp3", 109, false),
        MusicTrack("track-ly357feb21da39", "仰望晨星", "Looking to the Morning Star", "", "安静", "/music/uploads/7feb21da396fb7190e9b7f4513599871.mp3", 115, false),
        MusicTrack("track-ly3579e1cf8a5e", "静水深流", "Deep Still Waters", "", "安静", "/music/uploads/79e1cf8a5e7726b18c1ad0c6d8b176ae.mp3", 111, false),
        MusicTrack("track-ly3563745c4a8f", "心灵的避难所", "Refuge of the Heart", "", "安静", "/music/uploads/63745c4a8ff196e53f1c3b0f0e8d8d93.mp3", 104, false),
        MusicTrack("track-ly35214940016e", "破晓前的仰望", "Watch Before Daybreak", "", "安静", "/music/uploads/214940016e9199df5c5c4cd6e6ffb2f6.mp3", 104, false),
        MusicTrack("track-ly3596a446bec0", "恩典如露降临", "Grace Falling Like Dew", "", "安静", "/music/uploads/96a446bec021afdbec66245650365e90.mp3", 101, false),
        MusicTrack("track-ly35f454779e62", "柔和谦卑的心", "Gentle and Lowly Heart", "", "安静", "/music/uploads/f454779e62eb93850ff131340039af6f.mp3", 108, false),
        MusicTrack("track-ly3585c244f781", "加利利湖的清晨", "Dawn on Lake Galilee", "", "安静", "/music/uploads/85c244f7818ef0c2f72dce9f3eee608c.mp3", 102, false),
        MusicTrack("track-ly35cfe0943de3", "安静等候祢", "Waiting Quietly for You", "", "安静", "/music/uploads/cfe0943de3e464d53382b5be00d20ee7.mp3", 109, false),
        MusicTrack("track-ly3500c0421a53", "灯火微明", "Soft Lamp at Twilight", "", "安静", "/music/uploads/00c0421a5389d4fc16f15baf5b7b2d58.mp3", 107, false),
        MusicTrack("track-ly3539641c3464", "山谷中的百合", "Lily of the Valley", "", "安静", "/music/uploads/39641c34640130aae4c411431d5cb456.mp3", 105, false),
        MusicTrack("track-ly35e507119e22", "不住的思念", "Abiding Meditation", "", "安静", "/music/uploads/e507119e22736c4ab7bd9453cd54a5ba.mp3", 108, false),
        MusicTrack("track-ly357b78404dae", "平静的港湾", "Haven of Stillness", "", "安静", "/music/uploads/7b78404dae1010606ca4c606fc4bbd8e.mp3", 110, false),
        MusicTrack("track-ly3570493529e2", "微风拂过麦田", "Breeze Across the Grain", "", "安静", "/music/uploads/70493529e2f7ee98dd3db7cbcdd9ba60.mp3", 110, false),
        MusicTrack("track-ly35d5b765996a", "帐幕里的安息", "Rest Within the Tent", "", "安静", "/music/uploads/d5b765996aad813ac123f98dcb60bb38.mp3", 108, false),
        MusicTrack("track-ly35c18249f4a0", "清心的人", "Pure in Heart", "", "安静", "/music/uploads/c18249f4a0c313dd096d00c7bf73ded8.mp3", 107, false),
        MusicTrack("track-ly358f06318bf6", "牧人的看顾", "Shepherd's Tender Watch", "", "安静", "/music/uploads/8f06318bf6c522d497a7acc2fe551853.mp3", 101, false),
        MusicTrack("track-ly354810ff1891", "晨祷的呼吸", "Breath of Morning Prayer", "", "安静", "/music/uploads/4810ff18913e6e57c80e62c93f1b3453.mp3", 107, false),
        MusicTrack("track-ly35afc7f62dc3", "恩慈的日光", "Sunlight of Lovingkindness", "", "安静", "/music/uploads/afc7f62dc350530457a4e2f458b5fd74.mp3", 106, false),
        MusicTrack("track-ly35191acc9d2f", "静夜默想", "Meditation in the Watch", "", "安静", "/music/uploads/191acc9d2fdef5575b1ab3ad2ad3b3d0.mp3", 108, false),
        MusicTrack("track-ly3500048f41b2", "生命河畔", "By the River of Life", "", "安静", "/music/uploads/00048f41b20f052ba3509f02bbe2c83a.mp3", 109, false),
        MusicTrack("track-ly350b2495e659", "古道微风", "Wind Along the Ancient Path", "", "安静", "/music/uploads/0b2495e6598a7f394a6f6136d3609c51.mp3", 108, false),
        MusicTrack("track-ly3563d051b933", "蒙福的清晨", "Blessed Morning Hour", "", "安静", "/music/uploads/63d051b9336f94d9480724cee4b82c3a.mp3", 107, false),
        MusicTrack("track-ly35f5a9c9a9ad", "信实的脚踪", "Footsteps of Faithfulness", "", "安静", "/music/uploads/f5a9c9a9ad50ada9b76417e18faef418.mp3", 110, false),
        MusicTrack("track-ly35988b68d6fa", "恩言如蜜", "Words Sweeter Than Honey", "", "安静", "/music/uploads/988b68d6fa90cf2ea812b606faef6095.mp3", 105, false),
        MusicTrack("track-ly35732d95f64c", "静听主声", "Listening in the Quiet", "", "安静", "/music/uploads/732d95f64ccfd9f9417c2094650d587d.mp3", 107, false),
        MusicTrack("track-ly35ccfe06c8bb", "禾场上的晚风", "Evening Breeze on the Threshing Floor", "", "安静", "/music/uploads/ccfe06c8bbf49ce04ff019e9a7420817.mp3", 107, false),
        MusicTrack("track-ly358ce240f36d", "柔和的安慰", "Tender Consolation", "", "安静", "/music/uploads/8ce240f36d493aeff0ed04991013a778.mp3", 108, false),
        MusicTrack("track-ly35c71970f26a", "云柱的引领", "Guided by the Cloud", "", "安静", "/music/uploads/c71970f26a20e39257bb495fba6f3658.mp3", 104, false),
        MusicTrack("track-ly3589dc59b3ab", "心中安静", "Quietness of Spirit", "", "安静", "/music/uploads/89dc59b3ab385b747f352229ceb947b6.mp3", 103, false),
        MusicTrack("track-ly35210c725699", "旷野开道路", "Way in the Quiet Desert", "", "安静", "/music/uploads/210c7256990c9ff982ba4e99ad92297c.mp3", 102, false),
        MusicTrack("track-ly35844851f993", "伯大尼的黄昏", "Dusk Over Bethany", "", "安静", "/music/uploads/844851f9934f455e04d852955620aafd.mp3", 108, false),
        MusicTrack("track-ly351f551c0e8a", "怜悯每早晨都是新的", "Mercies New Every Morning", "", "安静", "/music/uploads/1f551c0e8a77890b4f622b1634663104.mp3", 111, false),
        MusicTrack("track-ly35d1bf6b5d25", "得力在乎平静", "Strength in Quietness", "", "安静", "/music/uploads/d1bf6b5d250d56c7eae1c5b412446fa4.mp3", 117, false),
        MusicTrack("track-ly359aeb2800ee", "归回安息", "Returning to Rest", "", "安静", "/music/uploads/9aeb2800eedfbdba4f23f1b155debdd3.mp3", 109, false),
        MusicTrack("track-ly3520ece43f2f", "溪水潺潺", "Murmur of the Brook", "", "安静", "/music/uploads/20ece43f2f399ad18dd8cb2e79abbe8d.mp3", 107, false),
        MusicTrack("track-ly3550b94b6679", "圣山朝露", "Morning Dew on the Hill", "", "安静", "/music/uploads/50b94b667937e92772b45c815de52faa.mp3", 107, false),
        MusicTrack("track-ly358e39a97e0e", "灯台微光", "Glow of the Lampstand", "", "安静", "/music/uploads/8e39a97e0eb64fba7255626ac371c3cc.mp3", 108, false),
        MusicTrack("track-ly35566b5389c2", "藏在主里面", "Hidden in Your Presence", "", "安静", "/music/uploads/566b5389c24c4a8b59eee05cea221996.mp3", 107, false),
        MusicTrack("track-ly350f1d2ae058", "温柔的医治", "Gentle Healing Touch", "", "安静", "/music/uploads/0f1d2ae058816c23ebc922005567e123.mp3", 112, false),
        MusicTrack("track-ly359908dbe62d", "平安如江河", "Peace Like a Quiet River", "", "安静", "/music/uploads/9908dbe62da3fdcd7239b77e4da8c5f6.mp3", 104, false),
        MusicTrack("track-ly35d840ef51fe", "秋雨之福", "Blessing of Autumn Rain", "", "安静", "/music/uploads/d840ef51fe5dc7fdc9e3be4d339e219e.mp3", 112, false),
        MusicTrack("track-ly3554747c4192", "迦密山海风", "Sea Breeze on Carmel", "", "安静", "/music/uploads/54747c4192c956d99000cd076ad976cf.mp3", 105, false),
        MusicTrack("track-ly35313affaad4", "守望者的黎明", "Watchman's Quiet Dawn", "", "安静", "/music/uploads/313affaad489f3753f19d38ac9d7e425.mp3", 108, false),
        MusicTrack("track-ly3514815c138c", "恩典的留白", "Spacious Grace", "", "安静", "/music/uploads/14815c138c70e3e60287353dd504896c.mp3", 109, false),
        MusicTrack("track-ly3588b4f76cc0", "静谧书卷", "Unrolled Scroll in Silence", "", "安静", "/music/uploads/88b4f76cc060300ff7889da8c60dab0a.mp3", 105, false),
        MusicTrack("track-ly354b76382782", "以马忤斯的暮色", "Twilight Road to Emmaus", "", "安静", "/music/uploads/4b763827823367222603e20be9f4cebe.mp3", 108, false),
        MusicTrack("track-ly35f813d0dfa9", "不住的平安", "Unceasing Shalom", "", "安静", "/music/uploads/f813d0dfa911f7cd093d9945f2df5ba5.mp3", 101, false),
        MusicTrack("track-ly35566b1c6f94", "清澈的眼目", "Clear Quiet Gaze", "", "安静", "/music/uploads/566b1c6f943acb544eccb9946da006d3.mp3", 110, false),
        MusicTrack("track-ly3532c00cd5dc", "约旦河畔的芦苇", "Reeds Along the Jordan", "", "安静", "/music/uploads/32c00cd5dca6f8ee88613d51e0bf5528.mp3", 105, false),
    )
}
