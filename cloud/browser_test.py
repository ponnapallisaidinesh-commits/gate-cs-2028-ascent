"""Disposable, offline Supabase HTTP simulation against the compiled frontend."""
import os,threading,tempfile,zipfile,sys
from urllib.parse import urlsplit,parse_qs
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from pathlib import Path
class Site(SimpleHTTPRequestHandler):
    def end_headers(self):
        import tomllib
        for k,v in tomllib.loads(Path("netlify.toml").read_text())["headers"][0]["values"].items():self.send_header(k,v)
        super().end_headers()
    def __init__(self,*args,**kw):super().__init__(*args,directory='dist',**kw)
    def do_GET(self):
        if self.path.split('?')[0] in ['/account','/callback','/recover']:self.path='/index.html'
        return super().do_GET()
    def log_message(self,*a):pass
site=ThreadingHTTPServer(('127.0.0.1',0),Site)
threading.Thread(target=site.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(site.server_port)
uid='12345678-1234-1234-1234-123456789abc'
user={'id':uid,'email':'one@example.org','email_confirmed_at':'2026-12-10','identities':[],'user_metadata':{}}
row={}
errors=[]
def api(route):
    req=route.request
    path=req.url.split('?')[0]
    def send(obj):
        route.fulfill(status=200,json=obj,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, PATCH, PUT, OPTIONS'})
    if req.method=='OPTIONS':return send({})
    if path.endswith('/authorize'):
        q=parse_qs(urlsplit(req.url).query)
        assert q['provider']==['google'] and q['redirect_to']==[base+'/callback']
        assert q['code_challenge'] and q['code_challenge_method'][0].lower()=='s256'
        return route.fulfill(status=302,headers={'Location':base+'/callback?code=synthetic'})
    if path.endswith('/signup'):
        assert req.post_data_json['code_challenge']
        return send(user)
    if path.endswith('/recover'):
        assert req.post_data_json['code_challenge']
        return send({})
    if path.endswith('/logout'):return send({})
    if '/storage/v1/object/' in path:
        assert '/ascent-files/'+uid+'/file-' in path
        assert 'mock-session' in req.headers['authorization']
        if req.method=='POST':
            assert b'example note' in req.post_data_buffer
            return send({'Key':path})
        return route.fulfill(body='example note',headers={'Access-Control-Allow-Origin':'*'})
    if 'grant_type=pkce' in req.url:assert req.post_data_json['code_verifier']
    if path.endswith('/token'):return send(dict(access_token='mock-session',refresh_token='refresh',user=user,expires_in=3600,token_type='bearer'))
    if path.endswith('/user'):return send(user)
    if path.endswith('/ascent_monitor'):return send([])
    if path.endswith('/ascent_profile'):return send([])
    if path.endswith('/ascent_study'):
        if req.method=='GET':return send([row] if row else [])
        data=req.post_data_json
        if req.method=='POST':assert data['user_id']==uid
        else:assert uid in req.url
        row.update(version=row.get('version',0)+1,data=data['data'])
        return send([{'version':row['version']}])
    errors.append(path)
    send({})
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
    p=b.new_page()
    p.set_default_timeout(5500)
    p.on('console',lambda x:print(x.text[:200]) if x.type=='error' else None)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog',lambda d:(print(d.message),errors.append(d.message),d.dismiss()))
    p.route('https://*.supabase.co/**',api)
    if '--launch' in sys.argv:
        p.clock.set_fixed_time('2026-12-12T05:00:00Z')
        p.goto(base+'/callback?error=access_denied')
        p.get_by_text('Unable to open Ascent').wait_for()
        p.goto(base)
        p.click('#google')
        p.wait_for_selector('article')
        p.click('.task button')
        p.wait_for_selector('.task .on')
        for w,h,name in [(1366,900,'dashboard'),(390,844,'mobile')]:
            p.set_viewport_size({'width':w,'height':h})
            assert p.evaluate('document.documentElement.scrollWidth')<=w
            if '--capture' in sys.argv:
                Path('screenshots').mkdir(exist_ok=True)
                p.screenshot(path=f'screenshots/{name}.png')
        p.click('nav a[href="/account"]')
        p.click('form[data-mode=logout] button')
        p.wait_for_selector('#email')
        p.goto(base+'/#register')
        p.fill('#name','Sample Student')
        p.fill('#email',user['email'])
        p.fill('#password','disposable-secret')
        p.fill('#confirm','disposable-secret')
        p.check('[type=checkbox]')
        p.click('.primary')
        p.get_by_text('Check your inbox').wait_for()
        p.goto(base+'/callback?code=synthetic')
        p.wait_for_selector('.task .on')
        assert not errors,errors
        b.close()
        site.shutdown()
        print('Mock Google PKCE, cancellation, logout, signup confirmation and persistence passed')
        sys.exit(0)
    p.goto(base+'/#register')
    p.fill('#name','Example')
    p.fill('#email',user['email'])
    p.fill('#password','disposable-secret')
    p.fill('#confirm','disposable-secret')
    p.check('[type=checkbox]')
    p.click('.primary')
    p.get_by_text('Check your inbox').wait_for()
    p.goto(base+'/#forgot')
    p.fill('#email',user['email'])
    p.click('.primary')
    p.get_by_text('Check your inbox').wait_for()
    p.goto(base+'/recover?code=mock-code')
    p.fill('#password','disposable-secret')
    p.fill('#confirm','disposable-secret')
    p.click('.primary')
    p.wait_for_selector('h2:text-is("Welcome back")')
    p.goto(base)
    p.fill('#email',user['email'])
    p.fill('#password','disposable-secret')
    p.click('.primary')
    p.wait_for_selector('article')
    p.click('.task button')
    p.wait_for_selector('.task .on')
    p.reload()
    p.wait_for_selector('.task .on')
    for width in (1366,390):
        p.set_viewport_size({'width':width,'height':840})
        for page in p.evaluate('pages'):
            p.click(f'nav a[href="#{page}"]')
            p.locator(f'article h1:text-is("{page}")').wait_for()
            assert p.evaluate('document.documentElement.scrollWidth')<=width,page
    for page in ['Notes','Library','Practice','Mocks','Maps']:
        p.click(f'nav a[href="#{page}"]')
        p.click('details:has(form) summary')
        for x in p.locator('form input[required]').all():x.fill('80')
        p.fill('textarea[name=Notes]','**proof**')
        if page=='Notes':
            p.set_input_files('[name=upload]',dict(name='study.txt',mimeType='text/plain',buffer=b'example note'))
        p.click('form button')
        p.wait_for_selector('.entry strong')
    p.click('nav a[href="#Settings"]')
    for path in ['/export/csv','/export/xlsx','/backup']:
        print(path)
        with p.expect_download() as info:p.click(f'a[href="{path}"]')
        with zipfile.ZipFile(info.value.path()) as z:
            assert z.testzip() is None
            if path=='/backup':assert z.read(next(n for n in z.namelist() if n.endswith('study.txt')))==b'example note'
    p.click('nav a[href="/account"]')
    p.get_by_text('Phone · optional, unverified').wait_for()
    assert not errors,errors
    b.close()
site.shutdown()
print('Cloud UI passed at desktop and mobile widths with simulated Supabase HTTP')
