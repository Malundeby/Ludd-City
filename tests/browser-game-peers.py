"""Two rendered cities over real local HTTP/Postgres and WebRTC. Test-only API."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os, subprocess, json, select
web=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=web.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(web.server_port)
proc=subprocess.Popen(['node','server/peer-browser-fixture.mjs'],env=dict(os.environ,LUDD_TEST_ORIGIN=origin),stdout=subprocess.PIPE,text=True)
try:
    ready,_,_=select.select([proc.stdout],[],[],30)
    if not ready:raise RuntimeError('Fixture did not start')
    fixture=json.loads(proc.stdout.readline())
    subprocess.run(['npm','run','build'],check=True,env=dict(os.environ,VITE_LUDD_API_BASE=fixture['base'],VITE_LUDD_ENABLE_PEERS='1'))
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
        pages=[browser.new_page(viewport={'width':900,'height':620},device_scale_factor=1,has_touch=True) for _ in range(2)]
        errors=[]
        for index,(page,player) in enumerate(zip(pages,fixture['players'])):
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.set_default_timeout(40000);page.goto(origin)
            page.wait_for_function("document.querySelector('#fps').textContent !== '– FPS'")
            page.locator('#settings').click()
            page.locator('#quality').select_option('low')
            if index==0:
                for name,value in [('shirt','#c65045'),('skin','#aa7756'),('hair','#d5b36b'),('pants','#536e87'),('hat','cap')]:
                    page.locator('#'+name+'-color').select_option(value)
                assert page.locator('#wardrobe-preview').get_attribute('data-hat')=='cap'
                style_code=page.locator('#world').get_attribute('data-avatar-style')
                assert style_code!='0'
                page.reload()
                page.locator('#settings').click()
                assert page.locator('#hat-color').input_value()=='cap'
                assert page.locator('#hair-color').input_value()=='#d5b36b'
                assert page.locator('#world').get_attribute('data-avatar-style')==style_code
                page.locator('#quality').select_option('low')
            page.locator('#shared-city-id').fill(fixture['cityId']);page.locator('#shared-nick').fill(player['nickname']);page.locator('#shared-code').fill(player['code'])
            page.locator('#shared-login button').click()
            page.wait_for_function("document.querySelector('#menu').hidden")
        a,b=pages
        for page in pages:
            page.wait_for_function("document.querySelector('#world').dataset.remoteVisible==='1'",timeout=45000)
        b.wait_for_function("document.querySelector('#world').dataset.remoteLooks==='walk:"+style_code+"'",timeout=20000)
        assert b.locator('#world').get_attribute('data-avatar-style')=='0'
        a.locator('#drive-mode').click()
        a.locator('#car-type').select_option('van')
        b.wait_for_function("document.querySelector('#world').dataset.remoteModes==='drive'",timeout=20000)
        b.wait_for_function("document.querySelector('#world').dataset.remoteLooks==='drive:2'",timeout=20000)
        a.locator('#vehicles').select_option('plane')
        b.wait_for_function("document.querySelector('#world').dataset.remoteModes==='plane'",timeout=20000)
        a.locator('#settings').click();a.locator('#shared-leave').click()
        b.wait_for_function("document.querySelector('#world').dataset.remoteVisible==='0'",timeout=20000)
        assert 'Lagret' in a.locator('#save-label').inner_text()
        assert not errors,errors
        print('Real two-city 3D peer smoke passed: remote avatar wardrobe, van, aircraft and departure.')
        browser.close()
finally:
    proc.terminate()
    try:proc.wait(timeout=10)
    except subprocess.TimeoutExpired:proc.kill();proc.wait()
    web.shutdown()
