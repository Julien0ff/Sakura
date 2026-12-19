#!/usr/bin/env python3
"""Android TV / Google TV for the Android app (CI, after android-media.py).

Usage: android-tv.py <src-tauri/gen/android>
- the TV home screen lists the app (LEANBACK_LAUNCHER) with its banner (icons/android/res/drawable-xhdpi/tv_banner.png);
- no touch screen required, so the Play Store and the TV accept the .apk;
- on a TV, MainActivity adds « SakuraTV » to the WebView user agent: the site turns Mode TV on
  (src/lib/tv.ts), even on boxes whose user agent looks like a tablet.
Same .apk for phones and TVs. Idempotent.
"""
import re
import sys
from pathlib import Path

MARK = "SAKURA tv"


def fail(msg: str) -> None:
    print(f"::error::{msg}")
    sys.exit(1)


def manifest(app: Path) -> None:
    path = app / "src/main/AndroidManifest.xml"
    text = path.read_text()
    # Tauri's own template already has LEANBACK_LAUNCHER and the leanback feature (no banner, touch
    # screen still required): each piece is checked on its own.
    features = "".join(
        f'    <uses-feature android:name="{name}" android:required="false" />\n'
        for name in ("android.hardware.touchscreen", "android.hardware.faketouch", "android.software.leanback")
        if f'android:name="{name}"' not in text
    )
    i = text.find("<application")
    if i < 0:
        fail("AndroidManifest.xml : balise <application> introuvable")
    if features:
        text = text[:i] + features.lstrip() + "    " + text[i:]

    app_tag = re.search(r"<application\b[^>]*>", text, re.S)
    if not app_tag:
        fail("AndroidManifest.xml : balise <application> introuvable")
    if "android:banner" not in app_tag.group(0):
        text = text.replace(app_tag.group(0), app_tag.group(0).replace("<application", '<application\n        android:banner="@drawable/tv_banner"', 1), 1)

    # The launcher intent-filter of MainActivity also gets the TV home screen category.
    if "LEANBACK_LAUNCHER" not in text:
        launcher = re.search(r"<category\s+android:name=\"android\.intent\.category\.LAUNCHER\"\s*/>", text)
        if not launcher:
            fail("AndroidManifest.xml : catégorie LAUNCHER introuvable")
        text = text.replace(
            launcher.group(0),
            launcher.group(0) + '\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />',
            1,
        )
    path.write_text(text)


def main_activity(app: Path) -> None:
    found = list((app / "src/main").rglob("MainActivity.kt"))
    if len(found) != 1:
        fail(f"MainActivity.kt introuvable ({len(found)} fichiers)")
    path = found[0]
    text = path.read_text()
    if MARK in text:
        return
    tag = f"""
    // {MARK} (scripts/mobile/android-tv.py): tells the site it runs on a TV (Mode TV).
    val sakuraUi = getSystemService(android.content.Context.UI_MODE_SERVICE) as android.app.UiModeManager
    if (sakuraUi.currentModeType == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION ||
        packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_LEANBACK)) {{
      webView.settings.userAgentString = webView.settings.userAgentString + " SakuraTV"
    }}"""
    hook = re.search(r"override fun onWebViewCreate\(webView: android\.webkit\.WebView\) \{\n\s*super\.onWebViewCreate\(webView\)", text)
    if hook:
        # android-media.py already overrides onWebViewCreate: add to it.
        text = text[: hook.end()] + tag + text[hook.end():]
    else:
        text, _ = re.subn(r"class MainActivity : TauriActivity\(\)\s*(\{\s*\})?\s*$", "class MainActivity : TauriActivity() {\n}\n", text, count=1, flags=re.M)
        end = text.rstrip().rfind("}")
        if end < 0 or "class MainActivity" not in text:
            fail("MainActivity.kt : classe MainActivity introuvable")
        text = (
            text[:end].rstrip()
            + f"\n\n  override fun onWebViewCreate(webView: android.webkit.WebView) {{\n    super.onWebViewCreate(webView){tag}\n  }}\n}}\n"
        )
    path.write_text(text)


def banner(app: Path) -> None:
    res = app / "src/main/res"
    if not list(res.glob("drawable*/tv_banner.png")):
        fail("tv_banner.png absent : copier src-tauri/icons/android/res avant ce script")


def main() -> None:
    if len(sys.argv) != 2:
        fail(__doc__)
    app = Path(sys.argv[1]) / "app"
    banner(app)
    manifest(app)
    main_activity(app)
    print(f"{MARK} ajouté au projet Android")


if __name__ == "__main__":
    main()
