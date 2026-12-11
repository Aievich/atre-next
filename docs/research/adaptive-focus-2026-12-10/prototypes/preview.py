"""Loopback preview for the prototypes and the existing static ATRE build."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

PROTOTYPES = Path(__file__).resolve().parent
REPO = PROTOTYPES.parents[3]
ASSETS = {
    "brand/logo-full-dark.svg",
    "brand/consulting/transport-terminal.png",
    "brand/consulting/strategy-city-model.png",
    "covers/cod-2026.webp",
    "fonts/raleway-cyr-lat.woff2",
    "materials/cod-2026/cod-2026.pdf",
}


class PreviewHandler(SimpleHTTPRequestHandler):
    def translate_path(self, url):
        path = unquote(urlsplit(url).path).lstrip("/")
        if path.startswith("prototypes/"):
            folder, name = PROTOTYPES, path.removeprefix("prototypes/") or "index.html"
        elif path.startswith("public/") and path.removeprefix("public/") in ASSETS:
            folder, name = REPO / "public", path.removeprefix("public/")
        else:
            folder, name = REPO / "dist", path or "index.html"
        target = (folder / name).resolve()
        if not target.is_relative_to(folder) or any(part.startswith(".") for part in Path(name).parts):
            return str(PROTOTYPES / "missing")
        return str(target)

    def list_directory(self, path):
        self.send_error(404)
        return None


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8203), partial(PreviewHandler)) as server:
        print("http://127.0.0.1:8203/prototypes/", flush=True)
        server.serve_forever()
