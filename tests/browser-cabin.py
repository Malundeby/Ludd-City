"""Walk, sit and visit the actual cabin lavatory while the autonomous flight continues."""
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
    page.locator('#vehicles').select_option('plane')
    for i in range(6):page.locator('#switches button').nth(i).click()
    page.locator('#vehicle-camera').click()
    page.locator('#cockpit-extras button').nth(0).click()
    page.locator('#cockpit-extras button').nth(1).click()
    page.locator('#vehicle-camera').click()
    page.locator('#vehicle-camera').click()
    page.wait_for_function("document.querySelector('#world').dataset.cabinPlace==='aisle'")
    assert page.locator('#world').get_attribute('data-cabin-light')=='true'
    assert page.locator('#world').get_attribute('data-cabin-belt')=='true'
    assert page.locator('#toilet').is_hidden()
    page.locator('#cabin-seat').click()
    assert page.locator('#world').get_attribute('data-cabin-place')=='seat'
    page.locator('#cabin-seat').click()
    page.keyboard.down('ArrowDown')
    page.wait_for_function("!document.querySelector('#toilet').hidden")
    page.keyboard.up('ArrowDown')
    page.locator('#toilet').click()
    assert page.locator('#world').get_attribute('data-cabin-place')=='toilet'
    assert page.locator('#autopilot').inner_text()=='Autopilot: på'
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>10")
    page.locator('#toilet').click()
    assert page.locator('#world').get_attribute('data-cabin-place')=='aisle'
    page.locator('#vehicle-camera').click()
    assert page.locator('#toilet').is_hidden()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Cabin seat, lavatory, ceiling lights, belt indicator and ongoing flight passed.')
