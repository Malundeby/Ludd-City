"""Real local WebRTC data channels, no external STUN/TURN/signaling service."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
server=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    page.goto(url+'/README.md')
    result=page.evaluate("""async()=>{
      const {PeerMesh}=await import('/src/peer-mesh.js');
      const roster=[{id:'a',epoch:'a-1'},{id:'b',epoch:'b-1'},{id:'c',epoch:'c-1'},{id:'d',epoch:'d-1'}];
      const meshes=new Map(),connected=new Map(),received=new Map(),signalCount={offer:0,answer:0,ice:0};
      const pause=ms=>new Promise(r=>setTimeout(r,ms));
      async function waitFor(test,ms=20000){
        const until=performance.now()+ms;
        while(performance.now()<until){if(test())return;await pause(50)}
        throw Error('WebRTC timeout: '+JSON.stringify([...connected].map(([id,set])=>[id,[...set]])));
      }
      for(const self of roster){
        const open=new Set();connected.set(self.id,open);received.set(self.id,[]);
        const mesh=new PeerMesh({self,
          sendSignal:async s=>{signalCount[s.type]++;queueMicrotask(()=>void meshes.get(s.to).handleSignal(s))},
          onPeer:(id,up)=>up?open.add(id):open.delete(id),
          onPose:(id,pose)=>received.get(self.id).push({id,pose})});
        meshes.set(self.id,mesh);
      }
      try{
        for(const m of meshes.values())m.reconcile(roster);
        await waitFor(()=>[...connected.values()].every(s=>s.size===3));
        const pose={mode:'plane',x:-100,y:150,z:100,yaw:0.4};
        for(const m of meshes.values()){
          if(m.publish(pose)!==3)throw Error('Expected three data channels');
          if(m.publish(pose)!==0)throw Error('5 Hz rate limit failed');
        }
        await waitFor(()=>[...received.values()].every(a=>a.length===3));
        for(const [id,poses] of received){
          if(new Set(poses.map(v=>v.id)).size!==3||poses.some(v=>v.id===id||v.pose.y!==150))throw Error('Incorrect pose routing');
        }
        const counts=[...received].map(([id,p])=>[id,p.length]);
        meshes.get('d').close();
        const remaining=roster.slice(0,3);
        for(const s of remaining)meshes.get(s.id).reconcile(remaining);
        if(remaining.some(s=>meshes.get(s.id).peers.size!==2))throw Error('Departed peer not removed');
        return {links:6,signalCount,counts};
      }finally{for(const m of meshes.values())m.close()}
    }""")
    assert result['links']==6 and result['signalCount']['offer']==6 and result['signalCount']['answer']==6,result
    print('Real WebRTC mesh test passed:',result)
    browser.close()
server.shutdown()
