pluginManagement {
    plugins { kotlin("jvm") version "2.1.21"; kotlin("android") version "2.1.21"; id("com.android.application") version "8.11.1" }
    repositories { if (providers.gradleProperty("coreOnly").orNull == null) google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement { repositories { if (providers.gradleProperty("coreOnly").orNull == null) google(); mavenCentral() } }
rootProject.name = "haru"
include(":core")
// 안드로이드 SDK 없이 핵심 로직만 시험할 때: gradle :core:test -PcoreOnly
if (providers.gradleProperty("coreOnly").orNull == null) include(":app")
