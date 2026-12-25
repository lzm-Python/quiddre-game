import java.util.Properties

plugins { id("com.android.application") }

/* 正式签名：密钥与口令放在仓库外的 ~/.quiddre/，绝不进 Git */
val ksProps = Properties().apply {
    val f = File(System.getProperty("user.home"), ".quiddre/keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
val hasKey = ksProps.getProperty("storeFile") != null

android {
    namespace = "app.quiddre.game"
    compileSdk = 34

    defaultConfig {
        applicationId = "app.quiddre.game"
        minSdk = 24
        targetSdk = 34
        versionCode = 6
        versionName = "2.2.0"
    }

    signingConfigs {
        if (hasKey) {
            create("quiddre") {
                storeFile = File(ksProps.getProperty("storeFile"))
                storePassword = ksProps.getProperty("storePassword")
                keyAlias = ksProps.getProperty("keyAlias")
                keyPassword = ksProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (hasKey) signingConfigs.getByName("quiddre")
            else signingConfigs.getByName("debug")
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
