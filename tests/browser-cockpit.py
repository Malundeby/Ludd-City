"""The actual 3D cockpit accepts a front switch and a roof switch."""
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
    page.locator('#vehicle-camera').click()
    assert page.locator('#cockpit-extras').is_visible()
    page.wait_for_timeout(500)
    # FOV 60, at the stationary spawn and neutral camera. Ray through first front plate.
    page.locator('#world').click(position={'x':180,'y':564})
    assert page.locator('#switches button').nth(1).is_enabled()
    # Drag the camera up to expose the 3D overhead panel, then click cabin light.
    page.mouse.move(500,330);page.mouse.down();page.mouse.move(500,470,steps=10);page.mouse.up()
    page.wait_for_timeout(250)
    page.locator('#world').click(position={'x':310,'y':362})
    assert page.locator('#cockpit-extras button').nth(0).get_attribute('aria-pressed')=='true'
    assert 'Kabinlys: på' in page.locator('#status').inner_text()
    for i in range(1,6):
        page.locator('#switches button').nth(i).click()
    assert page.locator('#switches').is_hidden()
    page.locator('#cockpit-extras button').nth(2).click()
    assert page.locator('#cockpit-extras button').nth(2).get_attribute('aria-pressed')=='false'
    page.locator('#vehicle-camera').click()
    assert page.locator('#cockpit-extras').is_hidden()
    assert not errors,errors
    browser.close()
server.shutdown()
print('Actual 3D front and overhead switches, camera and controls passed.')
