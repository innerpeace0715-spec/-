import java.util.Properties

plugins { id("com.android.application"); kotlin("android") }

val sign = Properties().apply { rootProject.file("keystore.properties").takeIf { it.exists() }?.inputStream()?.use(::load) }
val web = rootProject.file("../web")
val assetsDir = layout.buildDirectory.dir("generated/haru/assets")
val resDir = layout.buildDirectory.dir("generated/haru/res")

android {
    namespace = "kr.haru.calendar"
    compileSdk = 36
    defaultConfig { applicationId = "kr.haru.calendar"; minSdk = 28; targetSdk = 35; versionCode = (System.getenv("HARU_BUILD") ?: "1").toInt(); versionName = "1.0.0"; testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner" }
    signingConfigs { if (sign.isNotEmpty()) create("release") { storeFile = rootProject.file(sign.getProperty("file")); storePassword = sign.getProperty("password"); keyAlias = sign.getProperty("alias"); keyPassword = sign.getProperty("password") } }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    sourceSets["main"].assets.srcDir(assetsDir); sourceSets["main"].res.srcDir(resDir)
    lint { abortOnError = true; checkReleaseBuilds = true; disable += setOf("OldTargetApi", "GradleDependency", "AndroidGradlePluginVersion", "SetJavaScriptEnabled") }
    packaging { resources.excludes += "META-INF/**" }
}
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }

// 화면(web/)은 PC 와 같은 파일을 그대로 넣는다. 글꼴은 갤럭시 기본 글꼴을 쓰므로 뺀다
val copyWeb by tasks.registering(Sync::class) { from(web) { exclude("fonts/**", "sounds/**", "ui/widget.*", "ui/alarmwin.js", "ui/alarm.html"); into("web") }; from(File(web, "sounds")) { into("web/sounds") }; into(assetsDir) }
val copySounds by tasks.registering(Sync::class) { from(File(web, "sounds")) { into("raw") }; into(resDir) }
tasks.named("preBuild") { dependsOn(copyWeb, copySounds) }

dependencies {
    implementation(project(":core"))
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
}
