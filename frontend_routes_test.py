import urllib.request

routes = [
    "/dashboard",
    "/live-monitoring",
    "/people-tracking",
    "/alerts",
    "/analytics",
    "/reports",
    "/settings",
    "/about"
]

print("==================================================")
print("Testing Next.js Frontend Routes on http://localhost:3000...")
print("==================================================")

all_passed = True
for r in routes:
    url = f"http://localhost:3000{r}"
    try:
        req = urllib.request.urlopen(url)
        content = req.read().decode('utf-8')
        if req.status == 200:
            print(f"[OK] {r} -> HTTP 200 OK (Length: {len(content)} bytes)")
        else:
            print(f"[FAIL] {r} -> HTTP {req.status}")
            all_passed = False
    except Exception as e:
        print(f"[ERROR] {r} -> {e}")
        all_passed = False

if all_passed:
    print("\nALL FRONTEND ROUTES LOADED SUCCESSFULLY WITH HTTP 200! [OK]")
else:
    print("\nSOME ROUTES FAILED TO LOAD.")
