import json
import hashlib
import requests

from pathlib import Path
from io import BytesIO
from PIL import Image, ImageOps

JSON_FILE = Path("artworks.json")
THUMB_DIR = Path("thumbnails")
MAX_SIZE = (800, 800)
QUALITY = 85

THUMB_DIR.mkdir(exist_ok=True)

works = json.loads(JSON_FILE.read_text(encoding="utf-8"))

# back up the metadata jic jic
backup = Path("artworks.pre-thumbnails.json")
if not backup.exists():
    backup.write_bytes(JSON_FILE.read_bytes())

for i, work in enumerate(works):
    source = work["image"]
    title = work.get("title", "Untitled")

    uid = hashlib.sha256(source.encode()).hexdigest()[:16]
    thumb = THUMB_DIR / f"{uid}.webp"

    try:
        if not thumb.exists():
            if source.startswith(("https://", "http://")):
                response = requests.get(source, timeout=60)
                response.raise_for_status()
                data = BytesIO(response.content)
            else:
                data = source

            with Image.open(data) as img:
                img = ImageOps.exif_transpose(img)
                img.thumbnail(MAX_SIZE, Image.Resampling.LANCZOS)

                if img.mode not in ("RGB", "RGBA"):
                    img = img.convert("RGBA")

                img.save(thumb, "WEBP", quality=QUALITY)

            print(f"[{i+1}/{len(works)}] Created: {title}")
        else:
            print(f"[{i+1}/{len(works)}] Already exists: {title}")

        work["thumb"] = thumb.as_posix()

    except Exception as e:
        print(f"ERROR: {title}: {e}")

JSON_FILE.write_text(
    json.dumps(works, indent=4, ensure_ascii=False),
    encoding="utf-8"
)

print("Finished converting to thumbnails")