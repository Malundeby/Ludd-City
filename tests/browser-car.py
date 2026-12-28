"""Select local car variants and use the first-person dashboard."""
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
    assert page.locator('#car-type').is_hidden()
    page.locator('#drive-mode').click()
    for kind in ['suv','van','city','van']:
        page.locator('#car-type').select_option(kind)
        assert page.locator('#world').get_attribute('data-car-type')==kind
    page.locator('#vehicle-camera').click()
    page.wait_for_function("document.querySelector('#world').dataset.carInterior==='true'")
    page.keyboard.down('ArrowUp')
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>0")
    page.keyboard.up('ArrowUp')
    page.locator('#vehicle-camera').click()
    page.wait_for_function("document.querySelector('#world').dataset.carInterior==='false'")
    page.locator('#build-mode').click()
    assert page.locator('#car-type').is_hidden()
    page.reload();page.locator('#drive-mode').click()
    assert page.locator('#car-type').input_value()=='van'
    # A real building directly ahead stops the full car hull rather than
    # allowing the vehicle to pass through. Reverse remains available.
    page.add_init_script("""if(!sessionStorage.getItem('car-fixture')){sessionStorage.setItem('car-fixture','1');localStorage.setItem('ludd-city-local-v1',JSON.stringify({schema:1,balance:900000,day:1,elapsed:0,nextId:2,objects:[{id:1,kind:'house',x:-650,z:-28,angle:0}]}))}""")
    page.reload();assert page.locator('#population').inner_text()=='4';page.locator('#drive-mode').click()
    page.keyboard.down('ArrowUp')
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>10")
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)===0")
    page.wait_for_timeout(1200)
    assert int(page.locator('#vehicle-speed').inner_text().split()[0])==0
    page.keyboard.up('ArrowUp')
    page.keyboard.down('ArrowDown')
    page.wait_for_function("parseInt(document.querySelector('#vehicle-speed').textContent,10)>5")
    page.keyboard.up('ArrowDown')
    assert not errors,errors
    browser.close()
server.shutdown()
print('Car types, driver cockpit, movement and saved choice passed.')
