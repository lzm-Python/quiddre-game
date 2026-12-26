package app.quiddre.game;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;

public class MainActivity extends Activity {

    /* 城语已独立成 Quiddre City：卡片点击后由这里把人送过去 */
    private static final String CITY_PKG = "app.quiddre.city";
    private static final String CITY_URL = "https://lzm-python.github.io/quiddre-city/";

    private WebView web;

    /* 给网页用的桥：装了就拉起 Quiddre City，没装就用系统浏览器开网页版 */
    public class CityBridge {
        @JavascriptInterface
        public boolean installed() {
            try {
                getPackageManager().getPackageInfo(CITY_PKG, 0);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void open() {
            try {
                Intent i = getPackageManager().getLaunchIntentForPackage(CITY_PKG);
                if (i != null) {
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                }
            } catch (Exception e) {
            }
        }

        @JavascriptInterface
        public void showSite() {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(CITY_URL));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception e) {
            }
        }
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFF070A10);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);

        web.addJavascriptInterface(new CityBridge(), "QCity");

        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
        goFullscreen();
    }

    private void goFullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) goFullscreen();
    }

    /* 返回键：在游戏里先回首页，在首页才退出 */
    @Override
    public void onBackPressed() {
        if (web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript(
                "(function(){ if(window.QG && window.QG.state && window.QG.state() !== 'idle'){ window.QG.home(); return 'home'; } return 'exit'; })()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String v) {
                        if (v != null && v.contains("exit")) {
                            finish();
                        }
                    }
                });
    }
}