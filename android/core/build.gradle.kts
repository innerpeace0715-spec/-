plugins { kotlin("jvm") }
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }
java { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
dependencies {
    compileOnly("org.json:json:20240303") // 안드로이드에는 내장되어 있다
    testImplementation("org.json:json:20240303")
    testImplementation(kotlin("test"))
}
tasks.test { useJUnitPlatform(); testLogging { showStandardStreams = true; events("passed", "failed", "skipped") }; systemProperty("user.timezone", "Asia/Seoul"); System.getenv("HARU_EMU")?.let { environment("HARU_EMU", it) }; outputs.upToDateWhen { false } }
