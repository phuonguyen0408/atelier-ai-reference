#!/usr/bin/env python3
"""Test VTON service health and readiness"""
import requests
import json
import time

print("Testing VTON service health every 10 seconds...")
print("(Model loading on CPU may take 30-60 seconds)\n")

for i in range(8):
    try:
        r = requests.get("http://127.0.0.1:8001/health", timeout=10)
        data = r.json()
        status = "✅ READY" if data.get("inference_ready") else "⏳ Loading"
        print(f"{status} | Attempt {i+1}/8")
        print(f"  OK: {data.get('ok')}")
        print(f"  Inference ready: {data.get('inference_ready')}")
        if data.get("reason"):
            print(f"  Reason: {data.get('reason')}")
        
        if data.get("inference_ready"):
            print()
            print("✅✅✅ VTON MODEL LOADED SUCCESSFULLY!")
            print("Ready to process photos!")
            break
        print()
        if i < 7:
            time.sleep(10)
    except Exception as e:
        print(f"❌ Error: {e}")
        if i < 7:
            time.sleep(10)
