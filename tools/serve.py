"""Serve only the static build on loopback at a stable origin for local saves."""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=4189)
parser.add_argument('--no-open', action='store_true')
args = parser.parse_args()
build = Path(__file__).resolve().parents[1]/'build'
if not (build/'router.js').is_file():
    raise SystemExit('缺少可运行构建。请先执行 python3 tools/build.py。')
serve = functools.partial(SimpleHTTPRequestHandler, directory=str(build))
class Server(ThreadingHTTPServer):
    # Installed browsers can request dozens of GLB and texture files at once.
    request_queue_size = 128
try:
    server = Server(('127.0.0.1', args.port), serve)
except OSError as e:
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
