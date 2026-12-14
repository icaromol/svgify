"""Turn the rendered landing images into webp files in public/.

Run after `node brand/scripts/measure-art.mjs`. Needs Pillow.
"""

from pathlib import Path

from PIL import Image

ART = Path(__file__).parent / "out"
PUBLIC = Path(__file__).parents[2] / "public"

cases = {"logo": "case-logo", "icon": "case-icon", "scene": "case-pixel-art"}
results = {"logo": "result-logo", "scene": "result-pixel-art", "hard": "result-heavy"}

for src, dst in cases.items():
    Image.open(ART / f"case-{src}.png").save(PUBLIC / f"{dst}.webp", quality=90, method=6)

for src, dst in results.items():
    img = Image.open(ART / f"{src}-result.png").convert("RGB")
    width = 960
    img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(PUBLIC / f"{dst}.webp", quality=88, method=6)
    print(dst, img.size)
