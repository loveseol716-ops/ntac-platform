"""Read-only loopback feed for a local, explicitly opened review screen."""
import json, secrets, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path

def snapshot(session,roster,samples,now):
    rows=[]
    for key,name in list(roster.items())[:6]:
        ts,v=samples.get(key,(0,None))
        rows.append(dict(id=key,name=name,bpm=v if 0<=now-ts<5 else None,age=round(now-ts,2) if v else None))
    return dict(session=session,members=rows if session else [])

class LocalBoard:
    def __init__(self):
        secret=secrets.token_urlsafe(32)
        html=(Path(__file__).parent/'lab'/'station.html').read_bytes()
        self.frame=None
        board=self
        class View(BaseHTTPRequestHandler):
            def log_message(self,*args): pass
            def do_GET(self):
                if self.headers.get('Host')!=board.host:
                    return self.send_error(403)
                if self.path=='/':
                    body,kind=html,'text/html; charset=utf-8'
                elif self.path=='/frame' and secrets.compare_digest(self.headers.get('X-Station',''),secret):
                    frame=board.frame
                    body=frame[1] if frame and 0<=time.monotonic()-frame[0]<2 else b'{}'
                    kind='application/json'
                else: return self.send_error(403)
                self.send_response(200)
                self.send_header('Cache-Control','no-store')
                self.send_header('Referrer-Policy','no-referrer')
                self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'")
                self.send_header('Content-Type',kind)
                self.send_header('Content-Length',str(len(body)))
                self.end_headers()
                self.wfile.write(body)
        self.server=ThreadingHTTPServer(('127.0.0.1',0),View)
        self.host='127.0.0.1:'+str(self.server.server_port)
        self.url='http://'+self.host+'/#'+secret
        threading.Thread(target=self.server.serve_forever,daemon=True).start()
    def show(self):
        webbrowser.open(self.url)
    def update(self,*args):
        self.frame=time.monotonic(),json.dumps(snapshot(*args,time.monotonic())).encode()
    def close(self):
        self.frame=None
        self.server.shutdown()
        self.server.server_close()
