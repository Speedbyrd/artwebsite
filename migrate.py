import dropbox
import json
import subprocess
from pathlib import Path
from getpass import getpass
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

FOLDER = "/art"  # Change to your Dropbox folder path
JSON_FILE = Path("artworks.json")

# dbx = dropbox.Dropbox(getpass("Dropbox access token: "))

token = subprocess.check_output("pbpaste").decode().strip()
print(f"Received token ({len(token)} characters)")
dbx = dropbox.Dropbox(token, timeout=30)
print("Dropbox client initialized")

print("Connecting to Dropbox...", flush=True)

result = dbx.files_list_folder(FOLDER)
entries = list(result.entries)
print("Connected!", flush=True)

while result.has_more:
    result = dbx.files_list_folder_continue(result.cursor)
    entries.extend(result.entries)

files = {
    entry.name.casefold(): entry.path_lower
    for entry in entries
    if isinstance(entry, dropbox.files.FileMetadata)
}

def get_link(path):
    existing = dbx.sharing_list_shared_links(
        path=path,
        direct_only=True
    ).links

    for link in existing:
        if link.link_permissions.resolved_visibility.is_public():
            return link.url

    settings = dropbox.sharing.SharedLinkSettings(
        requested_visibility=dropbox.sharing.RequestedVisibility.public
    )

    return dbx.sharing_create_shared_link_with_settings(
        path, settings
    ).url

def raw_link(url):
    parts = urlsplit(url)
    params = dict(parse_qsl(parts.query))
    params.pop("dl", None)
    params["raw"] = "1"

    return urlunsplit(parts._replace(
        query=urlencode(params)
    ))

# Load existing artwork metadata
works = json.loads(JSON_FILE.read_text(encoding="utf-8"))

# Back up the original JSON
Path("artworks.backup.json").write_bytes(
    JSON_FILE.read_bytes()
)

for work in works:
    image = work.get("image", "")

    if image.startswith(("https://", "http://")):
        print(f"SKIPPED (already linked): {work['title']}")
        continue

    filename = Path(image).name
    path = files.get(filename.casefold())

    if not path:
        print(f"NOT FOUND: {filename}")
        continue

    try:
        work["image"] = raw_link(get_link(path))
        print(f"SUCCESS: {filename}")
    except dropbox.exceptions.ApiError as e:
        print(f"ERROR: {filename}: {e}")

JSON_FILE.write_text(
    json.dumps(works, indent=4, ensure_ascii=False),
    encoding="utf-8"
)

print("migration complete.")