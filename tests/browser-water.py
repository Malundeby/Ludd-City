"""Build a lake, launch a smallboat there, then switch to an ocean ferry."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':1024,'height':704},device_scale_factor=1,has_touch=True)
    page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url);page.wait_for_function("document.querySelector('#fps').textContent !== '– FPS'")
    page.locator('#settings').click();page.locator('#quality').select_option('low');page.locator('#close-menu').click()
    page.locator('[data-kind=lake]').click();page.locator('#world').click(position={'x':512,'y':352})
    assert page.locator('#confirm').is_enabled(),page.locator('#status').inner_text()
    page.locator('#confirm').click()
    page.locator('#vehicles').select_option('boat')
    assert page.locator('#vehicle-panel').get_attribute('data-water')=='lake'
    assert 'innsjøen' in page.locator('#status').inner_text()
    page.locator('#vehicle-power').evaluate("(el)=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}))}")
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>0")
    page.locator('#vehicle-camera').click()
    assert 'inne' in page.locator('#vehicle-camera').inner_text()
    page.locator('#vehicles').select_option('ferry')
    assert page.locator('#vehicle-panel').get_attribute('data-water')=='sea'
    page.locator('#build-mode').click()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Navigable lake and ocean ferry browser smoke passed.')
