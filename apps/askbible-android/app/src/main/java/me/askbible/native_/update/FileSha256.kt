package me.askbible.native_.update

import java.io.File
import java.security.MessageDigest

/** 文件 SHA-256（小写十六进制）。自更新与兄弟 App 安装包校验共用。 */
internal fun fileSha256Hex(file: File): String {
    val md = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
        val buf = ByteArray(64 * 1024)
        while (true) {
            val n = input.read(buf)
            if (n <= 0) break
            md.update(buf, 0, n)
        }
    }
    return md.digest().joinToString("") { "%02x".format(it) }
}
