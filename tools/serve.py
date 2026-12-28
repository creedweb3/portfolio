"""Local preview server that tells the browser never to cache, so every reload shows the latest files."""
import http.server
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 4321
http.server.ThreadingHTTPServer(("127.0.0.1", port), NoCache).serve_forever()
