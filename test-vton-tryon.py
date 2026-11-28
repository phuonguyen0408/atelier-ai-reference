#!/usr/bin/env python3
"""Test VTON try-on endpoint directly to see the real error."""
import requests
import base64
import json
import io
import os
import sys

VTON = "http://127.0.0.1:8001"
NODE = "http://localhost:3000"

def make_test_image(width=768, height=1024, color=(120, 90, 160)):
    """Create a simple solid-color test image."""
    from PIL import Image
    img = Image.new("RGB", (width, height), color)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

print("=" * 60)
print("VTON Service Direct Test")
print("=" * 60)

# 1. Health
print("\n1. Health check:")
r = requests.get(f"{VTON}/health", timeout=10)
print(f"   Status: {r.status_code}")
print(f"   Body: {json.dumps(r.json(), indent=2)}")

# 2. Try-on with test images
print("\n2. Try-on with generated test images:")
person = make_test_image(768, 1024, (100, 140, 200))
garment = make_test_image(768, 1024, (200, 100, 100))

try:
    r = requests.post(
        f"{VTON}/try-on",
        json={"person": person, "garment": garment, "category": "tops"},
        timeout=600,
    )
    print(f"   Status: {r.status_code}")
    try:
        data = r.json()
        if r.ok:
            print(f"   ✅ SUCCESS! Image length: {len(data.get('image',''))}")
            print(f"   Latency: {data.get('latency_ms')} ms")
        else:
            print(f"   ❌ Error detail: {data.get('detail')}")
            print(f"   Full response: {json.dumps(data)[:500]}")
    except Exception:
        print(f"   Raw: {r.text[:500]}")
except requests.exceptions.Timeout:
    print("   ⏳ TIMEOUT (>600s) - CPU inference very slow")
except Exception as e:
    print(f"   ❌ Exception: {e}")

# 3. Check server logs for details
print("\n" + "=" * 60)
print("Checking VTON service logs...")
print("=" * 60)
