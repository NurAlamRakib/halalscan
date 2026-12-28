"""Capture README screenshots and the Open Graph cover from the local dev server.

Usage:
    1. Start a local server:  python -m http.server 8080
    2. Install Playwright:     pip install playwright && playwright install chromium
    3. Run:                    python tools/capture_screenshots.py

The script uses built-in demo snapshots only, so it makes no live Open Food Facts
calls. Outputs go to assets/screenshots/.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "screenshots"
BASE = "http://127.0.0.1:8080"


def settle(page, ms=650):
    page.wait_for_timeout(ms)
    page.evaluate("document.fonts && document.fonts.ready")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # ---------- Desktop captures ----------
        desktop = browser.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=1, service_workers="block")
        page = desktop.new_page()
        page.goto(BASE + "/index.html", wait_until="networkidle")
        settle(page)
        page.screenshot(path=str(OUT / "home-desktop.png"))

        # On-device label OCR: dialog, review step and checked result (uses a bundled sample label)
        page.locator("#ocrBtn").click()
        page.wait_for_selector("#ocrDialog[open]")
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / "ocr-dialog-desktop.png"))
        page.set_input_files("#ocrFileInput", str(ROOT / "assets" / "demo" / "sample-label-eng.png"))
        page.wait_for_function("document.getElementById('ingredientsDialog').open === true", timeout=90000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "ocr-review-desktop.png"))
        page.locator("#ingredientsForm button[type=submit]").click()
        page.wait_for_selector(".result-card.result--doubtful")
        page.wait_for_timeout(1100)
        page.screenshot(path=str(OUT / "ocr-result-desktop.png"))

        # Chinese label OCR (Simplified Chinese + English helper model) using the bundled sample
        page.locator("#ocrBtn").click()
        page.wait_for_selector("#ocrDialog[open]")
        page.locator("#ocrLang").select_option("chi_sim")
        page.set_input_files("#ocrFileInput", str(ROOT / "assets" / "demo" / "sample-label-zh.png"))
        page.wait_for_function("document.getElementById('ingredientsDialog').open === true", timeout=90000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "ocr-zh-review.png"))
        page.locator("#ingredientsForm button[type=submit]").click()
        page.wait_for_selector(".result-card.result--haram")
        page.wait_for_timeout(1200)
        page.screenshot(path=str(OUT / "ocr-zh-result.png"))

        # Haram snapshot (scroll result into view and wait for smooth scroll)
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(250)
        page.locator('[data-demo="3103220009802"]').click()
        page.wait_for_selector(".result-card.result--haram")
        page.wait_for_timeout(1300)
        page.screenshot(path=str(OUT / "result-haram.png"))

        # Clean label snapshot
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_timeout(200)
        page.locator('[data-demo="3017620422003"]').click()
        page.wait_for_selector(".result-card.result--likely_halal")
        page.wait_for_timeout(1300)
        page.screenshot(path=str(OUT / "result-clean.png"))

        # Guide
        page.locator('.main-nav a[data-nav="guide"]').click()
        page.wait_for_selector("#guide:not([hidden])")
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT / "guide-desktop.png"))

        # About
        page.locator('.main-nav a[data-nav="about"]').click()
        page.wait_for_selector("#about:not([hidden])")
        page.wait_for_timeout(500)
        page.evaluate("document.querySelector('.status-explainer').scrollIntoView({block:'start'})")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "about-status-desktop.png"))
        desktop.close()

        # ---------- Mobile captures ----------
        mobile = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
        m = mobile.new_page()
        m.goto(BASE + "/index.html", wait_until="networkidle")
        settle(m)
        m.screenshot(path=str(OUT / "mobile-home.png"))

        m.locator("#ocrBtn").click()
        m.wait_for_selector("#ocrDialog[open]")
        m.wait_for_timeout(450)
        m.screenshot(path=str(OUT / "mobile-ocr-dialog.png"))
        m.locator('#ocrDialog [data-close-dialog="ocrDialog"]').first.click()
        m.wait_for_timeout(300)
        m.evaluate("window.scrollTo(0, 0)")
        m.wait_for_timeout(250)

        m.locator('[data-demo="3017620422003"]').click()
        m.wait_for_selector(".result-card.result--likely_halal")
        m.wait_for_timeout(1400)
        m.screenshot(path=str(OUT / "mobile-result-clean.png"))

        m.locator('.bottom-nav a[data-nav="guide"]').click()
        m.wait_for_selector("#guide:not([hidden])")
        m.wait_for_timeout(600)
        m.screenshot(path=str(OUT / "mobile-guide.png"))

        m.locator('.bottom-nav a[data-nav="recent"]').click()
        m.wait_for_selector("#recent:not([hidden])")
        m.wait_for_timeout(400)
        m.screenshot(path=str(OUT / "mobile-recent.png"))
        mobile.close()

        # ---------- Open Graph cover ----------
        og = browser.new_context(viewport={"width": 1200, "height": 630}, device_scale_factor=1, service_workers="block")
        op = og.new_page()
        op.goto(BASE + "/tools/og-cover.html", wait_until="networkidle")
        op.evaluate("document.fonts.ready")
        op.wait_for_timeout(500)
        op.screenshot(path=str(OUT / "og-cover.png"))
        og.close()

        browser.close()
    print("Captured screenshots in", OUT)


if __name__ == "__main__":
    main()
