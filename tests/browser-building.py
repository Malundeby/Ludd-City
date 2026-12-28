"""Free airport at zero balance, useful red explanations and continuous roads."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import json, uuid
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
def seed(page,balance,objects,elapsed=0):
    data=json.dumps({'schema':1,'balance':balance,'day':1,'elapsed':elapsed,'nextId':len(objects)+1,'objects':objects})
    marker='fixture-'+uuid.uuid4().hex
    page.add_init_script("if(!sessionStorage.getItem("+json.dumps(marker)+")){sessionStorage.setItem("+json.dumps(marker)+",'1');localStorage.setItem('ludd-city-local-v1',"+json.dumps(data)+")}")
    page.reload()
def saved(page):
    return page.evaluate("JSON.parse(localStorage.getItem('ludd-city-local-v1'))")
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':1024,'height':704},device_scale_factor=1,has_touch=True)
    page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    seed(page,0,[])
    assert '∞' in page.locator('#money').inner_text()
    page.locator('[data-kind=airport]').click()
    assert page.locator('#confirm').is_enabled()
    assert 'Gratis' in page.locator('#confirm').inner_text()
    page.locator('#confirm').click()
    assert saved(page)['balance']==0
    assert saved(page)['objects'][0]['kind']=='airport'
    seed(page,0,[{'id':1,'kind':'house','x':-650,'z':0,'angle':0}])
    page.locator('[data-kind=airport]').click()
    assert page.locator('#confirm').is_disabled()
    assert 'hus' in page.locator('#placement-hint').inner_text().lower()
    page.locator('#find-airport').click()
    assert page.locator('#confirm').is_enabled()
    page.locator('#confirm').click()
    assert saved(page)['balance']==0 and len(saved(page)['objects'])==2
    page.reload();page.locator('#settings').click()
    assert page.locator('#explore-grant').is_hidden()
    assert '∞' in page.locator('#money').inner_text()
    page.locator('#close-menu').click()
    seed(page,0,[])
    page.locator('[data-kind=road]').click()
    page.locator('#world').click(position={'x':280,'y':350})
    page.locator('#world').click(position={'x':700,'y':350})
    page.locator('#confirm').click()
    assert page.locator('#line-reset').is_visible()
    page.locator('#world').click(position={'x':700,'y':520})
    page.locator('#confirm').click()
    roads=saved(page)['objects']
    assert len(roads)==2 and roads[0]['x2']==roads[1]['x'] and roads[0]['z2']==roads[1]['z']
    assert roads[0]['z']!=roads[1]['z2']
    page.locator('#line-reset').click()
    assert page.locator('#line-reset').is_hidden()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Zero-balance airport and roads, free-site suggestion, reload and no bonus requirement passed.')
