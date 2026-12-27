"""Build connected rails and render separate locomotive and two coaches."""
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
    page.locator('[data-kind=rail]').click()
    for a,b in [((280,350),(700,350)),((700,350),(700,520))]:
        page.locator('#world').click(position={'x':a[0],'y':a[1]})
        page.locator('#world').click(position={'x':b[0],'y':b[1]})
        assert page.locator('#confirm').is_enabled(),page.locator('#status').inner_text()
        page.locator('#confirm').click()
    page.locator('#vehicles').select_option('train')
    page.wait_for_function("document.querySelector('#world').dataset.trainCoaches==='2'")
    page.keyboard.down('ArrowUp')
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>0")
    page.keyboard.up('ArrowUp')
    assert page.locator('#world').get_attribute('data-train-coaches')=='2'
    page.locator('#vehicle-camera').click()
    page.wait_for_function("document.querySelector('#world').dataset.trainCoaches==='0'")
    page.locator('#vehicle-camera').click()
    page.wait_for_function("document.querySelector('#world').dataset.trainCoaches==='2'")
    page.locator('#build-mode').click()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Separate train coaches and camera browser smoke passed.')
