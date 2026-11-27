"""Serve only the static build on loopback at a stable origin for local saves."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import urllib.request

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int)
parser.add_argument('--no-open', action='store_true')
parser.add_argument('--t00', action='store_true', help='启动归档的 T00 实验')
args = parser.parse_args()
if args.port is None:
    args.port = 4189 if args.t00 else 4191
build = Path(__file__).resolve().parents[1]/('build' if args.t00 else 'build-t01')
if not (build/'index.html').is_file():
    raise SystemExit('缺少可运行构建。请先按 README 中对应版本的说明构建。')
serve = functools.partial(SimpleHTTPRequestHandler, directory=str(build))
class Server(ThreadingHTTPServer):
    # Installed browsers can request dozens of GLB and texture files at once.
    request_queue_size = 128
try:
    server = Server(('127.0.0.1', args.port), serve)
except OSError as e:
    # A second double-click should open the already running copy of this build.
    existing = f'http://127.0.0.1:{args.port}/'
    try:
        with urllib.request.urlopen(existing, timeout=2) as response:
            same_build = response.read(1000000) == (build/'index.html').read_bytes()
    except OSError:
        same_build = False
    if same_build:
        print('试玩已启动　'+existing)
        if not args.no_open:
            webbrowser.open(existing)
        raise SystemExit(0)
    raise SystemExit(f'无法使用本地端口 {args.port}。请检查是否已经启动试玩。{e}')
with server:
    url = f'http://127.0.0.1:{server.server_port}/'
    print('海下拾光　'+url+'　按 Ctrl+C 结束。', flush=True)
    if not args.no_open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
