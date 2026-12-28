"""Real built-page WebGL smoke, not a hardware FPS benchmark."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import json, os
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':1024,'height':704},device_scale_factor=1,has_touch=True)
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'GL_INVALID' in m.text) else None)
    page.goto(url)
    page.wait_for_function("document.querySelector('#world').dataset.photos==='6'")
    page.wait_for_function("document.querySelector('#fps').textContent !== '– FPS'")
    assert not page.locator('#fallback').is_visible()
    page.locator('[data-kind=house]').click()
    page.locator('#world').click(position={'x':512,'y':350})
    assert page.locator('#confirm').is_enabled(),page.locator('#status').inner_text()
    page.locator('#confirm').click()
    assert page.locator('#population').inner_text()=='4'
    page.reload()
    page.wait_for_function("document.querySelector('#population').textContent==='4'")
    page.locator('[data-kind=road]').click()
    world=page.locator('#world')
    world.click(position={'x':345,'y':245})
    world.click(position={'x':665,'y':245})
    page.locator('#grade').click()
    assert page.locator('#confirm').is_enabled(),page.locator('#status').inner_text()
    page.locator('#confirm').click()
    assert page.evaluate("JSON.parse(localStorage.getItem('ludd-city-local-v1')).objects.at(-1).h1===4")
    page.reload()
    page.wait_for_function("document.querySelector('#population').textContent==='4'")
    page.locator('#walk-mode').click()
    page.keyboard.down('ArrowUp');page.wait_for_timeout(300);page.keyboard.up('ArrowUp')
    page.locator('#drive-mode').click()
    page.locator('#vehicle-camera').click()
    assert 'inne' in page.locator('#vehicle-camera').inner_text()
    page.locator('#vehicles').select_option('boat')
    assert page.locator('#vehicle-panel').is_visible()
    page.locator('#vehicles').select_option('ferry')
    page.locator('#vehicles').select_option('plane')
    for i in range(6):
        page.locator('#switches button').nth(i).click()
    page.locator('#autopilot').click()
    assert 'på' in page.locator('#autopilot').inner_text()
    for i in range(3):page.locator('#vehicle-camera').click()
    assert 'Kabin' in page.locator('#vehicle-camera').inner_text()
    page.locator('#build-mode').click()
    page.locator('#settings').click()
    for i in range(5):page.locator('#weather').click()
    page.locator('#shirt-color').select_option('#c65045')
    page.locator('#demo-city').click()
    assert 'Testby' in page.locator('#save-label').inner_text()
    page.locator('#settings').click()
    page.locator('#demo-city').click()
    assert page.locator('#population').inner_text()=='4'
    page.locator('#settings').click()
    page.locator('#start-bench').click()
    page.wait_for_function("document.querySelector('#bench-cancel').hidden",timeout=120000)
    page.locator('#settings').click()
    with page.expect_download() as info:
        page.locator('#export-bench').click()
    report=json.loads(info.value.path().read_text())
    assert report['durationSeconds']==60 and report['residences']==200 and report['frames']>0
    assert report['schema']==2 and report['screen']['dpr']>0 and report['webgl']=='2'
    if os.environ.get('GITHUB_SHA'):assert report['buildId']==os.environ['GITHUB_SHA'],report['buildId']
    assert page.locator('#build-id').inner_text() in report['buildId'] or report['buildId'].startswith('local-')
    print('Software-rendered city benchmark:',report)
    page.locator('#demo-city').click()
    assert page.locator('#population').inner_text()=='4'
    page.goto(url+'/flytest.html')
    assert page.locator('#fly-build-id').inner_text() in report['buildId'] or report['buildId'].startswith('local-')
    page.locator('#start').click()
    page.wait_for_function("document.querySelector('#fps').textContent !== '–'")
    page.locator('#benchmark').click()
    page.locator('#export').wait_for(state='visible',timeout=120000)
    with page.expect_download() as info:
        page.locator('#export').click()
    flight_report=json.loads(info.value.path().read_text())
    assert flight_report['schema']==2 and flight_report['houses']==200 and flight_report['durationSeconds']==60
    assert flight_report['buildId']==report['buildId']
    print('Software-rendered separate flight benchmark:',flight_report)
    assert not errors,errors
    browser.close()
server.shutdown()
print('Browser smoke passed: building, reload, walk, car, boat, flight, cabin, weather and separate benchmark.')
