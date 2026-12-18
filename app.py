"""PUPCAL GWA - local Python server.

Run locally:  python app.py   (opens http://127.0.0.1:8000)
Run online:   the hosting platform (e.g. Render) sets the PORT environment variable
              and starts this same file, so no code change is needed.

The server does two jobs:
  1. Serves the website files (index.html, css/, js/).
  2. Computes the GWA with vectors and the dot product when the page asks (POST /compute).
"""
import json
import os
import re
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

# 0.0.0.0 lets other computers reach the server (required by cloud hosts).
HOST = "0.0.0.0"
# Cloud hosts give the port through the PORT environment variable; 8000 is used locally.
PORT = int(os.environ.get("PORT", 8000))
BASE_DIR = Path(__file__).parent

# Only these file types are served to the browser.
CONTENT_TYPES = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
}

# ---- Grading rules (same rules as js/grading.js) ----
PRESIDENTS_LIST = (1.0, 1.45)
DEANS_LIST = (1.4501, 1.75)
WORST_ALLOWED_GRADE = 2.5
# Subjects with these names are NOT included in the GWA.
EXCLUDED_SUBJECTS = re.compile(
    r"\b(NSTP|CWTS|ROTC)\b|national service training|civic welfare training",
    re.IGNORECASE,
)


def dot(a, b):
    """Dot product of two vectors: a1*b1 + a2*b2 + ... + an*bn."""
    return sum(x * y for x, y in zip(a, b))


def get_standing(gwa, grades):
    """Return "PL" (President's Lister), "DL" (Dean's Lister) or "NQ" (not qualified)."""
    rounded = round(gwa, 4)  # same rounding as the page, so both agree
    if PRESIDENTS_LIST[0] <= rounded <= PRESIDENTS_LIST[1]:
        level = "PL"
    elif DEANS_LIST[0] <= rounded <= DEANS_LIST[1]:
        level = "DL"
    else:
        level = "NQ"
    # Any grade worse than 2.50 disqualifies the student.
    if level != "NQ" and max(grades) > WORST_ALLOWED_GRADE:
        return "NQ"
    return level


def compute(subjects):
    """Compute the GWA from a list of {"name", "grade", "units"} subjects."""
    included = [s for s in subjects if not EXCLUDED_SUBJECTS.search(s["name"])]

    grades = [float(s["grade"]) for s in included]  # grade vector G
    units = [float(s["units"]) for s in included]  # units vector U

    weighted_total = dot(grades, units)  # G . U
    total_units = dot([1] * len(units), units)  # sum of the units
    gwa = weighted_total / total_units

    return {
        "G": grades,
        "U": units,
        "product": weighted_total,
        "total": total_units,
        "gwa": gwa,
        "standing": get_standing(gwa, grades),
    }


class RequestHandler(BaseHTTPRequestHandler):
    """Handles the browser's requests."""

    def send_body(self, body, content_type, status=200):
        self.send_response(status)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":  # a HEAD request only wants the headers
            self.wfile.write(body)

    def do_GET(self):
        """Serve a website file, for example / -> index.html."""
        name = self.path.split("?")[0].lstrip("/") or "index.html"
        file = (BASE_DIR / name).resolve()
        allowed = BASE_DIR in file.parents and file.suffix in CONTENT_TYPES
        if allowed and file.is_file():
            self.send_body(file.read_bytes(), CONTENT_TYPES[file.suffix])
        else:
            self.send_body(b"Not found", "text/plain", status=404)

    # Uptime checkers and some hosts use HEAD; answer it exactly like GET (without the body).
    do_HEAD = do_GET

    def do_POST(self):
        """POST /compute: receive the subjects as JSON and reply with the result as JSON."""
        length = int(self.headers["Content-Length"])
        subjects = json.loads(self.rfile.read(length))
        result = compute(subjects)
        self.send_body(json.dumps(result).encode(), "application/json")


if __name__ == "__main__":
    # ThreadingHTTPServer answers several visitors at the same time.
    server = ThreadingHTTPServer((HOST, PORT), RequestHandler)
    print(f"Server running on {HOST}:{PORT}  (press Ctrl+C to stop)")
    if "PORT" not in os.environ:  # running on your own computer, not on a host
        webbrowser.open(f"http://127.0.0.1:{PORT}")
    server.serve_forever()
