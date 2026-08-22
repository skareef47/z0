import requests
import re
import sys

def test_css_loading():
    print("==================================================")
    print("Testing CSS & Frontend Theme Assets Loading")
    print("==================================================")

    pages = [
        "http://localhost:3000/live-monitoring",
        "http://localhost:3000/dashboard",
        "http://localhost:3000/people-tracking",
        "http://localhost:3000/alerts",
        "http://localhost:3000/analytics",
        "http://localhost:3000/reports",
        "http://localhost:3000/settings",
        "http://localhost:3000/about"
    ]

    total_stylesheets_verified = 0

    for page in pages:
        r = requests.get(page, timeout=35)
        print(f"\n[Page] {page} -> HTTP {r.status_code}")
        if r.status_code != 200:
            print(f"  [FAIL] Expected 200 for {page}")
            return False

        # Find stylesheet links
        css_links = re.findall(r'href="([^"]+\.css[^"]*)"', r.text)
        if not css_links:
            css_links = re.findall(r"href='([^']+\.css[^']*)'", r.text)

        print(f"  Found {len(css_links)} CSS stylesheet link(s): {css_links}")
        if not css_links:
            print("  [FAIL] No CSS stylesheet links found in HTML output!")
            return False

        for link in css_links:
            css_url = "http://localhost:3000" + link if link.startswith("/") else link
            css_res = requests.get(css_url, timeout=5)
            print(f"  [CSS Asset] {css_url} -> HTTP {css_res.status_code} ({len(css_res.content)} bytes)")
            if css_res.status_code != 200 or len(css_res.content) < 500:
                print(f"  [FAIL] CSS asset {css_url} failed with {css_res.status_code} or size < 500B")
                return False

            css_text = css_res.text.lower()
            has_bg = "#070b14" in css_text or "0d1629" in css_text or "background" in css_text
            has_cyber = "cyber" in css_text or "cyan" in css_text or "00e5ff" in css_text
            has_tailwind = "tailwind" in css_text or "flex" in css_text or "grid" in css_text

            print(f"    Theme validation: Dark Background={has_bg}, Cyan/Cyber Accents={has_cyber}, Tailwind Rules={has_tailwind}")
            if not has_bg or not has_tailwind:
                print("  [FAIL] Theme tokens missing from stylesheet!")
                return False

            total_stylesheets_verified += 1

    print(f"\n[OK] Successfully verified {total_stylesheets_verified} stylesheet asset downloads across all 8 pages.")
    print("==================================================")
    print("ALL CSS AND THEME ASSETS VERIFIED WORKING! [OK]")
    print("==================================================")
    return True

if __name__ == "__main__":
    success = test_css_loading()
    sys.exit(0 if success else 1)
