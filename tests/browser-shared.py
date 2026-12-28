"""Configured shared UI test with intercepted, synthetic HTTP API. No external service."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler, BaseHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json, os, subprocess
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
real_http=os.environ.get('LUDD_REAL_HTTP')=='1'
api=url+'/api'
city={'schema':1,'balance':1000000,'day':1,'elapsed':0,'objects':[],'nextId':1}
state={'revision':1,'city':city,'admissionsOpen':False,'members':[{'id':'mayor','role':'mayor','wallet':0,'nickname':'Test mayor'},{'id':'member','role':'member','wallet':0,'nickname':'Test member'}]}
receipts=set()
requests=[]
logout=[]
def dispatch(path, auth, data):
    """Return status, JSON payload; None status simulates an uncertain reply."""
    if path=='login':
        assert data['code']=='1234567890'
        return 200,{'ok':True,'token':'synthetic-session','playerId':'mayor'}
    assert auth=='Bearer synthetic-session'
    if path in ('snapshot','heartbeat'):
        return 200,{'ok':True,'state':state}
    if path=='logout':
        logout.append(True);return 200,{'ok':True}
    request_id=data['requestId'];requests.append(request_id)
    if request_id in receipts:
        return 200,{'ok':True,'duplicate':True,'state':state}
    cmd=data['command'];assert cmd['revision']==state['revision']
    if cmd['type']=='build':
        city['objects'].append(dict(cmd['object'],id=city['nextId'],ownerId='mayor'))
        city['nextId']+=1
    elif cmd['type']=='pay':
        assert cmd['memberId']=='member';city['balance']-=cmd['amount'];state['members'][1]['wallet']+=cmd['amount']
    else: raise AssertionError(cmd)
    receipts.add(request_id);state['revision']+=1
    if len(requests)==1:return None,{'ok':False,'code':'SERVER_ERROR'}
    return 200,{'ok':True,'state':state}
headers={'access-control-allow-origin':url,'access-control-allow-headers':'content-type,authorization','access-control-allow-methods':'GET,POST,OPTIONS'}
def handler(route):
    req=route.request
    path=req.url.rsplit('/',1)[1]
    print('Synthetic API:',req.method,path,flush=True)
    if req.method=='OPTIONS':
        route.fulfill(status=204,headers=headers);return
    status,data=dispatch(path,req.all_headers().get('authorization'),req.post_data_json if req.method=='POST' else None)
    if status is None:route.abort();return
    route.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(data))
preflights=[]
class ApiHandler(BaseHTTPRequestHandler):
    def respond(self,status,data=None):
        self.send_response(status)
        for name,value in headers.items():self.send_header(name,value)
        if data is not None:self.send_header('Content-Type','application/json')
        self.end_headers()
        if data is not None:self.wfile.write(json.dumps(data).encode())
    def do_OPTIONS(self):
        if self.headers.get('Origin')!=url:self.respond(403);return
        preflights.append(self.path);self.respond(204)
    def do_GET(self):self.request_data()
    def do_POST(self):self.request_data()
    def request_data(self):
        if self.headers.get('Origin')!=url:self.respond(403);return
        data=None
        if self.command=='POST':
            n=int(self.headers.get('Content-Length','0'));assert 0<=n<=16384
            data=json.loads(self.rfile.read(n))
        status,payload=dispatch(self.path.rsplit('/',1)[-1],self.headers.get('Authorization'),data)
        self.respond(status or 503,payload)
api_server=None
if real_http:
    api_server=ThreadingHTTPServer(('127.0.0.1',0),ApiHandler)
    Thread(target=api_server.serve_forever,daemon=True).start()
    api='http://127.0.0.1:'+str(api_server.server_port)+'/api'
# Loopback only; no DNS dependency or real player/API credentials.
subprocess.run(['npm','run','build'],check=True,env=dict(os.environ,VITE_LUDD_API_BASE=api))
with sync_playwright() as p:
    options={'headless':True,'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}
    if os.environ.get('LUDD_CHROMIUM'):options['executable_path']=os.environ['LUDD_CHROMIUM']
    browser=p.chromium.launch(**options)
    page=browser.new_page(viewport={'width':1024,'height':704},device_scale_factor=1,has_touch=True)
    page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('requestfailed',lambda req:print('Failed request:',req.method,req.url.rsplit('/',1)[-1],req.failure,flush=True))
    page.on('console',lambda msg: print('Browser:',msg.type,msg.text,flush=True) if msg.type=='error' else None)
    if not real_http:page.route(api+'/**',handler)
    page.goto(url);page.wait_for_function("document.querySelector('#fps').textContent !== '– FPS'")
    page.locator('[data-kind=house]').click();page.locator('#world').click(position={'x':512,'y':350});page.locator('#confirm').click()
    assert page.locator('#population').inner_text()=='4'
    page.locator('#settings').click()
    assert page.locator('#shared-panel').is_visible()
    page.locator('#shared-city-id').fill('00000000-0000-0000-0000-000000000001');page.locator('#shared-nick').fill('Test mayor');page.locator('#shared-code').fill('1234567890');page.locator('#shared-login button').click()
    try:page.wait_for_function("document.querySelector('#menu').hidden",timeout=20000)
    except Exception:raise AssertionError({'state':page.locator('#shared-state').inner_text(),'errors':errors})
    assert page.locator('#population').inner_text()=='0'
    assert 'Fellesby' in page.locator('#save-label').inner_text()
    page.locator('[data-kind=house]').click();page.locator('#world').click(position={'x':512,'y':350});page.locator('#confirm').click()
    page.wait_for_function("document.querySelector('#status').textContent.includes('Innstillinger')")
    assert page.locator('#population').inner_text()=='0'
    page.locator('#settings').click();assert page.locator('#export-city').is_disabled()
    page.locator('#shared-retry').click();page.wait_for_function("document.querySelector('#shared-retry').hidden")
    assert requests[0]==requests[1] and len(city['objects'])==1
    assert page.locator('#population').inner_text()=='4'
    page.locator('#shared-recipient').select_option('member');page.locator('#shared-amount').fill('25000');page.locator('#shared-pay button').click()
    page.wait_for_function("document.querySelector('#economy').textContent.replace(/\\D/g,'').endsWith('975000')")
    assert '∞' in page.locator('#money').inner_text()
    assert state['members'][1]['wallet']==25000
    # A second device's action is propagated by snapshot polling, not client-side mutation.
    city['objects'].append({'kind':'house','id':2,'ownerId':'member','x':-800,'z':100,'angle':0})
    city['nextId']=3;state['revision']+=1
    page.wait_for_function("document.querySelector('#population').textContent==='8'",timeout=20000)
    page.locator('#shared-leave').click()
    page.wait_for_function("document.querySelector('#save-label').textContent.includes('Lagret')")
    assert page.locator('#population').inner_text()=='4'
    page.wait_for_timeout(400)
    assert logout
    saved=page.evaluate("JSON.parse(localStorage.getItem('ludd-city-local-v1'))")
    assert len(saved['objects'])==1 and 'ownerId' not in saved['objects'][0]
    assert not page.evaluate("JSON.stringify(localStorage).includes('synthetic-session') || JSON.stringify(sessionStorage).includes('synthetic-session')")
    page.reload();page.wait_for_function("document.querySelector('#population').textContent==='4'");assert not errors,errors
    browser.close()
server.shutdown()
if api_server:
    api_server.shutdown();assert preflights,'Expected real cross-origin browser preflights'
print('Configured shared UI passed: local isolation, join, uncertain retry, salary, remote revision, logout, reload.')
