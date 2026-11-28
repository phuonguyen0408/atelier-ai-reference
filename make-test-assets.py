#!/usr/bin/env python3
"""Build a flat-lay garment image on a white background for VTON testing."""
import os

from PIL import Image, ImageDraw

os.makedirs("test-assets", exist_ok=True)

# Simple cream shirt shape on white background (flat-lay style)
width, height = 864, 576
img = Image.new("RGB", (width, height), (255, 255, 255))
draw = ImageDraw.Draw(img)

body = (232, 205, 180)  # linen cream from catalog color #e2cdb4

# torso
draw.rectangle([300, 140, 564, 470], fill=body)
# sleeves
draw.rectangle([230, 150, 300, 250], fill=body)
draw.rectangle([564, 150, 634, 250], fill=body)
# collar
draw.polygon([(400, 140), (464, 140), (432, 185)], fill=(250, 250, 250))

img.save("test-assets/garment.png")
print(f"Created test-assets/garment.png ({width}x{height})")

# Copy the editorial photo (person) into test-assets
src = "public/images/editorial.jpg"
if os.path.exists(src):
    person = Image.open(src).convert("RGB")
    person.thumbnail((864, 864), Image.Resampling.LANCZOS)
    person.save("test-assets/person.jpg", quality=92)
    print(f"Created test-assets/person.jpg {person.size}")
else:
    print(f"Missing {src}")
