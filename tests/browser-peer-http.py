"""Four real authenticated browser clients, loopback HTTP, disposable PostgreSQL,
and real WebRTC movement. The fixture never contacts Neon or an external relay."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
import os, subprocess, json, select
web=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=web.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(web.server_port)
proc=subprocess.Popen(['node','server/peer-browser-fixture.mjs'],env=dict(os.environ,LUDD_TEST_ORIGIN=origin),stdout=subprocess.PIPE,text=True)
try:
    ready,_,_=select.select([proc.stdout],[],[],30)
    if not ready:raise RuntimeError('Fixture did not start')
    line=proc.stdout.readline()
    if not line:raise RuntimeError('Fixture exited')
    fixture=json.loads(line)
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
        page=browser.new_page();page.goto(origin+'/tests/')
        result=page.evaluate("""async config=>{
          const {SharedCityClient}=await import('/src/shared-client.js');
          const {PeerSession}=await import('/src/peer-session.js');
          const clients=config.players.map(()=>new SharedCityClient(config.base));
          const sessions=clients.map(client=>new PeerSession({client}));
          const pause=ms=>new Promise(r=>setTimeout(r,ms));
          async function waitFor(test,max=30000){
            const until=performance.now()+max;
            while(performance.now()<until){
              if(test())return;
              await Promise.all(sessions.map(s=>s.pollOnce()));await pause(150);
            }
            throw Error('Peer connect timeout: '+JSON.stringify(sessions.map(s=>s.connected.size)));
          }
          try{
            await Promise.all(clients.map((c,i)=>c.login(config.cityId,config.players[i].nickname,config.players[i].code)));
            if(clients.some(c=>c.snapshot.members.length!==4))throw Error('Membership mismatch');
            const joined=await Promise.all(sessions.map(s=>s.connect()));if(joined.some(v=>!v))throw Error('Presence join failed');
            await waitFor(()=>sessions.every(s=>s.connected.size===3));
            const pose={mode:'drive',x:-650,y:1,z:100,yaw:0};
            for(const s of sessions){if(s.publish(pose)!==3)throw Error('Expected three remote channels')}
            // No extra signal requests required to move; data travels directly.
            const until=performance.now()+6000;
            while(performance.now()<until&&!sessions.every(s=>s.samples().length===3))await pause(40);
            const counts=sessions.map(s=>s.samples().length);
            if(counts.some(n=>n!==3))throw Error('Pose delivery failed '+JSON.stringify(counts));
            await sessions[3].disconnect();
            await Promise.all(sessions.slice(0,3).map(s=>s.pollOnce()));
            if(sessions.slice(0,3).some(s=>s.mesh.peers.size!==2))throw Error('Departure not propagated');
            return {players:4,links:6,received:counts};
          }finally{
            await Promise.all(sessions.map(s=>s.disconnect()));await Promise.all(clients.map(c=>c.signOut()));
          }
        }""",fixture)
        assert result=={'players':4,'links':6,'received':[3,3,3,3]},result
        print('Authenticated local HTTP/PostgreSQL/WebRTC four-player test passed:',result)
        browser.close()
finally:
    proc.terminate()
    try:proc.wait(timeout=10)
    except subprocess.TimeoutExpired:proc.kill();proc.wait()
    web.shutdown()
