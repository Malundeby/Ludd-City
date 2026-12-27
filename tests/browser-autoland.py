"""Automatic landing in the existing isolated test city (no player money used)."""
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
    page.locator('#settings').click();page.locator('#quality').select_option('low');page.locator('#demo-city').click()
    assert 'Testby' in page.locator('#save-label').inner_text()
    page.locator('#vehicles').select_option('plane')
    for i in range(6):page.locator('#switches button').nth(i).click()
    page.wait_for_function("!document.querySelector('#land').hidden",timeout=20000)
    page.locator('#land').click()
    assert 'Avbryt' in page.locator('#land').inner_text()
    page.locator('#land').click()
    assert 'Land flyet' in page.locator('#land').inner_text()
    page.locator('#land').click()
    page.wait_for_function("!document.querySelector('#switches').hidden && document.querySelector('#land').hidden",timeout=60000)
    assert not page.locator('#rescue').is_visible()
    assert 'Trygg landing' in page.locator('#status').inner_text()
    page.locator('#build-mode').click();page.locator('#settings').click();page.locator('#demo-city').click()
    assert page.locator('#population').inner_text()=='0'
    assert not errors,errors
    print('Automatic runway landing, cancellation and local-city isolation browser smoke passed.')
    browser.close()
server.shutdown()
