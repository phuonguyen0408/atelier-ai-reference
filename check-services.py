#!/usr/bin/env python3
"""Verify both services are healthy and connected."""
import requests

print("=" * 58)
print("Atelier AI — Service Health")
print("=" * 58)

checks = [
    ("Node app", "http://localhost:3000/api/health"),
    ("VTON service", "http://127.0.0.1:8001/health"),
]

for name, url in checks:
    print(f"\n{name} ({url})")
    try:
        r = requests.get(url, timeout=8)
        print(f"  Status: {r.status_code}")
        for key, value in r.json().items():
            print(f"  {key}: {value}")
    except Exception as exc:
        print(f"  ERROR: {exc}")

print("\n" + "=" * 58)
