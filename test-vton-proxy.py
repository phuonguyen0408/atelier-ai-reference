#!/usr/bin/env python3
"""
Reproduce the exact browser flow through the Node proxy (/api/vton),
so we can see the real upstream status and detail.
"""
import base64
import io
import json
import os
import sys

import requests

NODE = "http://localhost:3000"


def to_data_url(path):
    with open(path, "rb") as fh:
        raw = fh.read()
    ext = os.path.splitext(path)[1].lower().lstrip(".")
    mime = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp"}.get(ext)
    if not mime:
        raise SystemExit(f"Unsupported image type: {path}")
    return f"data:{mime};base64," + base64.b64encode(raw).decode()


def main():
    person_path = sys.argv[1] if len(sys.argv) > 1 else "test-assets/person.jpg"
    garment_path = sys.argv[2] if len(sys.argv) > 2 else "test-assets/garment.png"
    product_id = sys.argv[3] if len(sys.argv) > 3 else ""

    print("=" * 62)
    print("Proxy test: POST /api/vton")
    print("=" * 62)
    print(f"person  : {person_path}")
    print(f"garment : {garment_path}")
    print(f"product : {product_id or '(auto)'}")
    print()

    payload = {
        "person": to_data_url(person_path),
        "garment": to_data_url(garment_path),
        "consent": True,
    }
    if product_id:
        payload["productId"] = product_id

    try:
        r = requests.post(f"{NODE}/api/vton", json=payload, timeout=700)
    except requests.exceptions.Timeout:
        print("⏳ Proxy timeout (>700s)")
        return
    except Exception as exc:
        print(f"❌ Proxy exception: {exc}")
        return

    print(f"Status: {r.status_code}")
    try:
        data = r.json()
    except Exception:
        print(r.text[:600])
        return

    if r.ok:
        image = data.get("image", "")
        print(f"✅ SUCCESS — result image length {len(image)}")
        out = "test-assets/result.png"
        os.makedirs("test-assets", exist_ok=True)
        with open(out, "wb") as fh:
            fh.write(base64.b64decode(image.split(",", 1)[1]))
        print(f"   Saved to {out}")
    else:
        print(f"❌ Error: {data.get('error')}")


if __name__ == "__main__":
    main()
