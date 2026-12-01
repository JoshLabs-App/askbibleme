# 仅开启 R8 死代码裁剪（剥离 Compose / Media3 / Play Core 未引用的 7MB+ 库类），
# 保留 AskBible 自身全部符号与 JavascriptInterface 桥接签名，不混淆行号与类名。
-dontobfuscate
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keep class me.askbible.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-dontwarn org.json.**
-dontwarn com.google.android.play.**
