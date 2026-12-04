plugins { id("com.android.application") }

android {
    namespace = "app.quiddre.game"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.quiddre.game"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    /* 网页源码就在 ../src，直接作为 assets 打进包里，不复制第二份 */
    sourceSets["main"].assets.srcDir("../../src")

    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}
