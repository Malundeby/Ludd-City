"""Crash, visible recovery cinematic, free replacement and continued local play."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':900,'height':620},device_scale_factor=1,has_touch=True)
    page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url);page.wait_for_function("document.querySelector('#fps').textContent !== '– FPS'")
    page.locator('#settings').click();page.locator('#quality').select_option('low');page.locator('#close-menu').click()
    balance=page.locator('#money').inner_text()
    page.locator('#vehicles').select_option('plane')
    for i in range(6):page.locator('#switches button').nth(i).click()
    page.keyboard.down('ArrowDown')
    page.wait_for_function("!document.querySelector('#rescue').hidden",timeout=45000)
    page.keyboard.up('ArrowDown')
    assert page.locator('#vehicle-camera').is_disabled()
    page.locator('#rescue').click()
    assert 'på vei' in page.locator('#rescue').inner_text()
    assert page.locator('#rescue').is_disabled()
    page.wait_for_function("document.querySelector('#rescue').hidden && !document.querySelector('#switches').hidden",timeout=40000)
    assert page.locator('#money').inner_text()==balance
    assert not page.locator('#vehicle-camera').is_disabled()
    for i in range(6):page.locator('#switches button').nth(i).click()
    page.wait_for_function("document.querySelector('#switches').hidden")
    assert not errors,errors
    print('Flight recovery browser smoke passed: crash, disabled controls during rescue, free replacement, restart.')
    browser.close()
server.shutdown()
